'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { APP_ID } = require('../live-service');
const A = require('../ask-service');

const ASK = { prompt: 'Mark this page. Reply in JSON.', system: 'You are a marker.', json: true, maxOutputTokens: 20000,
  reasoningEffort: 'high', model: 'gpt-6.3-astra', media: [{ mimeType: 'image/jpeg', data: 'YWJj' }] };
const sse = (events, extra = '') => new Response(events.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('') + 'data: [DONE]\n\n' + extra);
const words = (...texts) => [...texts.map(content => ({ choices: [{ delta: { content } }] })), { choices: [{ delta: {}, finish_reason: 'stop' }] }];
function setup({ user = { uid: 'child' }, reply = () => sse(words('{"questions":', '[]}')) } = {}) {
  const calls = { reserve: [], warm: 0, fetch: [], report: [] };
  const service = A.createAskService({ bundleMs: 1,
    auth: { async verifyIdToken() { if (!user) throw new Error('bad'); return user; } }, appCheck: { async verifyToken(t) { return { appId: t === 'app' ? APP_ID : 'other' }; } },
    repository: { async reserve(uid, cap) { calls.reserve.push([uid, cap]); }, async warm() { calls.warm++; } },
    provider: A.createAskProvider({ apiKey: () => 'private-key', fetchImpl: async (url, init) => { calls.fetch.push({ url, init, body: JSON.parse(init.body) }); return reply(init); } }),
    report: code => calls.report.push(code) });
  return { service, calls };
}
function io(body, headers = {}) {
  const req = { body, method: 'POST', headers: { origin: 'https://polymathlc.github.io', 'content-type': 'application/json', authorization: 'Bearer token', 'x-firebase-appcheck': 'app', ...headers }, get(k) { return this.headers[k]; } };
  const res = Object.assign(new EventEmitter(), { statusCode: 0, headers: {}, chunks: [], writableFinished: false,
    status(c) { this.statusCode = c; return this; }, set(k, v) { this.headers[k] = v; return this; }, json(v) { this.body = v; this.writableFinished = true; }, send(v) { this.body = v; this.writableFinished = true; },
    write(v) { this.chunks.push(JSON.parse(v)); }, end() { this.writableFinished = true; } });
  return { req, res };
}
const text = res => res.chunks.filter(c => c.type === 'delta').map(c => c.delta).join('');

test('the words arrive as they are written and add up to the whole reply', async () => {
  const s = setup(), x = io(ASK); await s.service.handler(x.req, x.res);
  assert.deepEqual([x.res.chunks[0].type, x.res.chunks.at(-1).type], ['started', 'done']);
  assert.equal(text(x.res), '{"questions":[]}'); assert.equal(x.res.headers['Content-Type'], 'application/x-ndjson; charset=utf-8');
});
test('the request is askOpenAi\'s own, with only `stream` added', () => {
  assert.deepEqual(A.chatRequest(A.validate(ASK)), { model: 'gpt-6.3-astra', messages: [
    { role: 'system', content: 'You are a marker.' },
    { role: 'user', content: [{ type: 'text', text: ASK.prompt }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,YWJj', detail: 'high' } }] }],
    max_completion_tokens: 24096, response_format: { type: 'json_object' }, reasoning_effort: 'high', stream: true });
  assert.equal(A.chatRequest(A.validate({ prompt: 'Hi' })).max_completion_tokens, 4608);
  assert.equal(A.chatRequest(A.validate({ prompt: 'Hi' })).reasoning_effort, 'low');
  assert.equal(A.chatRequest(A.validate({ prompt: 'Hi', maxOutputTokens: 90000 })).max_completion_tokens, 32000);
  assert.deepEqual(A.chatRequest(A.validate({ prompt: 'Hi', json: true })).messages[0].content.at(-1), { type: 'text', text: 'Reply with JSON only.' });
});
/* The maths repository's function is what the marking was checked against. Where
   it is beside this one, the numbers here are read off it rather than trusted. */
test('the allowance and budgets are the ones askOpenAi keeps', { skip: !fs.existsSync(path.join(__dirname, '../../../polymathlc/math/functions/index.js')) }, () => {
  const src = fs.readFileSync(path.join(__dirname, '../../../polymathlc/math/functions/index.js'), 'utf8');
  assert.match(src, new RegExp('const DAILY_OPENAI_CAP = ' + A.DAILY_CAP + ';')); assert.match(src, new RegExp('const DAILY_OPENAI_STAFF_CAP = ' + A.STAFF_CAP + ';'));
  assert.match(src, new RegExp('const DAILY_OPENAI_ADMIN_CAP = ' + A.ADMIN_CAP + ';')); assert.match(src, new RegExp('const OPENAI_MODEL = "' + A.MODEL + '";'));
  assert.match(src, /const OPENAI_MAX_OUTPUT = 32000;/); assert.match(src, /day: "openAiDay", count: "openAiCount"/); assert.match(src, /users\/\$\{uid\}\/serverStats\/progress/);
  assert.match(src, /Math\.max\(d\.exactOutputBudget \? 1024 : 4096, Math\.min\(\(Number\(d\.maxOutputTokens\) \|\| 512\) \+ \(d\.exactOutputBudget \? 0 : 4096\), OPENAI_MAX_OUTPUT\)\)/);
});
test('a page can never choose a dearer model, and the light one is allowed', () => {
  for (const model of ['gpt-6-astra', 'gpt-4o', undefined]) assert.equal(A.validate({ prompt: 'Hi', model }).model, 'gpt-6.3-astra');
  assert.equal(A.validate({ prompt: 'Hi', model: 'gpt-6-luna' }).model, 'gpt-6-luna');
});
test('a caller that is not signed in, not this app or not from the site is refused before anything is spent', async () => {
  for (const [headers, status] of [[{ authorization: '' }, 401], [{ 'x-firebase-appcheck': '' }, 403], [{ 'x-firebase-appcheck': 'x' }, 403], [{ origin: 'https://evil.example' }, 403]]) {
    const s = setup(), x = io(ASK, headers); await s.service.handler(x.req, x.res);
    assert.equal(x.res.statusCode, status); assert.equal(s.calls.reserve.length + s.calls.fetch.length, 0);
  }
  const s = setup({ user: null }), x = io(ASK); await s.service.handler(x.req, x.res); assert.equal(x.res.statusCode, 401);
});
test('attachments are pictures, bounded, and nothing is asked for a bad one', async () => {
  for (const media of [[{ mimeType: 'text/html', data: 'YQ==' }], [{ mimeType: 'image/png', data: '<svg>' }], Array(13).fill(ASK.media[0]), [{ mimeType: 'image/png', data: '' }], 'x']) {
    const s = setup(), x = io({ ...ASK, media }); await s.service.handler(x.req, x.res);
    assert.equal(x.res.statusCode, 400); assert.equal(s.calls.reserve.length, 0);
  }
});
test('the allowance: pupils, staff and the admins, and an unverified address earns nothing', () => {
  assert.equal(A.dailyCap({ uid: 'a' }), 120); assert.equal(A.dailyCap({ employee: true }), 3000); assert.equal(A.dailyCap({ admin: true }), 10000);
  assert.equal(A.dailyCap({ email: 'chungzhikai@gmail.com', email_verified: true }), 10000); assert.equal(A.dailyCap({ email: 'chungzhikai@gmail.com' }), 120);
});
test('the count is kept in askOpenAi\'s fields, by the Singapore day, and leaves its spacing alone', async () => {
  let stats = { openAiDay: '2026-12-22', openAiCount: 118, lastOpenAiAt: 7, xp: 5 };
  const db = { doc: p => { assert.equal(p, 'users/child/serverStats/progress'); return {}; }, async runTransaction(fn) { return fn({ async get() { return { data: () => stats }; }, set(ref, v, o) { assert.deepEqual(o, { merge: true }); stats = { ...stats, ...v }; } }); } };
  const repo = A.createAskRepository(db), now = Date.parse('2026-12-21T17:00:00Z');
  await repo.reserve('child', 120, now); await repo.reserve('child', 120, now);
  assert.equal(stats.openAiCount, 120); assert.equal(stats.lastOpenAiAt, 7); assert.equal(stats.xp, 5);
  await assert.rejects(repo.reserve('child', 120, now), e => e.code === 'daily_cap');
  await repo.reserve('child', 120, now + 86400000); assert.equal(stats.openAiCount, 1);
  for (let i = 1; i < A.STARTS_PER_MINUTE; i++) await repo.reserve('child', 999, now + 86400000);
  await assert.rejects(repo.reserve('child', 999, now + 86400000), e => e.code === 'too_many');
});
test('refusals keep the words the page reads, and none of the supplier\'s', async () => {
  const cases = [[() => new Response('{"error":{"code":"insufficient_quota","message":"org-SECRET"}}', { status: 429 }), 'upstream_quota', /quota/],
    [() => new Response('{"error":{"code":"rate_limit","message":"SECRET"}}', { status: 429 }), 'upstream_busy', /busy/],
    [() => new Response('SECRET', { status: 500 }), 'upstream_failed', /500/],
    [() => { throw new Error('SECRET'); }, 'upstream_unreachable', /Could not reach/],
    [() => sse([{ choices: [{ delta: { content: '{"a' } }] }, { choices: [{ delta: {}, finish_reason: 'length' }] }]), 'upstream_incomplete', /incomplete/],
    [() => sse([{ choices: [{ delta: { content: '{"a' } }] }]), 'upstream_incomplete', /incomplete/]];
  for (const [reply, code, message] of cases) {
    const s = setup({ reply }), x = io(ASK); await s.service.handler(x.req, x.res);
    const last = x.res.chunks.at(-1); assert.equal(last.type, 'error'); assert.equal(last.error.code, code); assert.match(last.error.message, message);
    assert.equal(JSON.stringify([x.res.chunks, s.calls.report]).includes('SECRET'), false);
  }
});
test('a page that goes away stops the paid reply', async () => {
  let stopped = false; const x = io(ASK);
  const s = setup({ reply: init => new Response(new ReadableStream({ start(c) { init.signal.addEventListener('abort', () => { stopped = true; c.error(init.signal.reason); }); setTimeout(() => x.res.emit('close'), 5); } })) });
  await s.service.handler(x.req, x.res); assert.equal(stopped, true); assert.deepEqual(x.res.chunks.map(c => c.type), ['started']);
});
test('a warm-up spends nothing', async () => {
  const s = setup(), x = io({ action: 'warm' }); await s.service.handler(x.req, x.res);
  assert.equal(x.res.statusCode, 204); assert.equal(s.calls.warm, 1); assert.equal(s.calls.reserve.length + s.calls.fetch.length, 0);
});

test('ChatGPT being too busy costs the pupil nothing of the day, and a real answer does', async () => {
  let stats = { openAiDay: '2026-12-22', openAiCount: 7 };
  const db = { doc: () => ({}), async runTransaction(fn) { return fn({ async get() { return { data: () => stats }; }, set(ref, v) { stats = { ...stats, ...v }; } }); } };
  const repo = A.createAskRepository(db), now = Date.parse('2026-12-22T03:00:00Z');
  await repo.reserve('child', 120, now); await repo.refund('child', now); assert.equal(stats.openAiCount, 7);
  await repo.refund('child', now + 86400000); assert.equal(stats.openAiCount, 7, 'yesterday is left alone');
});
test('a guest account spends nothing: the page makes one only to ask about a class PIN', async () => {
  const s = setup({ user: { uid: 'guest', firebase: { sign_in_provider: 'anonymous' } } }), x = io(ASK); await s.service.handler(x.req, x.res);
  assert.equal(x.res.statusCode, 403); assert.equal(s.calls.reserve.length + s.calls.fetch.length, 0);
  for (const sign_in_provider of ['google.com', 'custom', 'password']) { const ok = setup({ user: { uid: 'child', firebase: { sign_in_provider } } }), y = io(ASK); await ok.service.handler(y.req, y.res); assert.equal(text(y.res), '{"questions":[]}', sign_in_provider); }
});
test('no words, no charge: any failure of ChatGPT\'s gives the question back, a reply that began does not, nor a page that left', async () => {
  const run = async (reply, leave) => {
    let back = 0; const service = A.createAskService({ bundleMs: 1, auth: { verifyIdToken: async () => ({ uid: 'child' }) }, appCheck: { verifyToken: async () => ({ appId: APP_ID }) },
      repository: { reserve: async () => {}, refund: async () => { back++; } }, provider: A.createAskProvider({ apiKey: () => 'k', fetchImpl: async (_url, init) => reply(init) }) });
    const x = io(ASK), job = service.handler(x.req, x.res); if (leave) { await new Promise(r => setTimeout(r, 20)); x.res.emit('close'); } await job; return back;
  };
  assert.equal(await run(() => new Response('{}', { status: 500 })), 1); assert.equal(await run(() => new Response('{}', { status: 429 })), 1); assert.equal(await run(() => { throw new Error('down'); }), 1);
  assert.equal(await run(() => sse([{ choices: [{ delta: { content: 'Half of' } }] }])), 0, 'cut off after its first words');
  assert.equal(await run(init => new Promise((_, no) => init.signal.addEventListener('abort', () => no(init.signal.reason))), true), 0, 'the page went away');
  assert.equal(await run(() => sse(words('{}'))), 0);
});
