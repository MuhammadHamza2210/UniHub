// Builds the public event object defined in the API contract.
import fs from 'node:fs';
import path from 'node:path';
import { db, SERVER_DIR } from './db.js';

// ---------- campus data (shared with the client; re-read when the file changes) ----------
const CAMPUS_PATH = path.resolve(SERVER_DIR, '../client/src/data/campus.json');
let campusCache = { mtimeMs: -1, places: new Map(), buildings: new Map() };

function campus() {
  try {
    const { mtimeMs } = fs.statSync(CAMPUS_PATH);
    if (mtimeMs !== campusCache.mtimeMs) {
      const data = JSON.parse(fs.readFileSync(CAMPUS_PATH, 'utf8'));
      campusCache = {
        mtimeMs,
        places: new Map((data.places || []).map((p) => [p.id, p])),
        buildings: new Map((data.buildings || []).map((b) => [b.id, b])),
      };
    }
  } catch (err) {
    if (campusCache.mtimeMs === -1) {
      console.warn(`[campus] Could not read ${CAMPUS_PATH}: ${err.message}`);
      campusCache.mtimeMs = -2;
    }
  }
  return campusCache;
}

export function findPlace(id) {
  return campus().places.get(id) || null;
}
export function placeIds() {
  return [...campus().places.keys()];
}
function venueInfo(venueId) {
  const { places, buildings } = campus();
  const place = places.get(venueId);
  if (!place) return { venueName: venueId, buildingName: null, floor: null };
  const building = place.building ? buildings.get(place.building) : null;
  return { venueName: place.name, buildingName: building ? building.name : null, floor: place.floor ?? null };
}

// ---------- queries ----------
export const EVENT_SELECT = `SELECT e.*, u.name AS organiser_name FROM events e JOIN users u ON u.id = e.organiser_id`;

const qCounts = db.prepare(
  `SELECT COALESCE(SUM(status IN ('confirmed','attended')), 0) AS taken,
          COALESCE(SUM(status = 'waitlisted'), 0) AS waitlisted
     FROM registrations WHERE event_id = ?`,
);
const qRating = db.prepare('SELECT AVG(rating) AS average, COUNT(*) AS count FROM feedback WHERE event_id = ?');
const qMine = db.prepare('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?');
const qHasFeedback = db.prepare('SELECT 1 FROM feedback WHERE event_id = ? AND user_id = ?');
const qEventById = db.prepare(`${EVENT_SELECT} WHERE e.id = ?`);

export function waitlistPosition(reg) {
  if (reg.status !== 'waitlisted') return null;
  const row = db
    .prepare(
      `SELECT COUNT(*) AS ahead FROM registrations
        WHERE event_id = ? AND status = 'waitlisted' AND (created_at < ? OR (created_at = ? AND id < ?))`,
    )
    .get(reg.event_id, reg.created_at, reg.created_at, reg.id);
  return row.ahead + 1;
}

export function seatCounts(eventId) {
  const c = qCounts.get(eventId);
  return { taken: Number(c.taken), waitlisted: Number(c.waitlisted) };
}

export function getEventRow(id) {
  return qEventById.get(id) || null;
}

/** row: events row joined with organiser_name. user: req.user or null. */
export function serializeEvent(row, user = null) {
  const { taken, waitlisted } = seatCounts(row.id);
  const rating = qRating.get(row.id);
  let my = null;
  if (user) {
    const reg = qMine.get(row.id, user.id);
    if (reg) {
      my = {
        status: reg.status,
        ticketCode: reg.ticket_code,
        waitlistPosition: waitlistPosition(reg),
        hasFeedback: !!qHasFeedback.get(row.id, user.id),
        checkedInAt: reg.checked_in_at,
      };
    }
  }
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    description: row.description,
    category: row.category,
    department: row.department,
    venueId: row.venue_id,
    ...venueInfo(row.venue_id),
    startAt: row.start_at,
    endAt: row.end_at,
    capacity: row.capacity,
    seatsTaken: taken,
    seatsLeft: Math.max(0, row.capacity - taken),
    waitlistCount: waitlisted,
    speaker: row.speaker || '',
    organiser: { id: row.organiser_id, name: row.organiser_name },
    status: row.status,
    rejectReason: row.reject_reason || null,
    createdAt: row.created_at,
    my,
    rating: {
      average: rating.count ? Math.round(rating.average * 10) / 10 : null,
      count: Number(rating.count),
    },
  };
}

export function eventById(id, user = null) {
  const row = getEventRow(id);
  return row ? serializeEvent(row, user) : null;
}

export function publicUser(row) {
  let prefs = {};
  try {
    prefs = JSON.parse(row.prefs || '{}');
  } catch {
    prefs = {};
  }
  return { id: row.id, name: row.name, email: row.email, role: row.role, department: row.department, prefs };
}
