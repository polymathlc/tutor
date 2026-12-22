#!/usr/bin/env node
/* ⚡ THE WAITS THAT WERE TAKEN OUT (v1.106.0)
   ---------------------------------------------------------------------
   The browser's half of the streamed answers, run from the real page with a
   controlled network: a reply passed on as it is written, the ordinary route
   standing behind it, the warm-up, the race between the prepared hint and
   the full check, and the little noises a listener makes. No key, no
   microphone and no paid call is needed. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function cut(from, to) {
  const start = html.indexOf(from), end = html.indexOf(to, start + from.length);
  assert.ok(start >= 0 && end > start, 'the page still holds ' + from);
  return html.slice(start, end);
}

/* ---------- The streamed route and the one behind it ---------- */
const STREAM = cut('async function askOpenAiServer(prompt, opts) {', 'function askKimiServer(');

function streamHarness(answer) {
  const seen = { fetches: [], callable: 0, turns: 0 };
  const window = { liveAppCheckToken: async () => 'app-token' };
  const context = vm.createContext({
    console: { warn() {} }, window, document: { hidden: false },
    setTimeout, clearTimeout, Date, Promise, Error, JSON, Object, String, AbortController, TextDecoder, TextEncoder, ReadableStream,
    AI_TASK_MODEL: {}, AI_DEFAULT_MODEL: 'shared-model', _aiModel: {},
    firebase: { auth: () => ({ currentUser: { getIdToken: async () => 'id-token' } }) },
    aiThrowIfAborted(signal) { if (signal && signal.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' }); },
    aiServerTurn: async () => { seen.turns++; },
    _aiServerAsk: async () => { seen.callable++; return 'from the ordinary route'; },
    fetch: async (url, init) => { seen.fetches.push({ url, init, body: JSON.parse(init.body) }); return answer(url, init); }
  });
  vm.runInContext(STREAM + '\nthis.api = { askOpenAiServer, askStreamReady };', context);
  return { seen, window, context, ask: (opts = {}) => context.api.askOpenAiServer('Mark this page', opts) };
}
const lines = (...events) => new Response(new ReadableStream({
  start(controller) {
    const encoder = new TextEncoder();
    // Cut in awkward places, the way a school network delivers them.
    const whole = events.map(event => JSON.stringify(event) + '\n').join('');
    for (let i = 0; i < whole.length; i += 7) controller.enqueue(encoder.encode(whole.slice(i, i + 7)));
    controller.close();
  }
}), { status: 200 });

test('a reply is passed on while it is being written, and comes back whole', async () => {
  const h = streamHarness(() => lines({ type: 'started' }, { type: 'delta', delta: '{"questions"' }, { type: 'beat' },
    { type: 'delta', delta: ':[]} ' }, { type: 'done', model: 'the-model-that-answered' }));
  const partial = [];
  assert.equal(await h.ask({ json: true, thinkingLevel: 'high', maxOutputTokens: 9000, onPartial: text => partial.push(text) }), '{"questions":[]}');
  assert.deepEqual(partial, ['{"questions"', '{"questions":[]} ']);
  assert.equal(h.seen.callable, 0, 'the same question is never paid for twice');
  assert.equal(h.context._aiModel.openai, 'the-model-that-answered');
  const { init, body } = h.seen.fetches[0];
  assert.equal(body.reasoningEffort, 'high', 'marking still thinks as hard as it did');
  assert.equal(body.model, 'shared-model');
  assert.equal(body.maxOutputTokens, 9000);
  assert.equal(init.headers.Authorization, 'Bearer id-token');
  assert.equal(init.headers['X-Firebase-AppCheck'], 'app-token');
  assert.equal('cache' in init, false, 'no-store makes the browser ask permission again before every request');
});

test('a blocked route falls through to the ordinary one, and is left alone for a while', async () => {
  const h = streamHarness(() => { throw new TypeError('Failed to fetch'); });
  assert.equal(await h.ask(), 'from the ordinary route');
  assert.equal(await h.ask(), 'from the ordinary route');
  assert.equal(h.seen.fetches.length, 1, 'the second question does not wait on the same wall');
  assert.equal(h.seen.callable, 2);
});

test('a full house is asked again next time, while a missing route is not', async () => {
  const busy = streamHarness(() => Response.json({ error: { code: 'too_many' } }, { status: 429 }));
  await busy.ask(); await busy.ask();
  assert.equal(busy.seen.fetches.length, 2);
  const missing = streamHarness(() => new Response('not here', { status: 404 }));
  await missing.ask(); await missing.ask();
  assert.equal(missing.seen.fetches.length, 1);
});

test('ChatGPT’s own refusal is passed on, never asked at the other door', async () => {
  const h = streamHarness(() => lines({ type: 'started' }, { type: 'error', error: { code: 'openai_quota', message: 'Out of credit.' } }));
  await assert.rejects(h.ask(), error => error.code === 'openai_quota' && /Out of credit/.test(error.message));
  assert.equal(h.seen.callable, 0);
});

test('a reply that stops half-way is asked for again whole, never handed on as finished', async () => {
  const h = streamHarness(() => lines({ type: 'started' }, { type: 'delta', delta: '{"questions":[{"number":"1"' }));
  assert.equal(await h.ask({ json: true }), 'from the ordinary route');
  assert.equal(h.seen.callable, 1);
});

test('closing the worksheet stops the question instead of moving it to the other route', async () => {
  const stop = new AbortController();
  const h = streamHarness((url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new Error('aborted')));
    stop.abort();
  }));
  await assert.rejects(h.ask({ signal: stop.signal }), { name: 'AbortError' });
  assert.equal(h.seen.callable, 0);
});

test('the warm-up says nothing about the work, and once in a few minutes', async () => {
  const h = streamHarness(() => Response.json({ ok: true }));
  await h.window.aiWarm(); await h.window.aiWarm();
  await h.window.aiWarm('https://example.test/live');
  assert.deepEqual(h.seen.fetches.map(f => f.body), [{ action: 'warm' }, { action: 'warm' }]);
  assert.equal(h.seen.turns, 0, 'a hello takes no place in the marking queue');
  h.context.document.hidden = true;
  await h.window.aiWarm('https://example.test/teach');
  assert.equal(h.seen.fetches.length, 2, 'a page nobody is looking at stays quiet');
});

/* ---------- The prepared hint and the full check, side by side ---------- */
const PROBE = cut('function fastTutorProbe(contextPages, question, signal, onStream) {', '\n}\n') + '\n}\n';
function probeHarness() {
  const calls = [];
  const context = vm.createContext({ AbortController, Promise, setTimeout, clearTimeout,
    fastTutorTryEarly: (pages, question, signal, onStream) => new Promise((resolve, reject) => {
      calls.push({ signal, onStream, resolve, reject });
      signal.addEventListener('abort', () => reject(new Error('aborted')));
    }) });
  vm.runInContext(PROBE + 'this.probe = fastTutorProbe;', context);
  return { calls, start(onStream) { return context.probe([], 'why?', new AbortController().signal, onStream); } };
}

test('a prepared hint that is ready answers by itself', async () => {
  const h = probeHarness(), probe = h.start();
  h.calls[0].resolve({ text: 'Look at the units.' });
  assert.equal((await probe.first(50)).text, 'Look at the units.');
  assert.equal(probe.waiting(), false);
});

test('a hint that is not ready stops holding the question back', async () => {
  const h = probeHarness(), probe = h.start(() => {});
  assert.equal(await probe.first(5), null);
  assert.equal(probe.waiting(), true, 'it may still win');
  probe.stop();
  assert.equal(await probe.done, null, 'the overtaken one ends quietly');
});

test('whichever speaks first is the only one heard', async () => {
  const said = [], h = probeHarness(), probe = h.start(text => said.push(text));
  h.calls[0].onStream('Start with');
  await probe.talking;
  probe.stop();
  assert.equal(h.calls[0].signal.aborted, false, 'a hint already on the screen is never cut off');
  h.calls[0].resolve({ text: 'Start with the total.' });
  assert.equal((await probe.first(50)).text, 'Start with the total.');
  assert.deepEqual(said, ['Start with']);

  const quiet = probeHarness(), late = [], other = quiet.start(text => late.push(text));
  other.stop();
  quiet.calls[0].onStream('Too late');
  assert.deepEqual(late, [], 'the loser writes nothing');
  assert.equal(await other.done, null);
});

/* ---------- “Okay”, “um” and “thanks” are not a change of mind ---------- */
const NOISE = cut('var LIVE_BACKCHANNEL_RE =', '\n}\n') + '\n}\n';
test('a listener’s noises keep the answer coming, and a real question does not count as one', () => {
  const context = vm.createContext({});
  vm.runInContext(NOISE + 'this.quiet = liveBackchannel;', context);
  ['', ' …', 'okay', 'Um…', 'uh huh', 'ok, thanks', 'yes yes', 'hmm', 'mm-hmm', 'I see.'].forEach(text =>
    assert.equal(context.quiet(text), true, JSON.stringify(text)));
  ['okay but why', 'no', 'wait', 'stop', 'question two', 'yes but what about the units?', 'I see two answers', 'oh no', 'um, why?', 'right angle'].forEach(text =>
    assert.equal(context.quiet(text), false, JSON.stringify(text)));
});

/* ---------- How many pages are read at once ---------- */
test('six pages go together on the streamed route and three on the shared one', () => {
  const context = vm.createContext({ window: {} });
  vm.runInContext(cut('var MARK_PARALLEL = 3;', 'var MARK_TRIES = 3;') + 'this.count = markParallel;', context);
  assert.equal(context.count(), 3);
  context.window.askStreamReady = () => true;
  assert.equal(context.count(), 6);
  context.window.askStreamReady = () => false;
  assert.equal(context.count(), 3, 'the whole centre shares ten places on that one');
});
