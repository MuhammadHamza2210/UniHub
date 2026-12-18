import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { publicUser } from '../serialize.js';
import {
  STUDENT_DEPARTMENTS, fail, hashPassword, newSessionToken, nowIso, text, verifyPassword,
} from '../util.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function startSession(userId) {
  const token = newSessionToken();
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, userId, nowIso());
  return token;
}

function readEmail(value) {
  const email = text(value, 'email', { max: 120 }).toLowerCase();
  if (!EMAIL_RE.test(email)) fail(400, 'Please enter a valid email address, like name@example.com.');
  return email;
}

router.post('/signup', (req, res) => {
  const body = req.body ?? {};
  const name = text(body.name, 'name', { min: 2, max: 80 });
  const email = readEmail(body.email);
  if (typeof body.password !== 'string' || body.password.length < 8) {
    fail(400, 'Password must be at least 8 characters.');
  }
  if (body.password.length > 200) fail(400, 'Password must be at most 200 characters.');
  if (!STUDENT_DEPARTMENTS.includes(body.department)) {
    fail(400, `Please choose your department: ${STUDENT_DEPARTMENTS.join(', ')}.`);
  }
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    fail(409, 'An account with this email already exists. Try signing in instead.');
  }
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, department, prefs, created_at)
       VALUES (?, ?, ?, 'student', ?, '{}', ?)`,
    )
    .run(name, email, hashPassword(body.password), body.department, nowIso());
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(lastInsertRowid);
  res.status(201).json({ token: startSession(user.id), user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const body = req.body ?? {};
  if (!body.email || !body.password) fail(400, 'Please enter your email and password.');
  const email = String(body.email).trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(String(body.password), user.password_hash)) {
    fail(401, 'Email or password is incorrect.');
  }
  res.json({ token: startSession(user.id), user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  if (req.token) db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
