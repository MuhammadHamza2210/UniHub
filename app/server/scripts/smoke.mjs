// End-to-end smoke test against a running server.
//   npm start            (in another terminal)
//   node scripts/smoke.mjs [baseUrl]      default http://localhost:4000
// It creates extra users/events/lab sessions, so run `npm run reset` afterwards for a clean demo.
const BASE = (process.argv[2] || process.env.BASE_URL || 'http://localhost:4000').replace(/\/$/, '');
let passed = 0;
const failures = [];

async function api(method, path, { token, body, raw } = {}) {
  const res = await fetch(BASE + '/api' + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const textBody = await res.text();
  if (raw) return { status: res.status, text: textBody, headers: res.headers };
  let data;
  try {
    data = textBody ? JSON.parse(textBody) : null;
  } catch {
    data = { nonJson: textBody.slice(0, 200) };
  }
  return { status: res.status, data };
}

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  PASS  ${name}${detail ? `  (${detail})` : ''}`);
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? `  (${detail})` : ''}`);
  }
}
const section = (t) => console.log(`\n${t}`);
const inDays = (d, h = 0) => new Date(Date.now() + d * 86400000 + h * 3600000).toISOString();

section('Health');
const health = await api('GET', '/health');
check('GET /health', health.status === 200 && health.data.ok === true);

section('Auth');
const email = `smoke.${Date.now()}@student.bukc.demo`;
let r = await api('POST', '/auth/signup', { body: { name: 'Smoke Tester', email, password: 'short', department: 'Computer Science' } });
check('signup rejects short password', r.status === 400, r.data.error);
r = await api('POST', '/auth/signup', { body: { name: 'Smoke Tester', email, password: 'longenough1', department: 'Astrology' } });
check('signup rejects unknown department', r.status === 400, r.data.error);
r = await api('POST', '/auth/signup', { body: { name: 'Smoke Tester', email, password: 'longenough1', department: 'Software Engineering' } });
check('signup creates student', r.status === 201 && r.data.token && r.data.user.role === 'student', `user ${r.data.user?.id}`);
const newTok = r.data.token;
r = await api('POST', '/auth/signup', { body: { name: 'Smoke Tester', email, password: 'longenough1', department: 'Software Engineering' } });
check('signup duplicate email -> 409', r.status === 409, r.data.error);
r = await api('POST', '/auth/login', { body: { email: 'student@bukc.demo', password: 'wrongpass' } });
check('login wrong password -> 401', r.status === 401, r.data.error);
r = await api('POST', '/auth/login', { body: { email: 'student@bukc.demo', password: 'demo1234' } });
check('login demo student', r.status === 200 && r.data.user.name === 'Ayesha Khan');
const stu = r.data.token;
const org = (await api('POST', '/auth/login', { body: { email: 'organiser@bukc.demo', password: 'demo1234' } })).data.token;
const adm = (await api('POST', '/auth/login', { body: { email: 'admin@bukc.demo', password: 'demo1234' } })).data.token;
const ieee = (await api('POST', '/auth/login', { body: { email: 'ieee@bukc.demo', password: 'demo1234' } })).data.token;
check('login organiser + admin + second organiser', !!(org && adm && ieee));
r = await api('GET', '/auth/me', { token: stu });
check('GET /auth/me', r.status === 200 && r.data.user.email === 'student@bukc.demo' && typeof r.data.user.prefs === 'object');
r = await api('GET', '/auth/me');
check('GET /auth/me without token -> 401', r.status === 401, r.data.error);
r = await api('PATCH', '/me/prefs', { token: stu, body: { prefs: { textSize: 2 } } });
r = await api('PATCH', '/me/prefs', { token: stu, body: { prefs: { highContrast: true } } });
check('PATCH /me/prefs merges', r.status === 200 && r.data.user.prefs.textSize === 2 && r.data.user.prefs.highContrast === true, JSON.stringify(r.data.user?.prefs));
r = await api('PATCH', '/me/prefs', { token: stu, body: { prefs: 'big' } });
check('PATCH /me/prefs rejects non-object', r.status === 400, r.data.error);

section('Event listing and filters');
r = await api('GET', '/events');
const all = r.data.events;
check('GET /events (anonymous)', r.status === 200 && all.length >= 15, `${all.length} upcoming published`);
const e0 = all[0];
const shapeKeys = ['id', 'title', 'summary', 'description', 'category', 'department', 'venueId', 'venueName', 'buildingName', 'floor', 'startAt', 'endAt', 'capacity', 'seatsTaken', 'seatsLeft', 'waitlistCount', 'speaker', 'organiser', 'status', 'my', 'rating'];
check('event object has contract fields', shapeKeys.every((k) => k in e0), shapeKeys.filter((k) => !(k in e0)).join(',') || 'all present');
check('venue names resolved from campus.json', all.every((e) => e.venueName && e.venueName !== e.venueId), `${e0.venueId} -> ${e0.venueName} / ${e0.buildingName} / floor ${e0.floor}`);
check('sorted by startAt ascending', all.every((e, i) => i === 0 || all[i - 1].startAt <= e.startAt));
check('anonymous my = null', all.every((e) => e.my === null));
r = await api('GET', '/events?category=workshop');
check('filter category=workshop', r.data.events.length > 0 && r.data.events.every((e) => e.category === 'workshop'), `${r.data.events.length} events`);
r = await api('GET', '/events?department=Computer%20Science');
check('filter department', r.data.events.length > 0 && r.data.events.every((e) => e.department === 'Computer Science'), `${r.data.events.length} events`);
r = await api('GET', '/events?q=react');
check('search q=react', r.data.events.length === 1 && r.data.events[0].title === 'Intro to React Workshop');
r = await api('GET', '/events?available=1');
check('filter available=1 excludes full events', r.data.events.every((e) => e.seatsLeft > 0) && r.data.events.length < all.length, `${r.data.events.length} of ${all.length}`);
const tomorrow = new Date(Date.now() + 86400000 + 5 * 3600000).toISOString().slice(0, 10);
const in7 = new Date(Date.now() + 7 * 86400000 + 5 * 3600000).toISOString().slice(0, 10);
r = await api('GET', `/events?from=${tomorrow}&to=${in7}`);
check('filter from/to date range', r.data.events.length > 0 && r.data.events.length < all.length, `${tomorrow}..${in7}: ${r.data.events.length}`);
r = await api('GET', '/events?from=notadate');
check('bad from date -> 400', r.status === 400, r.data.error);
r = await api('GET', '/events?past=1');
check('past=1 returns past events', r.data.events.length === 3 && r.data.events.every((e) => e.endAt < new Date().toISOString()), r.data.events.map((e) => e.title).join(' | '));
const ratedPast = r.data.events.find((e) => e.rating.count > 0);
check('past events carry ratings', !!ratedPast, ratedPast && `${ratedPast.title}: ${ratedPast.rating.average} (${ratedPast.rating.count})`);
r = await api('GET', '/events/99999');
check('GET /events/:id unknown -> 404', r.status === 404, r.data.error);
r = await api('GET', '/announcements');
check('GET /announcements newest first', r.status === 200 && r.data.announcements.length >= 3 && r.data.announcements[0].createdAt >= r.data.announcements[1].createdAt);

section('Demo student state');
r = await api('GET', '/events', { token: stu });
const mine = r.data.events.filter((e) => e.my);
const confirmed = mine.filter((e) => e.my.status === 'confirmed');
const waitlisted = mine.filter((e) => e.my.status === 'waitlisted');
check('2 upcoming confirmed tickets', confirmed.length === 2, confirmed.map((e) => e.title).join(' | '));
check('1 waitlisted on a full event', waitlisted.length === 1 && waitlisted[0].seatsLeft === 0, waitlisted[0] && `${waitlisted[0].title}, position ${waitlisted[0].my.waitlistPosition}, waitlist ${waitlisted[0].waitlistCount}`);
r = await api('GET', '/me/registrations', { token: stu });
const attendedPast = r.data.registrations.filter((x) => x.status === 'attended');
check('1 attended past event without feedback', attendedPast.length === 1 && attendedPast[0].event.my.hasFeedback === false, attendedPast[0]?.event.title);
check('ticket codes use UH-XXXXXX without 0/O/1/I', r.data.registrations.every((x) => /^UH-[A-HJ-NP-Z2-9]{6}$/.test(x.ticketCode)));
r = await api('GET', '/me/notifications', { token: stu });
check('GET /me/notifications', r.status === 200 && r.data.unread >= 1, `${r.data.notifications.length} total, ${r.data.unread} unread`);

section('Registration, waitlist, cancellation and promotion');
const withSeats = all.find((e) => e.title === 'Git & GitHub Crash Course');
r = await api('POST', `/events/${withSeats.id}/register`, { token: newTok });
check('register on event with seats -> confirmed', r.status === 201 && r.data.event.my.status === 'confirmed' && r.data.event.seatsTaken === withSeats.seatsTaken + 1, `seatsLeft ${withSeats.seatsLeft} -> ${r.data.event.seatsLeft}`);
r = await api('POST', `/events/${withSeats.id}/register`, { token: newTok });
check('register twice -> 409', r.status === 409, r.data.error);
r = await api('POST', `/events/${withSeats.id}/register`);
check('register without login -> 401', r.status === 401, r.data.error);
const full = waitlisted[0];
r = await api('POST', `/events/${full.id}/register`, { token: newTok });
check('register on full event -> waitlisted', r.status === 201 && r.data.event.my.status === 'waitlisted', `position ${r.data.event.my?.waitlistPosition}`);
r = await api('DELETE', `/events/${withSeats.id}/register`, { token: newTok });
check('cancel own seat', r.status === 200 && r.data.event.my.status === 'cancelled');
r = await api('POST', `/events/${withSeats.id}/register`, { token: newTok });
check('re-register after cancel reactivates', r.status === 201 && r.data.event.my.status === 'confirmed');

// Capacity-1 event so we control the seat: organiser creates -> admin approves.
section('Organiser create -> admin approve; promotion from waitlist');
const goodEvent = {
  title: 'Smoke Test Study Circle', summary: 'Small study circle used by the smoke test.',
  description: 'A tiny event with one seat so that the waitlist promotion can be tested end to end.',
  category: 'society', department: 'All', venueId: 'lib-hall', startAt: inDays(2), endAt: inDays(2, 2), capacity: 1, speaker: '',
};
r = await api('POST', '/organiser/events', { token: org, body: { ...goodEvent, capacity: 0 } });
check('create with capacity 0 -> 400', r.status === 400 && r.data.error === 'Capacity must be between 1 and 1000.', r.data.error);
r = await api('POST', '/organiser/events', { token: org, body: { ...goodEvent, venueId: 'moon-base' } });
check('create with unknown venue -> 400', r.status === 400, r.data.error);
r = await api('POST', '/organiser/events', { token: org, body: { ...goodEvent, endAt: inDays(1) } });
check('create with end before start -> 400', r.status === 400, r.data.error);
r = await api('POST', '/organiser/events', { token: stu, body: goodEvent });
check('student cannot create event -> 403', r.status === 403, r.data.error);
r = await api('POST', '/organiser/events', { token: org, body: goodEvent });
const tiny = r.data.event;
check('organiser create -> pending', r.status === 201 && tiny.status === 'pending', `event ${tiny?.id}`);
r = await api('GET', `/events/${tiny.id}`);
check('pending event hidden from public', r.status === 404);
r = await api('GET', `/events/${tiny.id}`, { token: org });
check('pending event visible to its organiser', r.status === 200);
r = await api('POST', `/events/${tiny.id}/register`, { token: stu });
check('cannot register on pending event (hidden -> 404)', r.status === 404, r.data.error);
r = await api('GET', '/admin/events?status=pending', { token: adm });
check('admin lists pending events', r.status === 200 && r.data.events.some((e) => e.id === tiny.id), `${r.data.events.length} pending`);
r = await api('POST', `/admin/events/${tiny.id}/approve`, { token: adm });
check('admin approve -> published', r.status === 200 && r.data.event.status === 'published');
r = await api('POST', `/admin/events/${tiny.id}/approve`, { token: adm });
check('approve twice -> 409', r.status === 409, r.data.error);
r = await api('GET', '/me/notifications', { token: org });
check('organiser notified of approval', r.data.notifications.some((n) => n.title === `Approved: ${goodEvent.title}`));

r = await api('POST', `/events/${tiny.id}/register`, { token: newTok });
check('first user takes the only seat', r.data.event.my.status === 'confirmed' && r.data.event.seatsLeft === 0);
r = await api('POST', `/events/${tiny.id}/register`, { token: stu });
check('second user waitlisted at position 1', r.data.event.my.status === 'waitlisted' && r.data.event.my.waitlistPosition === 1);
const stuTicket = r.data.event.my.ticketCode;
r = await api('POST', '/organiser/checkin', { token: org, body: { code: stuTicket } });
check('check-in of waitlisted ticket -> 409', r.status === 409, r.data.error);
r = await api('DELETE', `/events/${tiny.id}/register`, { token: newTok });
check('cancel confirmed seat', r.status === 200 && r.data.event.my.status === 'cancelled');
r = await api('GET', `/events/${tiny.id}`, { token: stu });
check('waitlisted user promoted to confirmed', r.data.event.my.status === 'confirmed' && r.data.event.waitlistCount === 0);
r = await api('GET', '/me/notifications', { token: stu });
check("promotion notification created", r.data.notifications[0].title === `You're in: ${goodEvent.title}`, r.data.notifications[0].title);
r = await api('POST', '/me/notifications/read-all', { token: stu });
r = await api('GET', '/me/notifications', { token: stu });
check('read-all clears unread', r.data.unread === 0);

section('Check-in');
r = await api('POST', '/organiser/checkin', { token: org, body: { code: stuTicket, eventId: withSeats.id } });
check('check-in with wrong eventId -> 400', r.status === 400, r.data.error);
r = await api('POST', '/organiser/checkin', { token: ieee, body: { code: stuTicket } });
check("other organiser's ticket -> 403", r.status === 403, r.data.error);
r = await api('POST', '/organiser/checkin', { token: org, body: { code: stuTicket, eventId: tiny.id } });
check('check-in success', r.status === 200 && r.data.attendee.status === 'attended' && r.data.attendee.name === 'Ayesha Khan', `${r.data.attendee?.name} at ${r.data.attendee?.checkedInAt}`);
r = await api('POST', '/organiser/checkin', { token: org, body: { code: stuTicket.toLowerCase() } });
check('duplicate check-in -> 409 with time', r.status === 409 && /already checked in at \d{2}:\d{2}\./.test(r.data.error), r.data.error);
r = await api('POST', '/organiser/checkin', { token: org, body: { code: 'UH-ZZZZZZ' } });
check('unknown code -> 404', r.status === 404, r.data.error);
r = await api('POST', '/organiser/checkin', { token: stu, body: { code: stuTicket } });
check('student cannot check in -> 403', r.status === 403, r.data.error);
r = await api('GET', `/organiser/events/${tiny.id}/attendees`, { token: org });
check('attendee list', r.status === 200 && r.data.attendees.some((a) => a.status === 'attended' && a.checkedInAt), `${r.data.attendees.length} rows`);
r = await api('GET', '/organiser/events', { token: org });
const tinyStats = r.data.events.find((e) => e.id === tiny.id)?.stats;
check('organiser events include stats', r.status === 200 && tinyStats && tinyStats.attended === 1, JSON.stringify(tinyStats));
check('organiser sees only own events', r.data.events.every((e) => e.organiser.name === 'Computer Science Society'), `${r.data.events.length} events`);

section('Feedback');
const pastAttended = attendedPast[0].event;
r = await api('POST', `/events/${pastAttended.id}/feedback`, { token: stu, body: { rating: 7 } });
check('rating out of range -> 400', r.status === 400, r.data.error);
r = await api('POST', `/events/${pastAttended.id}/feedback`, { token: stu, body: { rating: 5, comment: 'Loved the pandas exercises.' } });
check('feedback on attended event', r.status === 201 && r.data.ok === true);
r = await api('POST', `/events/${pastAttended.id}/feedback`, { token: stu, body: { rating: 4 } });
check('duplicate feedback -> 409', r.status === 409, r.data.error);
r = await api('GET', `/events/${pastAttended.id}`, { token: stu });
check('hasFeedback now true', r.data.event.my.hasFeedback === true, `rating ${r.data.event.rating.average} (${r.data.event.rating.count})`);
r = await api('POST', `/events/${confirmed[0].id}/feedback`, { token: stu, body: { rating: 5 } });
check('feedback before event starts -> 409', r.status === 409, r.data.error);

section('Organiser edit / reject / cancel');
r = await api('POST', '/organiser/events', { token: org, body: { ...goodEvent, title: 'Smoke Test Rejectable', capacity: 10 } });
const rej = r.data.event;
r = await api('POST', `/admin/events/${rej.id}/reject`, { token: adm, body: {} });
check('reject without reason -> 400', r.status === 400, r.data.error);
r = await api('POST', `/admin/events/${rej.id}/reject`, { token: adm, body: { reason: 'Library hall is booked for exams that day.' } });
check('admin reject', r.status === 200 && r.data.event.status === 'rejected' && r.data.event.rejectReason);
r = await api('PUT', `/organiser/events/${rej.id}`, { token: org, body: { venueId: 'b-112' } });
check('editing rejected event -> pending again', r.status === 200 && r.data.event.status === 'pending' && r.data.event.venueId === 'b-112');
r = await api('PUT', `/organiser/events/${tiny.id}`, { token: org, body: { capacity: 0 } });
check('edit with invalid capacity -> 400', r.status === 400, r.data.error);
r = await api('PUT', `/organiser/events/${tiny.id}`, { token: ieee, body: { capacity: 5 } });
check("edit someone else's event -> 403", r.status === 403, r.data.error);
r = await api('POST', `/events/${tiny.id}/register`, { token: newTok });
check('re-register on full event joins waitlist', r.data.event.my.status === 'waitlisted');
r = await api('POST', `/organiser/events/${tiny.id}/cancel`, { token: org });
check('organiser cancel event', r.status === 200 && r.data.event.status === 'cancelled' && r.data.notified >= 1, `notified ${r.data.notified}`);
r = await api('GET', '/me/notifications', { token: newTok });
check('registrant notified of cancellation', r.data.notifications.some((n) => n.title === `Cancelled: ${goodEvent.title}`));
r = await api('GET', `/events/${tiny.id}`, { token: newTok });
check('registrant can still open cancelled event', r.status === 200 && r.data.event.status === 'cancelled');

section('Admin');
r = await api('GET', '/admin/stats', { token: adm });
check('GET /admin/stats', r.status === 200 && r.data.users > 30 && 'checkins' in r.data, JSON.stringify(r.data));
r = await api('GET', '/admin/stats', { token: stu });
check('student on admin route -> 403', r.status === 403, r.data.error);
r = await api('GET', '/admin/stats', { token: org });
check('organiser on admin route -> 403', r.status === 403, r.data.error);
r = await api('POST', '/admin/announcements', { token: adm, body: { title: 'Smoke test notice', body: 'Posted by the smoke test.' } });
check('POST /admin/announcements', r.status === 201 && r.data.announcement.id);

section('Usability lab');
r = await api('POST', '/lab/sessions', { body: { participant: '', device: 'Laptop' } });
check('session without participant -> 400', r.status === 400, r.data.error);
r = await api('POST', '/lab/sessions', { body: { participant: 'P-smoke-1', device: 'Laptop, Chrome' } });
const s1 = r.data.session;
check('create lab session (no account needed)', r.status === 201 && s1.id, `session ${s1?.id}`);
r = await api('POST', `/lab/sessions/${s1.id}/results`, { body: { taskId: 'find-event', success: true, timeMs: 42000, clicks: 6, errors: 0, gaveUp: false } });
check('record task result', r.status === 201 && r.data.ok);
r = await api('POST', `/lab/sessions/${s1.id}/results`, { body: { taskId: 'register', success: false, timeMs: 90000, clicks: 14, errors: 3, gaveUp: true } });
r = await api('POST', `/lab/sessions/${s1.id}/results`, { body: { taskId: 'register', success: 'maybe', timeMs: 1 } });
check('invalid result -> 400', r.status === 400, r.data.error);
r = await api('POST', `/lab/sessions/${s1.id}/sus`, { body: { answers: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3] } });
check('SUS all 3s = 50', r.status === 201 && r.data.score === 50, `score ${r.data.score}`);
r = await api('POST', `/lab/sessions/${s1.id}/finish`);
check('finish session', r.status === 200 && r.data.session.finishedAt);
r = await api('POST', '/lab/sessions', { body: { participant: 'P-smoke-2', device: 'Phone' } });
const s2 = r.data.session;
await api('POST', `/lab/sessions/${s2.id}/results`, { body: { taskId: 'register', success: true, timeMs: 30000, clicks: 5, errors: 1 } });
r = await api('POST', `/lab/sessions/${s2.id}/sus`, { body: { answers: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1] } });
check('SUS [5,1,...] = 100', r.data.score === 100, `score ${r.data.score}`);
r = await api('POST', `/lab/sessions/${s2.id}/sus`, { body: { answers: [5, 1, 5] } });
check('SUS with 3 answers -> 400', r.status === 400, r.data.error);
r = await api('POST', '/lab/sessions/99999/results', { body: { taskId: 'x', success: true, timeMs: 1 } });
check('results for unknown session -> 404', r.status === 404, r.data.error);
r = await api('GET', '/lab/summary', { token: stu });
check('student on lab summary -> 403', r.status === 403, r.data.error);
r = await api('GET', '/lab/summary', { token: adm });
const reg = r.data.tasks?.find((t) => t.taskId === 'register');
check('lab summary as admin', r.status === 200 && r.data.sus.count >= 2 && r.data.sessions.length >= 2, `SUS mean ${r.data.sus.mean} over ${r.data.sus.count}; tasks ${r.data.tasks.map((t) => t.taskId).join(',')}`);
check('task aggregates', reg && reg.attempts === 2 && reg.successRate === 0.5 && reg.avgTimeMs === 60000, JSON.stringify(reg));
r = await api('GET', '/lab/export.csv', { token: adm, raw: true });
check('CSV export as admin', r.status === 200 && r.headers.get('content-type').startsWith('text/csv') && r.text.startsWith('session_id,'), `${r.text.trim().split('\n').length - 1} data rows`);
r = await api('GET', '/lab/export.csv', { raw: true });
check('CSV export anonymous -> 401', r.status === 401);

section('Logout');
r = await api('POST', '/auth/logout', { token: newTok });
r = await api('GET', '/auth/me', { token: newTok });
check('token invalid after logout', r.status === 401);
r = await api('GET', '/nope');
check('unknown /api route -> 404 JSON', r.status === 404 && r.data.error);

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log('Failed:\n - ' + failures.join('\n - '));
  process.exit(1);
}
