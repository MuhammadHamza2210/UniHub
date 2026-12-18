import { Router } from 'express';
import { db, tx } from '../db.js';
import { requireRole } from '../auth.js';
import { EVENT_SELECT, getEventRow, serializeEvent } from '../serialize.js';
import { notify } from '../services.js';
import { fail, nowIso, oneOf, parseId, text } from '../util.js';

const router = Router();
router.use(requireRole('admin'));

const STATUSES = ['pending', 'published', 'rejected', 'cancelled'];

function loadEvent(req) {
  const id = parseId(req.params.id);
  const row = id && getEventRow(id);
  if (!row) fail(404, 'Event not found.');
  return row;
}

router.get('/events', (req, res) => {
  const { status } = req.query;
  let rows;
  if (status) {
    oneOf(status, 'status', STATUSES);
    rows = db.prepare(`${EVENT_SELECT} WHERE e.status = ? ORDER BY e.start_at ASC`).all(status);
  } else {
    rows = db.prepare(`${EVENT_SELECT} ORDER BY e.start_at ASC`).all();
  }
  res.json({ events: rows.map((r) => serializeEvent(r, req.user)) });
});

router.post('/events/:id/approve', (req, res) => {
  const row = loadEvent(req);
  if (row.status === 'published') fail(409, 'This event is already published.');
  if (row.status === 'cancelled') fail(409, 'This event was cancelled and cannot be approved.');
  if (Date.parse(row.start_at) <= Date.now()) fail(409, 'This event has already started, so it cannot be approved.');
  tx(() => {
    db.prepare(`UPDATE events SET status = 'published', reject_reason = NULL WHERE id = ?`).run(row.id);
    notify(row.organiser_id, `Approved: ${row.title}`, 'Your event is now published and open for registration.', `/events/${row.id}`);
  });
  res.json({ event: serializeEvent(getEventRow(row.id), req.user) });
});

router.post('/events/:id/reject', (req, res) => {
  const row = loadEvent(req);
  if (row.status !== 'pending') fail(409, `Only pending events can be rejected; this one is ${row.status}.`);
  const reason = (req.body ?? {}).reason;
  if (typeof reason !== 'string' || reason.trim().length < 5) {
    fail(400, 'Please give a reason (at least 5 characters) so the organiser knows what to change.');
  }
  const r = text(reason, 'reason', { min: 5, max: 500 });
  tx(() => {
    db.prepare(`UPDATE events SET status = 'rejected', reject_reason = ? WHERE id = ?`).run(r, row.id);
    notify(row.organiser_id, `Event rejected: ${row.title}`, r, '/organiser');
  });
  res.json({ event: serializeEvent(getEventRow(row.id), req.user) });
});

router.get('/stats', (_req, res) => {
  const now = nowIso();
  const one = (sql, ...p) => Number(db.prepare(sql).get(...p).n);
  res.json({
    users: one('SELECT COUNT(*) AS n FROM users'),
    students: one(`SELECT COUNT(*) AS n FROM users WHERE role = 'student'`),
    events: one(`SELECT COUNT(*) AS n FROM events WHERE status = 'published'`),
    registrations: one(`SELECT COUNT(*) AS n FROM registrations WHERE status <> 'cancelled'`),
    checkins: one(`SELECT COUNT(*) AS n FROM registrations WHERE status = 'attended'`),
    upcoming: one(`SELECT COUNT(*) AS n FROM events WHERE status = 'published' AND end_at >= ?`, now),
    pending: one(`SELECT COUNT(*) AS n FROM events WHERE status = 'pending'`),
  });
});

router.post('/announcements', (req, res) => {
  const body = req.body ?? {};
  const title = text(body.title, 'title', { min: 3, max: 120 });
  const content = text(body.body, 'message', { min: 5, max: 2000 });
  const createdAt = nowIso();
  const { lastInsertRowid } = db
    .prepare('INSERT INTO announcements (title, body, created_at) VALUES (?, ?, ?)')
    .run(title, content, createdAt);
  res.status(201).json({ announcement: { id: Number(lastInsertRowid), title, body: content, createdAt } });
});

export default router;
