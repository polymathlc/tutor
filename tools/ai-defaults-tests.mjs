import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function runtime(call) {
  // ⏱ The ChatGPT gate spaces real calls 1.7 s apart (v1.73.0, Study Buddy); these tests are about
  // what each call SENDS, so the gap is closed here rather than waited out. A no-op where there is no gate.
  const source = html.slice(html.indexOf('const AI_ENGINES ='), html.indexOf('/* `onStream` is an OPTIONAL EARLY-DELIVERY'))
    .replace('const AI_SERVER_GAP_MS = 1700;', 'const AI_SERVER_GAP_MS = 0;');
  const sandbox = { window: {}, geminiModel: {}, Date, console: { warn() {} }, setTimeout: fn => fn(),
    firebase: { functions: {}, app: () => ({ functions: () => ({ httpsCallable: name => body => call(body, name) }) }) },
    aiWithDeadline: fn => fn(undefined), aiThrowIfAborted: () => {}, askGeminiDirect: async () => 'Gemini answer' };
  vm.runInNewContext(source, sandbox);
  return sandbox;
}
test('all text/vision/thinking tasks start with ChatGPT, followed by Gemini and Kimi', () => {
  const { window } = runtime();
  assert.deepEqual(Array.from(window.aiEngines().order), ['ChatGPT (server key)', 'Gemini', 'Kimi (server key)']);
  assert.deepEqual(Array.from(window.aiEngines().teachOrder), Array.from(window.aiEngines().order));
  window.aiSetEngine('unrecognised'); assert.equal(window.aiEngines().preferred, 'openai');
  window.aiSetEngine('kimi'); assert.equal(window.aiEngines().preferred, 'kimi');
});
test('OpenAI receives the default model, images and valid reasoning effort; unsupported effort becomes low', async () => {
  const seen = [];
  const { window } = runtime(async body => { seen.push(body); return { data: { text: 'Read the groups.', model: 'gpt-6.3-astra' } }; });
  for (const thinkingLevel of ['high', 'none', 'minimal']) await window.askGemini('Help', { thinkingLevel, images: [{ mimeType: 'image/png', data: 'YQ==' }], json: true });
  assert.deepEqual(seen.map(item => item.reasoningEffort), ['high', 'low', 'low']);
  assert.equal(seen[0].model, 'gpt-6.3-astra'); assert.equal(seen[0].media[0].data, 'YQ==');
  assert.equal(seen[0].temperature, undefined); assert.equal(window.aiEngines().models.openai, 'gpt-6.3-astra');
});
test('unmarked legacy defaults migrate while deliberate shared teacher choices survive', () => {
  const source = html.slice(html.indexOf('function aiEngineSavedPreference('), html.indexOf('var _aiCfgStop'));
  const sandbox = {}; vm.runInNewContext(source, sandbox);
  for (const value of [{}, { aiEngine: 'gemini' }, { aiEngine: 'kimi' }, { aiEngine: 'invalid', aiEngineManual: true }]) assert.equal(sandbox.aiEngineSavedPreference(value), 'openai');
  for (const value of [{ aiEngine: 'gemini', aiEngineBy: 'teacher@example.test' }, { aiEngine: 'kimi', aiEngineAt: '2026-09-30' }, { aiEngine: 'gemini', aiEngineManual: true }]) assert.equal(sandbox.aiEngineSavedPreference(value), value.aiEngine);
});
test('a failing OpenAI route selects Gemini without losing the question image', async () => {
  let asked = 0;
  const sandbox = runtime(async () => { asked++; throw new Error('Quota exhausted'); });
  const { window } = sandbox;
  sandbox.askGeminiDirect = async (prompt, opts) => { assert.equal(prompt, 'Help'); assert.equal(opts.images[0].data, 'YQ=='); return 'Gemini answer'; };
  assert.equal(await window.askGemini('Help', { images: [{ mimeType: 'image/png', data: 'YQ==' }] }), 'Gemini answer');
  assert.equal(asked, 1); assert.equal(window.aiEngines().fellBack, true);
  assert.equal(window.aiEngines().vendor, 'Gemini');
});
test('Kimi answers when both preferred providers fail, and receives the picture', async () => {
  const asked = [];
  const sandbox = runtime(async (body, name) => {
    asked.push(name);
    if (name === 'askOpenAi') throw new Error('OpenAI unavailable');
    assert.equal(body.media[0].data, 'YQ=='); assert.equal(body.model, undefined);
    return { data: { text: 'Kimi answer', model: 'kimi-k3' } };
  });
  sandbox.askGeminiDirect = async () => { throw new Error('Gemini unavailable'); };
  assert.equal(await sandbox.window.askGemini('Help', { images: [{ data: 'YQ==' }] }), 'Kimi answer');
  assert.deepEqual(asked, ['askOpenAi', 'askKimi']); assert.equal(sandbox.window.aiEngines().vendor, 'Kimi');
});
test('Gemini initialisation failure does not prevent a configured shared OpenAI route', async () => {
  const sandbox = runtime(async () => ({ data: { text: 'OpenAI answer', model: 'gpt-6.3-astra' } }));
  sandbox.geminiModel = null;
  assert.equal(sandbox.window.aiReady(), true);
  assert.equal(await sandbox.window.askGemini('Help'), 'OpenAI answer');
  assert.deepEqual(Array.from(sandbox.window.aiEngines().order), ['ChatGPT (server key)', 'Kimi (server key)']);
});
const rush = () => Object.assign(new Error('ChatGPT API error 429: busy, please try again.'), { code: 'upstream_busy' });
test('one "slow down" is waited out on ChatGPT, and switches nothing off', async () => {
  let asked = 0;
  const { window } = runtime(async () => { if (!asked++) throw rush(); return { data: { text: 'ChatGPT answer' } }; });
  assert.equal(await window.askGemini('Mark', { keepOnTimeout: true }), 'ChatGPT answer');
  assert.equal(asked, 2); assert.equal(window.aiLeadDown(), false); assert.equal(window.aiEngines().fellBack, false);
});
test('a longer rush goes to the backup, and marking waits it out when there is none', async () => {
  let asked = 0, hinted = 0;
  const calm = runtime(async (body, name) => { asked++; throw rush(); });
  assert.equal(await calm.window.askGemini('Mark', { keepOnTimeout: true }), 'Gemini answer');
  assert.equal(asked, 3);
  assert.deepEqual(Array.from(calm.window.aiEngines().order).slice(-1), ['ChatGPT (server key)'], 'it rests for a moment');
  let left = 5;
  const alone = runtime(async (body, name) => { if (name === 'askKimi') throw new Error('insufficient balance'); if (left-- > 0) throw rush(); return { data: { text: 'ChatGPT at last' } }; });
  alone.askGeminiDirect = async () => { throw new Error('quota'); };
  assert.equal(await alone.window.askGemini('Mark', { keepOnTimeout: true }), 'ChatGPT at last');
  const hint = runtime(async (body, name) => { if (name === 'askOpenAi') { hinted++; throw rush(); } throw new Error('insufficient balance'); });
  hint.askGeminiDirect = async () => { throw new Error('quota'); };
  await assert.rejects(hint.window.askGemini('Hint', {}), /ChatGPT.*Gemini.*Kimi/);
  assert.equal(hinted, 2, 'somebody waiting for a hint is not kept waiting');
});
