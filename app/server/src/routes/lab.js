// Usability lab. Creating sessions and recording results needs no account, so test
// participants can take part anonymously; the summary and CSV export are admin only.
import { Router } from 'express';
import { db } from '../db.js';
import { requireRole, userFromToken } from '../auth.js';
import { bool, fail, integer, nowIso, parseId, text } from '../util.js';

const router = Router();

const sessionOut = (s) => ({
  id: s.id,
  participant: s.participant,
  device: s.device,
  startedAt: s.started_at,
  finishedAt: s.finished_at,
});

function loadSession(req) {
  const id = parseId(req.params.id);
  const s = id && db.prepare('SELECT * FROM lab_sessions WHERE id = ?').get(id);
  if (!s) fail(404, 'Test session not found.');
  return s;
}

/** Standard SUS: odd items (1st, 3rd...) score-1, even items 5-score, sum x 2.5. */
export function susScore(answers) {
  return answers.reduce((sum, a, i) => sum + (i % 2 === 0 ? a - 1 : 5 - a), 0) * 2.5;
}

router.post('/sessions', (req, res) => {
  const body = req.body ?? {};
  const participant = text(body.participant, 'participant name or code', { max: 60 });
  const device = text(body.device, 'device', { required: false, max: 60 }) || 'Unknown';
  const { lastInsertRowid } = db
    .prepare('INSERT INTO lab_sessions (participant, device, started_at) VALUES (?, ?, ?)')
    .run(participant, device, nowIso());
  const s = db.prepare('SELECT * FROM lab_sessions WHERE id = ?').get(lastInsertRowid);
  res.status(201).json({ session: sessionOut(s) });
});

router.post('/sessions/:id/results', (req, res) => {
  const s = loadSession(req);
  const body = req.body ?? {};
  const taskId = text(body.taskId === undefined ? undefined : String(body.taskId), 'task id', { max: 40 });
  const success = bool(body.success, 'success');
  const timeMs = integer(body.timeMs, 'time (ms)', 0, 3600000);
  const clicks = body.clicks === undefined ? 0 : integer(body.clicks, 'clicks', 0, 100000);
  const errors = body.errors === undefined ? 0 : integer(body.errors, 'errors', 0, 100000);
  const gaveUp = body.gaveUp === undefined ? false : bool(body.gaveUp, 'gave up');
  db.prepare(
    `INSERT INTO lab_results (session_id, task_id, success, time_ms, clicks, errors, gave_up, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(s.id, taskId, success ? 1 : 0, timeMs, clicks, errors, gaveUp ? 1 : 0, nowIso());
  res.status(201).json({ ok: true });
});

router.post('/sessions/:id/sus', (req, res) => {
  const s = loadSession(req);
  const answers = (req.body ?? {}).answers;
  if (!Array.isArray(answers) || answers.length !== 10 || !answers.every((a) => Number.isInteger(a) && a >= 1 && a <= 5)) {
    fail(400, 'The SUS questionnaire needs exactly 10 answers, each a whole number from 1 to 5.');
  }
  const score = susScore(answers);
  db.prepare(
    `INSERT INTO lab_sus (session_id, answers, score, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(session_id) DO UPDATE SET answers = excluded.answers, score = excluded.score, created_at = excluded.created_at`,
  ).run(s.id, JSON.stringify(answers), score, nowIso());
  res.status(201).json({ score });
});

router.post('/sessions/:id/finish', (req, res) => {
  const s = loadSession(req);
  if (!s.finished_at) db.prepare('UPDATE lab_sessions SET finished_at = ? WHERE id = ?').run(nowIso(), s.id);
  res.json({ ok: true, session: sessionOut(db.prepare('SELECT * FROM lab_sessions WHERE id = ?').get(s.id)) });
});

const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

router.get('/summary', requireRole('admin'), (_req, res) => {
  const sessions = db
    .prepare(
      `SELECT s.*, x.score AS sus_score,
              (SELECT COUNT(*) FROM lab_results r WHERE r.session_id = s.id) AS tasks_attempted,
              (SELECT COUNT(*) FROM lab_results r WHERE r.session_id = s.id AND r.success = 1) AS tasks_succeeded
         FROM lab_sessions s LEFT JOIN lab_sus x ON x.session_id = s.id
        ORDER BY s.started_at DESC, s.id DESC`,
    )
    .all()
    .map((s) => ({
      ...sessionOut(s),
      tasksAttempted: Number(s.tasks_attempted),
      tasksSucceeded: Number(s.tasks_succeeded),
      susScore: s.sus_score,
    }));

  const tasks = db
    .prepare(
      `SELECT task_id, COUNT(*) AS attempts, AVG(success) AS success_rate, AVG(time_ms) AS avg_time,
              AVG(clicks) AS avg_clicks, AVG(errors) AS avg_errors, SUM(gave_up) AS gave_up
         FROM lab_results GROUP BY task_id ORDER BY task_id`,
    )
    .all()
    .map((t) => ({
      taskId: t.task_id,
      attempts: Number(t.attempts),
      successRate: Math.round(t.success_rate * 1000) / 1000, // fraction 0-1
      avgTimeMs: Math.round(t.avg_time),
      avgClicks: round1(t.avg_clicks),
      avgErrors: round1(t.avg_errors),
      gaveUp: Number(t.gave_up),
    }));

  const scores = db.prepare('SELECT score FROM lab_sus ORDER BY created_at').all().map((r) => r.score);
  const mean = scores.length ? round1(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  res.json({ sessions, tasks, sus: { mean, count: scores.length, scores } });
});

// Accepts ?token= as well, so the export can be a plain download link.
router.get(
  '/export.csv',
  (req, _res, next) => {
    if (!req.user && typeof req.query.token === 'string') req.user = userFromToken(req.query.token);
    next();
  },
  requireRole('admin'),
  (_req, res) => {
    const rows = db
      .prepare(
        `SELECT s.id AS session_id, s.participant, s.device, s.started_at, s.finished_at,
                r.task_id, r.success, r.time_ms, r.clicks, r.errors, r.gave_up, x.score AS sus_score
           FROM lab_sessions s
           LEFT JOIN lab_results r ON r.session_id = s.id
           LEFT JOIN lab_sus x ON x.session_id = s.id
          ORDER BY s.id, r.id`,
      )
      .all();
    const cols = ['session_id', 'participant', 'device', 'started_at', 'finished_at', 'task_id', 'success', 'time_ms', 'clicks', 'errors', 'gave_up', 'sus_score'];
    const esc = (v) => {
      if (v == null) return '';
      const s = String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n') + '\r\n';
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="unihub-usability-results.csv"');
    res.send(csv);
  },
);

export default router;
