// Public event listing/detail, registration, cancellation, feedback and announcements.
import { Router } from 'express';
import { db, tx } from '../db.js';
import { requireAuth } from '../auth.js';
import { EVENT_SELECT, getEventRow, seatCounts, serializeEvent } from '../serialize.js';
import { newTicketCode, promoteWaitlist } from '../services.js';
import { fail, integer, nowIso, parseFilterDate, parseId, text } from '../util.js';

const router = Router();

const list = (v) =>
  String(v)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

router.get('/events', (req, res) => {
  const { q, category, department, from, to, available, past } = req.query;
  const now = nowIso();
  const isPast = past === '1' || past === 'true';

  const where = [`e.status = 'published'`, isPast ? 'e.end_at < ?' : 'e.end_at >= ?'];
  const params = [now];
  if (category) {
    const c = list(category);
    where.push(`e.category IN (${c.map(() => '?').join(',')})`);
    params.push(...c);
  }
  if (department) {
    const d = list(department);
    where.push(`e.department IN (${d.map(() => '?').join(',')})`);
    params.push(...d);
  }
  if (from) {
    where.push('e.start_at >= ?');
    params.push(parseFilterDate(from, 'From', 'start'));
  }
  if (to) {
    where.push('e.start_at <= ?');
    params.push(parseFilterDate(to, 'To', 'end'));
  }
  const order = isPast ? 'e.start_at DESC' : 'e.start_at ASC';
  const rows = db.prepare(`${EVENT_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order}`).all(...params);

  let events = rows.map((r) => serializeEvent(r, req.user));
  if (q && String(q).trim()) {
    const terms = String(q).toLowerCase().trim().split(/\s+/);
    events = events.filter((e) => {
      const hay = [e.title, e.summary, e.description, e.speaker, e.venueName, e.buildingName, e.organiser.name, e.category, e.department]
        .join(' ')
        .toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  if (available === '1' || available === 'true') events = events.filter((e) => e.seatsLeft > 0);
  res.json({ events });
});

/** Loads an event the current user may see, or 404s. */
function visibleEvent(req) {
  const id = parseId(req.params.id);
  const row = id && getEventRow(id);
  if (!row) fail(404, 'Event not found.');
  if (row.status === 'published') return row;
  const u = req.user;
  if (u && (u.role === 'admin' || u.id === row.organiser_id)) return row;
  // People registered for an event that was later cancelled can still open it.
  if (u && row.status === 'cancelled' && db.prepare('SELECT 1 FROM registrations WHERE event_id = ? AND user_id = ?').get(row.id, u.id)) {
    return row;
  }
  fail(404, 'Event not found.');
}

router.get('/events/:id', (req, res) => {
  res.json({ event: serializeEvent(visibleEvent(req), req.user) });
});

router.post('/events/:id/register', requireAuth, (req, res) => {
  const row = visibleEvent(req);
  if (row.status === 'cancelled') fail(409, 'This event has been cancelled.');
  if (row.status !== 'published') fail(409, 'This event is not open for registration yet.');
  if (Date.parse(row.end_at) < Date.now()) fail(409, 'This event has already ended.');

  tx(() => {
    promoteWaitlist(row); // keep the queue fair before deciding
    const existing = db.prepare('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?').get(row.id, req.user.id);
    if (existing && existing.status !== 'cancelled') {
      const what = existing.status === 'waitlisted' ? 'on the waitlist for' : 'registered for';
      fail(409, `You are already ${what} this event.`);
    }
    const { taken, waitlisted } = seatCounts(row.id);
    const status = taken < row.capacity && waitlisted === 0 ? 'confirmed' : 'waitlisted';
    const now = nowIso();
    if (existing) {
      // Re-registering after a cancellation reactivates the same ticket at the back of the queue.
      db.prepare('UPDATE registrations SET status = ?, created_at = ?, checked_in_at = NULL WHERE id = ?').run(status, now, existing.id);
    } else {
      db.prepare(
        'INSERT INTO registrations (event_id, user_id, status, ticket_code, created_at) VALUES (?, ?, ?, ?, ?)',
      ).run(row.id, req.user.id, status, newTicketCode(), now);
    }
  });
  res.status(201).json({ event: serializeEvent(getEventRow(row.id), req.user) });
});

router.delete('/events/:id/register', requireAuth, (req, res) => {
  const row = visibleEvent(req);
  const reg = db.prepare('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?').get(row.id, req.user.id);
  if (!reg || reg.status === 'cancelled') fail(404, 'You are not registered for this event.');
  if (reg.status === 'attended') fail(409, 'You have already attended this event, so the ticket cannot be cancelled.');
  if (Date.parse(row.end_at) < Date.now()) fail(409, 'This event has already ended.');

  tx(() => {
    db.prepare(`UPDATE registrations SET status = 'cancelled' WHERE id = ?`).run(reg.id);
    if (reg.status === 'confirmed') promoteWaitlist(row);
  });
  res.json({ event: serializeEvent(getEventRow(row.id), req.user) });
});

router.post('/events/:id/feedback', requireAuth, (req, res) => {
  const row = visibleEvent(req);
  const body = req.body ?? {};
  const reg = db.prepare('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?').get(row.id, req.user.id);
  const started = Date.parse(row.start_at) <= Date.now();
  const allowed = reg && (reg.status === 'attended' || (reg.status === 'confirmed' && started));
  if (!allowed) {
    fail(409, started ? 'Only people who attended this event can leave feedback.' : 'You can leave feedback once the event has started.');
  }
  const rating = integer(body.rating, 'rating', 1, 5);
  const comment = text(body.comment, 'comment', { required: false, max: 1000 });
  if (db.prepare('SELECT 1 FROM feedback WHERE event_id = ? AND user_id = ?').get(row.id, req.user.id)) {
    fail(409, 'You have already left feedback for this event.');
  }
  db.prepare('INSERT INTO feedback (event_id, user_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)').run(
    row.id, req.user.id, rating, comment, nowIso(),
  );
  res.status(201).json({ ok: true });
});

router.get('/announcements', (_req, res) => {
  const announcements = db
    .prepare('SELECT id, title, body, created_at AS createdAt FROM announcements ORDER BY created_at DESC, id DESC')
    .all();
  res.json({ announcements });
});

export default router;
