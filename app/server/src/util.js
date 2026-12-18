// Pure helpers: no database access here so seed.js can use them freely.
import crypto from 'node:crypto';

export const CATEGORIES = ['workshop', 'seminar', 'society', 'career', 'sports', 'cultural'];
export const DEPARTMENTS = [
  'Computer Science',
  'Software Engineering',
  'Management Sciences',
  'Electrical Engineering',
  'Humanities',
  'All',
];
// A person belongs to a real department; "All" is only meaningful for events.
export const STUDENT_DEPARTMENTS = DEPARTMENTS.filter((d) => d !== 'All');

export const nowIso = () => new Date().toISOString();

// ---------- errors ----------
export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
export function fail(status, message, extra) {
  throw new HttpError(status, message, extra);
}

// ---------- passwords (scrypt, no native modules) ----------
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
export function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored || '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return crypto.timingSafeEqual(expected, actual);
}
export const newSessionToken = () => crypto.randomBytes(32).toString('hex');

// ---------- ticket codes: UH- + 6 chars, no 0/O/1/I ----------
const TICKET_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomTicketCode() {
  let s = 'UH-';
  for (let i = 0; i < 6; i++) s += TICKET_ALPHABET[crypto.randomInt(TICKET_ALPHABET.length)];
  return s;
}

// ---------- time (Pakistan Standard Time, UTC+5, no DST) ----------
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "10:42" in Karachi time, or "3 Dec at 10:42" when not today. */
export function formatPktTime(iso, now = new Date()) {
  const t = new Date(new Date(iso).getTime() + PKT_OFFSET_MS);
  const n = new Date(now.getTime() + PKT_OFFSET_MS);
  const hhmm = `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
  const sameDay =
    t.getUTCFullYear() === n.getUTCFullYear() &&
    t.getUTCMonth() === n.getUTCMonth() &&
    t.getUTCDate() === n.getUTCDate();
  return sameDay ? hhmm : `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} at ${hhmm}`;
}

/** ISO string for `hour:minute` Karachi time, `dayOffset` days from today (Karachi). */
export function pktAt(dayOffset, hour, minute = 0, now = new Date()) {
  const k = new Date(now.getTime() + PKT_OFFSET_MS);
  return new Date(
    Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + dayOffset, hour, minute) - PKT_OFFSET_MS,
  ).toISOString();
}

/**
 * Parses a filter date. "2026-12-01" means that whole day in Karachi time
 * (start of day for `from`, end of day for `to`); anything else must be a valid date/time.
 */
export function parseFilterDate(value, label, edge) {
  const v = String(value).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (m) {
    const startUtc = Date.UTC(+m[1], +m[2] - 1, +m[3]) - PKT_OFFSET_MS;
    const ms = edge === 'end' ? startUtc + 24 * 3600 * 1000 - 1 : startUtc;
    return new Date(ms).toISOString();
  }
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) fail(400, `${label} must be a date like 2026-12-01.`);
  return d.toISOString();
}

// ---------- validation ----------
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function text(value, label, { min = 1, max = 200, required = true } = {}) {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    if (required) fail(400, `${cap(label)} is required.`);
    return '';
  }
  if (typeof value !== 'string') fail(400, `${cap(label)} must be text.`);
  const v = value.trim();
  if (v.length < min) fail(400, `${cap(label)} must be at least ${min} characters.`);
  if (v.length > max) fail(400, `${cap(label)} must be at most ${max} characters.`);
  return v;
}

export function integer(value, label, min, max) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isInteger(n)) {
    fail(400, `${cap(label)} must be a whole number between ${min} and ${max}.`);
  }
  if (n < min || n > max) fail(400, `${cap(label)} must be between ${min} and ${max}.`);
  return n;
}

export function oneOf(value, label, options) {
  if (!options.includes(value)) fail(400, `${cap(label)} must be one of: ${options.join(', ')}.`);
  return value;
}

export function bool(value, label) {
  if (value === true || value === 1 || value === '1' || value === 'true') return true;
  if (value === false || value === 0 || value === '0' || value === 'false') return false;
  fail(400, `${cap(label)} must be true or false.`);
}

export function dateTime(value, label) {
  if (value === undefined || value === null || value === '') fail(400, `${cap(label)} is required.`);
  const d = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(d.getTime())) {
    fail(400, `${cap(label)} must be a valid date and time.`);
  }
  return d.toISOString();
}

export function parseId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
