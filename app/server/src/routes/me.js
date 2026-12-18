import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { EVENT_SELECT, publicUser, serializeEvent, waitlistPosition } from '../serialize.js';
import { fail, isPlainObject, parseId } from '../util.js';

const router = Router();
router.use(requireAuth);

router.patch('/prefs', (req, res) => {
  const prefs = (req.body ?? {}).prefs;
  if (!isPlainObject(prefs)) fail(400, 'Preferences must be an object, for example { "textSize": 2 }.');
  const row = db.prepare('SELECT prefs FROM users WHERE id = ?').get(req.user.id);
  let current = {};
  try {
    current = JSON.parse(row.prefs || '{}');
  } catch {
    current = {};
  }
  const merged = JSON.stringify({ ...current, ...prefs });
  if (merged.length > 4000) fail(400, 'Preferences are too large to save.');
  db.prepare('UPDATE users SET prefs = ? WHERE id = ?').run(merged, req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

router.get('/registrations', (req, res) => {
  const regs = db
    .prepare(
      `SELECT r.* FROM registrations r JOIN events e ON e.id = r.event_id
        WHERE r.user_id = ? ORDER BY e.start_at ASC`,
    )
    .all(req.user.id);
  const eventStmt = db.prepare(`${EVENT_SELECT} WHERE e.id = ?`);
  const registrations = regs.map((r) => ({
    id: r.id,
    eventId: r.event_id,
    status: r.status,
    ticketCode: r.ticket_code,
    waitlistPosition: waitlistPosition(r),
    createdAt: r.created_at,
    checkedInAt: r.checked_in_at,
    event: serializeEvent(eventStmt.get(r.event_id), req.user),
  }));
  res.json({ registrations });
});

router.get('/notifications', (req, res) => {
  const notifications = db
    .prepare(
      `SELECT id, title, body, link, read, created_at AS createdAt FROM notifications
        WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100`,
    )
    .all(req.user.id)
    .map((n) => ({ ...n, read: !!n.read }));
  res.json({ notifications, unread: notifications.filter((n) => !n.read).length });
});

router.post('/notifications/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

router.post('/notifications/:id/read', (req, res) => {
  const id = parseId(req.params.id);
  const r = db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (!r.changes) fail(404, 'Notification not found.');
  res.json({ ok: true });
});

export default router;
