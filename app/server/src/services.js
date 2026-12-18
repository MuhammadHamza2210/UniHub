// Shared database operations used by several routes.
import { db } from './db.js';
import { seatCounts } from './serialize.js';
import { nowIso, randomTicketCode } from './util.js';

const qCodeExists = db.prepare('SELECT 1 FROM registrations WHERE ticket_code = ?');
const insNotif = db.prepare(
  'INSERT INTO notifications (user_id, title, body, link, read, created_at) VALUES (?, ?, ?, ?, 0, ?)',
);

export function newTicketCode() {
  for (;;) {
    const code = randomTicketCode();
    if (!qCodeExists.get(code)) return code;
  }
}

export function notify(userId, title, body = '', link = null) {
  insNotif.run(userId, title, body, link, nowIso());
}

/** Notifies everyone holding an active (confirmed or waitlisted) registration. */
export function notifyRegistrants(eventId, title, body, link) {
  const rows = db
    .prepare(`SELECT user_id FROM registrations WHERE event_id = ? AND status IN ('confirmed','waitlisted')`)
    .all(eventId);
  for (const r of rows) notify(r.user_id, title, body, link);
  return rows.length;
}

/**
 * Moves people off the waitlist (first come, first served) while seats are free and the
 * event has not started. Returns the promoted user ids. Call inside a transaction.
 */
export function promoteWaitlist(event) {
  const promoted = [];
  if (event.status !== 'published' || Date.parse(event.start_at) <= Date.now()) return promoted;
  let { taken } = seatCounts(event.id);
  const next = db.prepare(
    `SELECT * FROM registrations WHERE event_id = ? AND status = 'waitlisted' ORDER BY created_at, id LIMIT 1`,
  );
  const confirm = db.prepare(`UPDATE registrations SET status = 'confirmed' WHERE id = ?`);
  while (taken < event.capacity) {
    const reg = next.get(event.id);
    if (!reg) break;
    confirm.run(reg.id);
    taken++;
    promoted.push(reg.user_id);
    notify(
      reg.user_id,
      `You're in: ${event.title}`,
      'A seat opened up and you have been moved off the waitlist. Your ticket is ready in My Tickets.',
      `/events/${event.id}`,
    );
  }
  return promoted;
}
