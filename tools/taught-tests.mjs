// 🧠 What Mr Chung taught ChungGPT, as Study Buddy and Papers ask for it (v1.128.0): the page says what a call is
// for and never holds a lesson. The servers' half is functions/test/taught.test.js.   node tools/taught-tests.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), html = read('index.html');
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a + from.length); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
function page({ papers = false, subject = 'science', server = {}, fail = [] } = {}) {
  const sent = [], direct = [];
  const c = vm.createContext({ console: { warn() {} }, setTimeout, clearTimeout, AbortController, DOMException, PAPERS_APP: papers, wsMeta: { subject, level: 'P5' }, learnerGuidance: () => 'LEVEL', notesLedgerReset() {}, guidanceBlock: () => '', notesBlock: () => '', styleBlock: () => '',
    aiThrowIfAborted() {}, _aiCallable: name => async data => { sent.push({ name, data }); return { data: server.reply || { text: '', untaught: true } }; }, askOpenAiServer: async (p, o) => { sent.push({ name: 'openai', p, o }); if (fail.includes('openai')) throw new Error('credit'); return 'openai'; }, askKimiServer: async () => 'kimi',
    askGeminiDirect: async (p, o) => { direct.push({ p, o }); return 'own gemini'; }, aiWithDeadline: f => f(), aiAskRoutes: async (p, o, order) => { for (const e of order) { try { return await c._aiRun(e, p, o); } catch (x) { /* next */ } } } });
  vm.runInContext(cut('function taughtMark(', '/* Whether what is about to be written') + cut('/* 🧠 The mark `aiGrounding` left', 'async function _aiServerAsk(') + cut('function _aiRun(', '/* ⏱ A SLOW ANSWER'), c);
  return { c, sent, direct };
}
test('marking asks for marking lessons, hints and chat for writing lessons, and nothing of it is in the words sent', async () => {
  for (const [kind, use] of [['mark', 'mark'], ['hint', 'help'], ['teach', 'help']]) {
    const h = page(), g = h.c.aiGrounding(kind, { q: 'Why did it dry? [[x]]' });
    await h.c.aiAskWith('PROMPT', { system: 'SYS' + g }, ['openai']);
    const { p, o } = h.sent[0]; assert.equal(p, 'PROMPT'); assert.equal(o.system, 'SYSLEVEL'); assert.deepEqual({ ...o.taught }, { app: 'tutor', use, subject: 'science', topic: '', text: 'Why did it dry? [[x]]' });
  }
  const h = page({ papers: true }); await h.c.aiAskWith('P' + h.c.aiGrounding('mark'), {}, ['openai']); assert.equal(h.sent[0].p, 'PLEVEL'); assert.equal(h.sent[0].o.taught.app, 'papers');
  const e = page({ subject: 'english' }); assert.equal(e.c.aiGrounding('mark'), 'LEVEL'); const q = page(); await q.c.aiAskWith('P', { system: 'S' }, ['openai']); assert.equal(q.sent[0].o.taught, null);
});
test('the Gemini backup is asked through the server; with nothing taught the page\'s own answers, as always', async () => {
  const say = async h => h.c.aiAskWith('P', { system: 'S' + h.c.aiGrounding('hint'), onStream: t => h.sent.push('said ' + t) }, ['openai', 'gemini']);
  const a = page({ fail: ['openai'], server: { reply: { text: 'taught gemini' } } }); assert.equal(await say(a), 'taught gemini'); assert.equal(a.sent[1].name, 'askOpenAi'); assert.equal(a.sent[1].data.engine, 'gemini'); assert.equal(a.sent[1].data.system, 'SLEVEL'); assert.equal(a.sent[2], 'said taught gemini'); assert.equal(a.direct.length, 0);
  const b = page({ fail: ['openai'] }); assert.equal(await say(b), 'own gemini'); await say(b); assert.equal(b.sent.filter(x => x.name === 'askOpenAi').length, 1, 'and it is not asked the long way round again for a while'); assert.ok(!JSON.stringify(b.direct).includes('taught:'));
});
test('the page itself holds no lesson and cannot read where they are kept', () => {
  for (const f of ['index.html', 'papers.html']) assert.ok(!/onlineSettings\/trainer|FROM MR CHUNG, THE TEACHER/.test(read(f)), f);
  const cer = new URL('../../cer/trainer-function/functions/taught.cjs', import.meta.url); if (fs.existsSync(cer)) assert.equal(read('functions/taught.cjs'), fs.readFileSync(cer, 'utf8'));
  for (const call of ['{ prompt: String(prompt == null ? "" : prompt), system: String(opts.system || ""),']) assert.ok(html.includes(call)); assert.equal(html.split('opts.taught ? { taught: opts.taught } : {}').length, 3, 'both ways to ChatGPT, and Kimi, pass it on');
});
