'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLiveService, LiveError, APP_ID, LIMITS, DURATION_MAX, DURATION_MIN, capOn, liveDuration } = require('../live-service');

const offer = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
function harness(overrides = {}) {
  const calls = [];
  const lease = { id: 'lease-1', uid: 'child', expiresAt: 601000, sessionId: null };
  const deps = {
    auth: { async verifyIdToken(token, revoked) { calls.push(['auth', token, revoked]); return { uid: 'child', firebase: { sign_in_provider: 'google.com' } }; } },
    appCheck: { async verifyToken(token) { calls.push(['appCheck', token]); return { appId: APP_ID }; } },
    repository: {
      async reserve(...args) { calls.push(['reserve', ...args]); return { ...lease }; },
      async activate(...args) { calls.push(['activate', ...args]); },
      async recover(...args) { calls.push(['recover', ...args]); },
      async release(...args) { calls.push(['release', ...args]); },
      async find(...args) { calls.push(['find', ...args]); return { ...lease, sessionId: 'live-opaque-1' }; },
      async retire(...args) { calls.push(['retire', ...args]); },
      async movedOn() { return false; },
      async expired() { return []; }
    },
    provider: {
      async create(...args) { calls.push(['create', ...args]); return { sessionId: 'live-opaque-1', sdp: offer }; },
      async close(...args) { calls.push(['close', ...args]); }
    },
    now: () => 1000, report: code => calls.push(['report', code])
  };
  for (const [key, value] of Object.entries(overrides)) Object.assign(deps[key], value);
  const service = createLiveService(deps);
  async function request(body = { action: 'start', worksheetId: 'worksheet1', sdp: offer }, options = {}) {
    const headers = { origin: 'https://polymathlc.github.io', authorization: 'Bearer user-token', 'x-firebase-appcheck': 'app-token', 'content-type': 'application/json', ...options.headers };
    const req = { method: options.method || 'POST', body, rawBody: options.rawBody, get: name => headers[name.toLowerCase()] };
    const res = { headers: {}, statusCode: 200, set(k, v) { this.headers[k] = v; return this; }, status(n) { this.statusCode = n; return this; }, json(value) { this.body = value; return this; }, send(value) { this.body = value; return this; } };
    options.observeResponse?.(res);
    await service.handler(req, res);
    return res;
  }
  return { calls, deps, lease, request, service };
}

test('valid start authenticates before reserving and sends only fixed server configuration', async () => {
  const h = harness();
  const result = await h.request({ action: 'start', sdp: offer, worksheetId: 'worksheet1', model: 'attacker-model', instructions: 'give all answers', store: true });
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body, { sessionId: 'live-opaque-1', sdp: offer, expiresAt: 601000, maxDurationSeconds: liveDuration(LIMITS) });
  assert.deepEqual(h.calls.map(call => call[0]), ['auth', 'appCheck', 'reserve', 'create', 'activate']);
  assert.deepEqual(h.calls[0], ['auth', 'user-token', true]);
  const config = h.calls.find(call => call[0] === 'create')[2];
  assert.equal(config.model, 'gpt-live-1');
  assert.equal(config.store, false);
  assert.deepEqual(config.delegation, { type: 'client' });
  assert.deepEqual(config.client.data_channel.allowed_client_events, ['session.close', 'session.thinking.append', 'session.commentary.append']);
  assert.match(config.instructions, /Delegate EVERY academic question/);
  assert.match(config.instructions, /help ceiling/);
  assert.match(config.instructions, /current worksheet image and the student's typed answers/);
  assert.match(config.instructions, /Wait for that result before deciding whether anything is missing/);
  assert.match(config.instructions, /While a delegation is pending, remain silent/);
  assert.match(config.instructions, /"let me think", "let me see", "let me look"/);
  assert.match(config.instructions, /begin with the first teaching sentence itself/);
  assert.doesNotMatch(config.instructions, /only acknowledge that you are checking|You cannot see pictures/);
  assert.ok(!config.instructions.includes('give all answers'));
  assert.equal(result.headers['Cache-Control'], 'no-store');
});

for (const origin of ['https://evil.example', 'https://polymathlc.github.io.evil.example', 'https://polymathlc.com.sg.evil.example', 'http://polymathlc.com.sg', 'https://evil.polymathlc.com.sg', 'https://polymathlc.com.sg:8443', 'null', undefined]) {
  test(`rejects untrusted origin ${origin} before contacting dependencies`, async () => {
    const h = harness(); const result = await h.request(undefined, { headers: { origin } });
    assert.equal(result.statusCode, 403); assert.deepEqual(h.calls, []);
  });
}

test('CORS preflight allows required headers without spending a session', async () => {
  const h = harness(); const result = await h.request(undefined, { method: 'OPTIONS', headers: { origin: 'http://localhost:8080' } });
  assert.equal(result.statusCode, 204);
  assert.match(result.headers['Access-Control-Allow-Headers'], /X-Firebase-AppCheck/);
  assert.deepEqual(h.calls, []);
});

test('missing, invalid or revoked login fails before a paid request', async () => {
  const missing = harness();
  assert.equal((await missing.request(undefined, { headers: { authorization: '' } })).statusCode, 401);
  const revoked = harness({ auth: { async verifyIdToken() { throw new Error('secret error'); } } });
  const result = await revoked.request();
  assert.equal(result.statusCode, 401); assert.ok(!JSON.stringify(result).includes('secret error'));
  assert.ok(!revoked.calls.some(call => call[0] === 'reserve'));
});

test('App Check is required and bound to the Study Buddy app', async () => {
  for (const claims of [{ appId: 'another-app' }, null]) {
    const h = harness({ appCheck: { async verifyToken() { if (!claims) throw new Error('bad'); return claims; } } });
    assert.equal((await h.request()).statusCode, 403);
    assert.ok(!h.calls.some(call => call[0] === 'reserve'));
  }
  const h = harness();
  assert.equal((await h.request(undefined, { headers: { 'x-firebase-appcheck': '' } })).statusCode, 403);
});

test('anonymous users cannot start a paid voice session', async () => {
  const h = harness({ auth: { async verifyIdToken() { return { uid: 'anonymous', firebase: { sign_in_provider: 'anonymous' } }; } } });
  assert.equal((await h.request()).statusCode, 403);
  assert.ok(!h.calls.some(call => call[0] === 'reserve'));
});

test('voice provider receives the reserved worksheet level and ignores client-provided levels', async () => {
  for (const [worksheetLevel, studentLevel, expected] of [['P3', 'S1', /Primary 3 \(P3\)[\s\S]*concrete objects/], ['', 'S1', /Secondary 1 \(S1\)[\s\S]*student profile/], ['', '', /general beginner support/]]) {
    const h = harness({ repository: { async reserve(...args) {
      assert.equal(args[4], 1);
      return { id: 'lease-1', uid: 'child', expiresAt: 601000, sessionId: null, teachingContext: { worksheetLevel, studentLevel } };
    } } });
    const result = await h.request({ action: 'start', worksheetId: 'worksheet1', sdp: offer, studentIndex: 1, level: 'P6', teachingContext: { worksheetLevel: 'P6' } });
    assert.equal(result.statusCode, 200);
    const sent = h.calls.find(call => call[0] === 'create')[2];
    assert.match(sent.instructions, expected);
    assert.match(sent.instructions, /Delegate EVERY academic question/);
    assert.match(sent.instructions, /Preserve its simple vocabulary/);
    assert.match(sent.instructions, /Never reveal an answer key/);
    assert.doesNotMatch(sent.instructions, /Language and teaching target: Primary 6/);
  }
});

test('invalid voice student selections and attempts to switch centre profiles fail before reservation', async () => {
  const h = harness();
  for (const studentIndex of [-1, 8, 1.5, '1']) assert.equal((await h.request({ action: 'start', worksheetId: 'worksheet1', sdp: offer, studentIndex })).statusCode, 400);
  assert.deepEqual(h.calls, []);
  const user = { uid: 'child', firebase: { sign_in_provider: 'custom' }, centrePractice: true, centreActorUid: 'teacher', centreStudentIndex: 0, centreStudentKey: 'a'.repeat(64), centrePracticeExpiresAt: 14401 };
  const centre = harness({ auth: { async verifyIdToken() { return user; } } });
  assert.equal((await centre.request({ action: 'start', worksheetId: 'worksheet1', sdp: offer, studentIndex: 1 })).statusCode, 403);
  assert.ok(!centre.calls.some(call => call[0] === 'reserve'));
});

test('centre practice checks the selected profile before a paid voice lesson', async () => {
  const { centreStudentKey } = require('../centre-auth');
  const user = { uid: 'child', firebase: { sign_in_provider: 'custom' }, centrePractice: true, centreActorUid: 'teacher',
    centreStudentIndex: 0, centreStudentKey: centreStudentKey({ name: 'Learner', level: 'P5', subject: 'science' }), centrePracticeExpiresAt: 14401 };
  for (const scenario of ['valid', 'changed', 'expired', 'unmarked']) {
    const claims = { ...user };
    if (scenario === 'expired') claims.centrePracticeExpiresAt = 1;
    if (scenario === 'unmarked') delete claims.centrePractice;
    let checked = false;
    const h = harness({ auth: { async verifyIdToken() { return claims; } }, repository: {
      async checkCentreStudent(received) { checked = true; assert.equal(received.uid, 'child'); if (scenario === 'changed') throw new LiveError(403, 'student_changed', 'Student changed.'); }
    } });
    assert.equal((await h.request()).statusCode, scenario === 'valid' ? 200 : 403, scenario);
    assert.equal(checked, ['valid', 'changed'].includes(scenario));
    assert.equal(h.calls.some(row => row[0] === 'create'), scenario === 'valid');
  }
});

test('an expired but authenticated centre session can still close its own paid call', async () => {
  const user = { uid: 'child', firebase: { sign_in_provider: 'custom' }, centrePractice: true, centreActorUid: 'teacher',
    centreStudentIndex: 0, centreStudentKey: 'a'.repeat(64), centrePracticeExpiresAt: 1 };
  const h = harness({ auth: { async verifyIdToken() { return user; } } });
  assert.equal((await h.request({ action: 'stop', sessionId: 'live-opaque-1' })).statusCode, 200);
  assert.deepEqual(h.calls.find(row => row[0] === 'find'), ['find', 'child', 'live-opaque-1']);
  assert.ok(h.calls.some(row => row[0] === 'close'));
  assert.equal((await h.request()).statusCode, 403);
});

test('validates method, content type, worksheet paths and SDP size before authorization', async () => {
  const h = harness();
  assert.equal((await h.request(undefined, { method: 'GET' })).statusCode, 405);
  assert.equal((await h.request(undefined, { headers: { 'content-type': 'text/plain' } })).statusCode, 415);
  for (const body of [null, [], { action: 'start', worksheetId: '../other', sdp: offer }, { action: 'start', worksheetId: 'ok', sdp: 'x'.repeat(64001) }, { action: 'start', worksheetId: 'ok', sdp: 'v=0\r\nm=video 9' }, { action: 'stop', sessionId: '../other' }]) {
    assert.equal((await h.request(body)).statusCode, 400);
  }
  assert.equal((await h.request(undefined, { rawBody: Buffer.alloc(70000) })).statusCode, 413);
  assert.deepEqual(h.calls, []);
});

test('ownership and quota errors prevent provider creation and return useful safe messages', async () => {
  for (const status of [403, 409, 429]) {
    const h = harness({ repository: { async reserve() { throw new LiveError(status, 'blocked', 'Cannot start this lesson.'); } } });
    assert.equal((await h.request()).statusCode, status);
    assert.ok(!h.calls.some(call => call[0] === 'create'));
  }
});

test('upstream failure is sanitized and frees the reserved slot', async () => {
  const h = harness({ provider: { async create() { throw new Error('sk-sensitive upstream response'); } } });
  const result = await h.request();
  assert.equal(result.statusCode, 503);
  assert.ok(!JSON.stringify(result).includes('sk-sensitive'));
  assert.ok(h.calls.some(call => call[0] === 'release'));
  assert.ok(!h.calls.some(call => call[0] === 'activate'));
});

test('database activation failure closes the created call and retains ID for recovery', async () => {
  const h = harness({ repository: { async activate() { throw new Error('database unavailable'); } } });
  assert.equal((await h.request()).statusCode, 503);
  const recover = h.calls.find(call => call[0] === 'recover');
  assert.equal(recover[1].sessionId, 'live-opaque-1');
  assert.deepEqual(h.calls.slice(-3).map(call => call[0]), ['close', 'release', 'report']);
});

test('malformed provider responses keep a known paid session recoverable when close fails', async () => {
  const h = harness({ provider: {
    async create() { const error = new Error('bad SDP answer'); error.sessionId = 'known-created-call'; throw error; },
    async close() { throw new Error('network down'); }
  } });
  assert.equal((await h.request()).statusCode, 503);
  assert.equal(h.calls.find(call => call[0] === 'recover')[1].sessionId, 'known-created-call');
  assert.ok(!h.calls.some(call => call[0] === 'release'));
});

test('disconnecting during creation closes the paid session instead of leaving it running', async () => {
  let response;
  const h = harness({ provider: { async create() { response.destroyed = true; return { sessionId: 'created-after-disconnect', sdp: offer }; } } });
  await h.request(undefined, { observeResponse: res => { response = res; } });
  assert.equal(response.body, undefined);
  assert.equal(h.calls.find(call => call[0] === 'recover')[1].sessionId, 'created-after-disconnect');
  assert.deepEqual(h.calls.filter(call => ['close', 'release'].includes(call[0])).map(call => call[0]), ['close', 'release']);
});

test('stop only closes a session returned by ownership lookup and is idempotent otherwise', async () => {
  const h = harness();
  const ended = await h.request({ action: 'stop', sessionId: 'live-opaque-1' });
  assert.equal(ended.statusCode, 200);
  assert.deepEqual(ended.body, { stopped: true });
  assert.deepEqual(h.calls.slice(-3).map(call => call[0]), ['find', 'close', 'release']);
  assert.deepEqual(h.calls.find(call => call[0] === 'find'), ['find', 'child', 'live-opaque-1']);
  const stranger = harness({ repository: { async find() { return null; } } });
  assert.equal((await stranger.request({ action: 'stop', sessionId: 'someone-elses-call' })).statusCode, 200);
  assert.ok(!stranger.calls.some(call => call[0] === 'close'));
});

/* The lock used to be kept until the voice service confirmed, which refused the
   pupil's next lesson for an hour. Only the RECORD is kept now, to close again. */
test('a stop the voice service does not confirm frees the account and keeps the call to close again', async () => {
  const h = harness({ provider: { async close() { throw new Error('network failure'); } } });
  const r = await h.request({ action: 'stop', sessionId: 'live-opaque-1' });
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.body, { stopped: false }, 'the page is told to ask again');
  assert.ok(!h.calls.some(call => call[0] === 'release'));
  assert.equal(h.calls.find(call => call[0] === 'retire')[1].sessionId, 'live-opaque-1');
});

test('…and when that lesson is a brother’s or sister’s', async () => {
  const h = harness({ repository: { async movedOn() { return 'sibling'; } } });
  assert.deepEqual((await h.request({ action: 'stop', sessionId: 'live-opaque-1' })).body, { stopped: true, moved: true, sibling: true });
});

test('a stop says when the account has moved on to a newer lesson', async () => {
  const h = harness({ repository: { async movedOn(uid, id) { assert.deepEqual([uid, id], ['child', 'live-opaque-1']); return true; } } });
  assert.deepEqual((await h.request({ action: 'stop', sessionId: 'live-opaque-1' })).body, { stopped: true, moved: true });
});

test('a new start closes the account\'s old call before it pays for another', async () => {
  const old = { id: 'lease-0', uid: 'child', sessionId: 'old-call' };
  const h = harness({ repository: { async reserve() { return { id: 'lease-1', uid: 'child', expiresAt: 601000, sessionId: null, replaced: old }; } } });
  const r = await h.request();
  assert.equal(r.statusCode, 200);
  assert.deepEqual(h.calls.map(call => call[0]).filter(name => !['auth', 'appCheck'].includes(name)), ['close', 'release', 'create', 'activate']);
  assert.equal(h.calls.find(call => call[0] === 'close')[1], 'old-call');
  assert.equal(h.calls.find(call => call[0] === 'release')[1].id, 'lease-0');
});

test('an old call that will not close is kept for later, and a second paid call is never opened beside it', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const old = { id: 'lease-0', uid: 'child', sessionId: 'old-call' };
  let fail;
  const h = harness({ repository: { async reserve() { return { id: 'lease-1', uid: 'child', expiresAt: 601000, sessionId: null, replaced: old }; } },
    provider: { close: () => new Promise((_, reject) => { fail = () => reject(new Error('no answer')); }) } });
  let done = false;
  const pending = h.request().then(r => { done = true; return r; });
  for (let i = 0; i < 20; i++) await Promise.resolve();
  assert.ok(!h.calls.some(call => call[0] === 'create'), 'it waits for the old call first');
  t.mock.timers.tick(4000);
  for (let i = 0; i < 20; i++) await Promise.resolve();
  const r = await pending;
  assert.equal(r.statusCode, 409); assert.equal(r.body.error.code, 'lesson_closing'); assert.ok(done);
  assert.ok(!h.calls.some(call => call[0] === 'create'));
  assert.equal(h.calls.find(call => call[0] === 'release')[1].id, 'lease-1', 'the next press is free to start');
  fail(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.calls.find(call => call[0] === 'retire')[1].id, 'lease-0');
});

test('one lost answer from the old call is asked again, and the lesson starts', async () => {
  const old = { id: 'lease-0', uid: 'child', sessionId: 'old-call' };
  let tries = 0;
  const h = harness({ repository: { async reserve() { return { id: 'lease-1', uid: 'child', expiresAt: 601000, sessionId: null, replaced: old }; } },
    provider: { async close() { if (++tries === 1) throw new Error('socket'); } } });
  assert.equal((await h.request()).statusCode, 200); assert.equal(tries, 2);
  assert.equal(h.calls.find(call => call[0] === 'release')[1].id, 'lease-0');
});

test('a start overtaken on its way closes the call it made and says the lesson moved', async () => {
  const h = harness({ repository: { async activate() { throw new LiveError(409, 'lesson_moved', 'Your live lesson was started again somewhere else.'); } } });
  const r = await h.request();
  assert.equal(r.statusCode, 409); assert.equal(r.body.error.code, 'lesson_moved');
  assert.deepEqual(h.calls.filter(call => ['close', 'release'].includes(call[0])).map(call => call[0]), ['close', 'release']);
});

/* The scheduled clean-up is not deployed, so other people's requests do it. */
test('a start closes a few abandoned calls beside itself, and their faults are not its own', async () => {
  let asked = [];
  const h = harness({ repository: { async expired(at, limit) { asked.push([at, limit]); return [{ id: 'a', sessionId: 'left-a' }, { id: 'b', sessionId: 'left-b' }]; } },
    provider: { async close(id) { if (id === 'left-b') throw new Error('offline'); } } });
  assert.equal((await h.request()).statusCode, 200);
  assert.deepEqual(asked, [[1000, 5]]);
  assert.deepEqual(h.calls.filter(call => call[0] === 'release').map(call => call[1].id), ['a']);
  assert.deepEqual(h.calls.filter(call => call[0] === 'retire').map(call => call[1].id), ['b']);
  await h.request();
  assert.equal(asked.length, 1, 'a class starting together looks once, not thirty times');
  const broken = harness({ repository: { async expired() { throw new Error('no index'); } } });
  assert.equal((await broken.request()).statusCode, 200);
});

for (const origin of ['https://polymathlc.github.io', 'https://polymathlc.com.sg', 'https://www.polymathlc.com.sg']) {
  test('a lesson can be started from ' + origin, async () => {
    const r = await harness().request(undefined, { headers: { origin } });
    assert.equal(r.statusCode, 200);
    assert.equal(r.headers['Access-Control-Allow-Origin'], origin);
  });
}

test('server cleanup closes expired calls even without the browser and leaves failures for retry', async () => {
  const h = harness({ repository: { async expired() { return [{ id: 'a', sessionId: 'expired-a' }, { id: 'b', sessionId: 'failed-b' }, { id: 'c', sessionId: null }]; } }, provider: { async close(id) { if (id === 'failed-b') throw new Error('offline'); } } });
  await assert.rejects(h.service.sweep(), /could not be closed/);
  assert.deepEqual(h.calls.filter(call => call[0] === 'release').map(call => call[1].id).sort(), ['a', 'c']);
});

/* ⏱ v1.33.0: THE THREE RATIONS ARE OFF AND THE DURATION IS NOT.
   This is the whole shape of the change in one test. `0` is how "no cap"
   is written, `capOn` is the one place that is read, and the session's own
   length stays a bounded number because the lease expiry, the scheduled
   sweep and the stale-slot rule are all built on it — an endless one is a
   paid call nobody closes. */
test('the rations are off, and the session duration is still bounded', () => {
  assert.equal(LIMITS.startsPerDay, 0, 'a student is never told to come back at midnight');
  assert.equal(LIMITS.globalStartsPerDay, 0);
  assert.equal(LIMITS.concurrent, 0);
  for (const key of ['startsPerDay', 'globalStartsPerDay', 'concurrent']) {
    assert.equal(capOn(LIMITS[key]), false, `${key} must read as NO cap`);
  }
  assert.equal(capOn(LIMITS.durationSeconds), true, 'the duration is NOT one of the rations');
  assert.equal(LIMITS.durationSeconds, 3600);
  assert.ok(Number.isFinite(liveDuration(LIMITS)));
  assert.ok(liveDuration(LIMITS) >= DURATION_MIN && liveDuration(LIMITS) <= DURATION_MAX);
  assert.equal(Object.isFrozen(LIMITS), true);
});
