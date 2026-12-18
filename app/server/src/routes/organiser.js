// Organiser tools: own events, create/edit/cancel, attendee list and QR check-in.
import { Router } from 'express';
import { db, tx } from '../db.js';
import { requireRole } from '../auth.js';
import { EVENT_SELECT, findPlace, getEventRow, seatCounts, serializeEvent } from '../serialize.js';
import { notify, notifyRegistrants, promoteWaitlist } from '../services.js';
import {
  CATEGORIES, DEPARTMENTS, dateTime, fail, formatPktTime, integer, nowIso, oneOf, parseId, text,
} from '../util.js';

const router = Router();
router.use(requireRole('organiser', 'admin'));

const isAdmin = (req) => req.user.role === 'admin';

function withStats(row, user) {
  const s = db
    .prepare(
      `SELECT COALESCE(SUM(status = 'confirmed'), 0) AS confirmed,
              COALESCE(SUM(status = 'waitlisted'), 0) AS waitlisted,
              COALESCE(SUM(status = 'attended'), 0) AS attended
         FROM registrations WHERE event_id = ?`,
    )
    .get(row.id);
  const f = db.prepare('SELECT AVG(rating) AS avg FROM feedback WHERE event_id = ?').get(row.id);
  return {
    ...serializeEvent(row, user),
    stats: {
      confirmed: Number(s.confirmed),
      waitlisted: Number(s.waitlisted),
      attended: Number(s.attended),
      feedbackAvg: f.avg == null ? null : Math.round(f.avg * 10) / 10,
    },
  };
}

/** Loads an event the organiser owns (admins: any event). */
function ownedEvent(req) {
  const id = parseId(req.params.id);
  const row = id && getEventRow(id);
  if (!row) fail(404, 'Event not found.');
  if (!isAdmin(req) && row.organiser_id !== req.user.id) fail(403, 'You can only manage events you organise.');
  return row;
}

/** Validates a full event payload. `existing` is the current row when editing. */
function readEventInput(body, existing) {
  const pick = (key, column) => (body[key] !== undefined ? body[key] : existing ? existing[column] : undefined);
  const title = text(pick('title', 'title'), 'title', { min: 3, max: 120 });
  const summary = text(pick('summary', 'summary'), 'summary', { min: 10, max: 200 });
  const description = text(pick('description', 'description'), 'description', { min: 20, max: 3000 });
  const category = oneOf(pick('category', 'category'), 'category', CATEGORIES);
  const department = oneOf(pick('department', 'department'), 'department', DEPARTMENTS);
  const venueId = pick('venueId', 'venue_id');
  if (!venueId) fail(400, 'Venue is required.');
  const place = findPlace(venueId);
  if (!place) fail(400, `Unknown venue "${venueId}". Choose a venue from the campus map list.`);
  const startAt = dateTime(pick('startAt', 'start_at'), 'start time');
  const endAt = dateTime(pick('endAt', 'end_at'), 'end time');
  if (Date.parse(endAt) <= Date.parse(startAt)) fail(400, 'End time must be after the start time.');
  if (Date.parse(endAt) - Date.parse(startAt) > 24 * 3600 * 1000) fail(400, 'An event can last at most 24 hours.');
  const startChanged = !existing || startAt !== existing.start_at;
  if (startChanged && Date.parse(startAt) <= Date.now()) fail(400, 'Start time must be in the future.');
  const capacity = integer(pick('capacity', 'capacity'), 'capacity', 1, 1000);
  const speaker = text(pick('speaker', 'speaker'), 'speaker', { required: false, max: 120 });
  return { title, summary, description, category, department, venueId, startAt, endAt, capacity, speaker };
}

router.get('/events', (req, res) => {
  const rows = isAdmin(req)
    ? db.prepare(`${EVENT_SELECT} ORDER BY e.start_at DESC`).all()
    : db.prepare(`${EVENT_SELECT} WHERE e.organiser_id = ? ORDER BY e.start_at DESC`).all(req.user.id);
  res.json({ events: rows.map((r) => withStats(r, req.user)) });
});

router.post('/events', (req, res) => {
  const v = readEventInput(req.body ?? {}, null);
  const status = isAdmin(req) ? 'published' : 'pending';
  const id = tx(() => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO events (title, summary, description, category, department, venue_id, start_at, end_at, capacity,
           organiser_id, status, speaker, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(v.title, v.summary, v.description, v.category, v.department, v.venueId, v.startAt, v.endAt, v.capacity,
        req.user.id, status, v.speaker, nowIso());
    if (status === 'pending') {
      for (const a of db.prepare(`SELECT id FROM users WHERE role = 'admin'`).all()) {
        notify(a.id, `New event awaiting review: ${v.title}`, `Submitted by ${req.user.name}.`, '/admin');
      }
    }
    return Number(lastInsertRowid);
  });
  res.status(201).json({ event: withStats(getEventRow(id), req.user) });
});

router.put('/events/:id', (req, res) => {
  const row = ownedEvent(req);
  if (row.status === 'cancelled') fail(409, 'This event was cancelled and can no longer be edited.');
  const v = readEventInput(req.body ?? {}, row);
  const { taken } = seatCounts(row.id);
  if (v.capacity < taken) {
    fail(400, `Capacity can't be lower than the ${taken} seats already taken.`);
  }
  const status = row.status === 'rejected' ? 'pending' : row.status;
  tx(() => {
    db.prepare(
      `UPDATE events SET title = ?, summary = ?, description = ?, category = ?, department = ?, venue_id = ?,
         start_at = ?, end_at = ?, capacity = ?, speaker = ?, status = ?,
         reject_reason = CASE WHEN ? = 'pending' THEN NULL ELSE reject_reason END
       WHERE id = ?`,
    ).run(v.title, v.summary, v.description, v.category, v.department, v.venueId, v.startAt, v.endAt, v.capacity,
      v.speaker, status, status, row.id);
    const updated = getEventRow(row.id);
    if (row.status === 'published') {
      const moved = v.startAt !== row.start_at || v.endAt !== row.end_at || v.venueId !== row.venue_id;
      if (moved) {
        notifyRegistrants(row.id, `Event updated: ${v.title}`, 'The time or venue has changed. Please check the event details.', `/events/${row.id}`);
      }
      if (v.capacity > row.capacity) promoteWaitlist(updated);
    }
    if (status === 'pending' && row.status === 'rejected') {
      for (const a of db.prepare(`SELECT id FROM users WHERE role = 'admin'`).all()) {
        notify(a.id, `Resubmitted for review: ${v.title}`, `Edited by ${req.user.name}.`, '/admin');
      }
    }
  });
  res.json({ event: withStats(getEventRow(row.id), req.user) });
});

router.post('/events/:id/cancel', (req, res) => {
  const row = ownedEvent(req);
  if (row.status === 'cancelled') fail(409, 'This event is already cancelled.');
  if (Date.parse(row.end_at) < Date.now()) fail(409, 'This event has already ended and cannot be cancelled.');
  let notified = 0;
  tx(() => {
    db.prepare(`UPDATE events SET status = 'cancelled' WHERE id = ?`).run(row.id);
    notified = notifyRegistrants(
      row.id,
      `Cancelled: ${row.title}`,
      'The organiser has cancelled this event. Your ticket is no longer valid.',
      `/events/${row.id}`,
    );
  });
  res.json({ event: withStats(getEventRow(row.id), req.user), notified });
});

router.get('/events/:id/attendees', (req, res) => {
  const row = ownedEvent(req);
  const attendees = db
    .prepare(
      `SELECT u.name, u.email, u.department, r.status, r.ticket_code AS ticketCode, r.checked_in_at AS checkedInAt
         FROM registrations r JOIN users u ON u.id = r.user_id
        WHERE r.event_id = ?
        ORDER BY CASE r.status WHEN 'attended' THEN 0 WHEN 'confirmed' THEN 1 WHEN 'waitlisted' THEN 2 ELSE 3 END,
                 CASE WHEN r.status = 'waitlisted' THEN r.created_at END, u.name`,
    )
    .all(row.id);
  res.json({ attendees });
});

router.post('/checkin', (req, res) => {
  const body = req.body ?? {};
  const raw = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!raw) fail(400, 'Enter or scan a ticket code.');
  const code = raw.startsWith('UH-') ? raw : `UH-${raw.replace(/^UH/, '')}`;

  const reg = db
    .prepare(
      `SELECT r.*, u.name, u.email, u.department FROM registrations r JOIN users u ON u.id = r.user_id
        WHERE r.ticket_code = ?`,
    )
    .get(code);
  if (!reg) fail(404, `No ticket found with code ${code}.`);
  const event = getEventRow(reg.event_id);

  if (body.eventId !== undefined && body.eventId !== null && body.eventId !== '') {
    const eventId = parseId(body.eventId);
    if (eventId !== event.id) fail(400, `This ticket is for "${event.title}", not this event.`);
  }
  if (!isAdmin(req) && event.organiser_id !== req.user.id) {
    fail(403, `This ticket is for "${event.title}", which you do not organise.`);
  }
  if (event.status === 'cancelled') fail(409, 'This event was cancelled, so the ticket is no longer valid.');
  if (reg.status === 'attended') {
    fail(409, `This ticket was already checked in at ${formatPktTime(reg.checked_in_at)}.`, { checkedInAt: reg.checked_in_at });
  }
  if (reg.status === 'cancelled') fail(409, 'This ticket was cancelled by the attendee.');
  if (reg.status === 'waitlisted') fail(409, 'This ticket is still on the waitlist and has no confirmed seat.');

  const checkedInAt = nowIso();
  db.prepare(`UPDATE registrations SET status = 'attended', checked_in_at = ? WHERE id = ?`).run(checkedInAt, reg.id);
  res.json({
    attendee: {
      name: reg.name,
      email: reg.email,
      department: reg.department,
      status: 'attended',
      ticketCode: reg.ticket_code,
      checkedInAt,
    },
    event: withStats(getEventRow(event.id), req.user),
  });
});

export default router;
