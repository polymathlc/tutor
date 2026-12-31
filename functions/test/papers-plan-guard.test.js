'use strict';
/* 💳 Who Polymath Papers' services answer (functions/papers-plan-guard.js). Made-up accounts, no network. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createPlanGuard, createPlanRepository, STAFF } = require('../papers-plan-guard');
const { isSupportedStudent, matchesCentreStudent } = require('../centre-auth');

const NOW = Date.UTC(2026, 11, 31), HOUR = 3600000, SITE = 'https://polymathlc.github.io';
const google = (uid, more = {}) => ({ uid, email: uid + '@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' }, ...more });
const email = uid => ({ ...google(uid), email_verified: false, firebase: { sign_in_provider: 'password' } });

function setup(rows = {}, users = {}) {
  const reads = [], reports = [], clock = { now: NOW };
  const db = { collection: name => ({ doc: id => ({ async get() { const key = name + '/' + id; reads.push(key); if (rows[key] instanceof Error) throw rows[key]; return { exists: key in rows, data: () => rows[key] }; } }) }) };
  const plan = createPlanGuard({ auth: { verifyIdToken: async t => { if (!users[t]) throw new Error('bad token'); return users[t]; } }, repository: createPlanRepository(db), now: () => clock.now, report: code => reports.push(code) });
  async function ask(token, { body = { action: 'x' }, method = 'POST', origin = SITE, studentsOnly } = {}) {
    const headers = { origin, ...(token ? { authorization: 'Bearer ' + token } : {}) };
    const res = { code: 200, headers: {}, set(k, v) { this.headers[k] = v; return this; }, status(c) { this.code = c; return this; }, json(v) { this.body = v; return this; } };
    let reached = null;
    await plan.guard(async () => { reached = token && users[token] ? await plan.auth.verifyIdToken(token, true) : {}; res.status(200).json({ ok: true }); }, { studentsOnly })({ method, body, get: n => headers[n.toLowerCase()] }, res);
    return { code: res.code, reached, error: res.body && res.body.error && res.body.error.code, headers: res.headers };
  }
  return { ask, reads, reports, clock, rows };
}
const M = 'trialSettings/papersPlan/members/', A = 'studentAccess/';

test('Study Buddy is as it was: an account with no Papers record is never stopped', async () => {
  const s = setup({}, { a: google('a'), b: email('b') });
  for (const t of ['a', 'b']) { const r = await s.ask(t); assert.equal(r.code, 200); assert.equal(r.reached.papersMember, false); }
});

test('approved students are free, whatever their record says; needing a plan and having none is refused', async () => {
  const seen = { uid: 'x', seenAt: 1 }, live = { status: 'trialing', openUntil: NOW + HOUR };
  for (const [access, member, code] of [
    [{ status: 'approved' }, seen, 200], [{ status: 'approved' }, { status: 'canceled', openUntil: 0 }, 200], [{ status: 'approved', trial: true, trialEndsAt: NOW + HOUR }, seen, 200],
    [{ status: 'approved', trial: true, trialEndsAt: NOW - 1 }, seen, 402], [{ status: 'pending' }, seen, 402], [{ status: 'revoked' }, seen, 402], [undefined, seen, 402],
    [undefined, live, 200], [{ status: 'revoked' }, { ...live, status: 'active' }, 200],
    [undefined, { ...live, openUntil: NOW }, 402], [undefined, { ...live, status: 'past_due' }, 402], [undefined, { ...live, status: 'canceled' }, 402], [undefined, { status: 'active' }, 402]]) {
    const rows = { [M + 'x']: member }; if (access) rows[A + 'x'] = access;
    const r = await setup(rows, { x: google('x') }).ask('x');
    assert.equal(r.code, code, JSON.stringify([access, member]));
    if (code === 402) { assert.equal(r.reached, null); assert.equal(r.error, 'papers_plan_needed'); assert.equal(r.headers['Access-Control-Allow-Origin'], SITE); }
  }
});

test('staff, class PINs, walk-ins and the teacher\'s practice are never asked', async () => {
  const who = { staff: google('s', { email: 'elsielcr@gmail.com' }), boss: google('b', { email: 'chungzhikai@gmail.com' }), claim: google('c', { admin: true }),
    pin: { uid: 'office-f1-c1', officePass: true, officeId: 'f1_c1', firebase: { sign_in_provider: 'custom' } }, walkin: { uid: 'guest-20261231-0123456789ab', firebase: { sign_in_provider: 'custom' } },
    practice: { uid: 'kid', centrePractice: true, centreActorUid: 'teacher', centreStudentIndex: 0, centreStudentKey: 'a'.repeat(64), centrePracticeExpiresAt: NOW / 1000 + 60, firebase: { sign_in_provider: 'custom' } } };
  const rows = {}; Object.values(who).forEach(u => { rows[M + u.uid] = { uid: u.uid, seenAt: 1 }; });
  const s = setup(rows, who);
  for (const t of Object.keys(who)) assert.equal((await s.ask(t)).code, 200, t);
  assert.equal(s.reads.length, 0);
  const no = setup({ [M + 's']: { seenAt: 1 } }, { x: { ...google('s'), email: 'elsielcr@gmail.com', email_verified: false } });
  assert.equal((await no.ask('x')).code, 402, 'an unconfirmed address is not staff');
});

test('a family that paid with an email account may bring in papers and use the tutor; nobody can say so for themselves', async () => {
  const s = setup({ [M + 'm']: { status: 'active', openUntil: NOW + HOUR } }, { m: email('m'), liar: { ...email('liar'), papersMember: true } });
  const member = (await s.ask('m')).reached;
  assert.equal(member.papersMember, true); assert.equal(isSupportedStudent(member, NOW), true); assert.equal(matchesCentreStudent(member, 2), true);
  const liar = (await s.ask('liar')).reached;
  assert.equal(liar.papersMember, false); assert.equal(isSupportedStudent(liar, NOW), false);
  assert.equal(isSupportedStudent({ uid: 'g', papersMember: true, firebase: { sign_in_provider: 'anonymous' } }, NOW), false);
});

test('a live consult with the teacher is for students: a plan does not include it', async () => {
  const s = setup({ [M + 'm']: { status: 'active', openUntil: NOW + HOUR }, [M + 'k']: { seenAt: 1 }, [A + 'k']: { status: 'approved' } }, { m: google('m'), k: google('k') });
  assert.deepEqual([(await s.ask('m', { studentsOnly: true })).code, (await s.ask('k', { studentsOnly: true })).code], [403, 200]);
});

test('ending a lesson, saying hello, a bad token and other sites are the service\'s own business', async () => {
  const s = setup({ [M + 'x']: { seenAt: 1 } }, { x: google('x') });
  for (const [t, o] of [['x', { body: { action: 'stop' } }], ['x', { body: { action: 'warm' } }], ['nobody', {}], ['', {}], ['x', { method: 'OPTIONS' }], ['x', { origin: 'https://evil.example' }]]) assert.equal((await s.ask(t, o)).code, 200);
});

test('a database that cannot be read never stops a lesson, and is reported', async () => {
  const s = setup({ [M + 'x']: new Error('down') }, { x: google('x') });
  assert.equal((await s.ask('x')).code, 200); assert.deepEqual(s.reports, ['papers_plan_not_read']);
});

test('paying opens it on the very next press; the end closes it on time; approval is not asked about every time', async () => {
  const s = setup({ [M + 'x']: { seenAt: 1 } }, { x: google('x'), k: google('k') });
  assert.equal((await s.ask('x')).code, 402);
  s.rows[M + 'x'] = { status: 'trialing', openUntil: NOW + 30000 };
  assert.equal((await s.ask('x')).code, 200);
  s.clock.now = NOW + 30000; assert.equal((await s.ask('x')).code, 402);
  s.reads.length = 0; for (let i = 0; i < 5; i++) await s.ask('k'); assert.equal(s.reads.length, 2);
});

test('every service Papers uses stands behind it, and the staff list is the sign-in gate\'s', () => {
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
  for (const name of ['studyBuddyLive', 'studyBuddyGame', 'studyBuddyTeach', 'studyBuddyAsk', 'studyBuddyMistake', 'studyBuddyConsult', 'studyBuddyPaper'])
    assert.match(index, new RegExp('exports\\.' + name + ' = onRequest\\(\\{[^}]*\\}, plan\\.guard\\('), name);
  assert.equal(STAFF.length, 7);
});
