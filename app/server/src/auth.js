// Session-token middleware: optionalAuth, requireAuth, requireRole.
import { db } from './db.js';
import { publicUser } from './serialize.js';

const qSessionUser = db.prepare(
  'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?',
);

export function userFromToken(token) {
  if (!token || typeof token !== 'string') return null;
  const row = qSessionUser.get(token);
  return row ? publicUser(row) : null;
}

/** Reads `Authorization: Bearer <token>` and sets req.user (or null). Never rejects. */
export function optionalAuth(req, _res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  req.token = token;
  req.user = userFromToken(token);
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
}

const ROLE_MESSAGES = {
  admin: 'Only admins can do this.',
  'organiser,admin': 'Only organisers and admins can do this.',
};

export function requireRole(...roles) {
  const message = ROLE_MESSAGES[roles.join(',')] || `Only ${roles.join(' or ')} accounts can do this.`;
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: message });
    next();
  };
}
