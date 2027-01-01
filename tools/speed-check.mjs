/* =====================================================================
   ⏱ HOW LONG A STUDENT WAITS — measured, not guessed (v1.106.0)
   ---------------------------------------------------------------------
   Opens index.html in a real browser, puts this repository's own server
   functions behind it, and times what a student sees: the first mark and the
   last on a paper, and the first words of a live answer.

   WHAT IS REAL: the page, its CORS preflights, its streams, its gates and
   retries, the canvas work, and the server's handlers.
   WHAT IS A STAND-IN: the network, the database and the AI, each a fixed
   delay given below. So the numbers compare two versions of this app under
   the SAME conditions. They are not a promise about any one day's AI speed.

     PW=…/playwright/index.mjs node tools/speed-check.mjs [repository]
     UPDATED=1 — the interface the owner previews, instead of the classic one
     ONLY=live|marking   CPU=4 — a slower device   TRACE=1 — every request
   No key, account, microphone or paid model is involved. Not run by CI.
   ===================================================================== */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { withStudyUpdate, waitForStudyUpdate } from './release-fixture.mjs';

const root = path.resolve(process.argv[2] || '.');
const require = createRequire(path.join(root, 'functions/index.js'));
const { chromium } = await import(pathToFileURL(process.env.PW).href);
const T = { rtt: 230, database: 35, revoked: 120, liveFirst: 1500, liveToken: 12, markThink: 10000, markToken: 5.5, select: 700, quota: 250, gemini: 1100 };
const wait = ms => new Promise(r => setTimeout(r, ms));
let credit = true;

/* ---- the AI ---- */
const liveWords = '[[focus p1 | Question 1 | Three equal groups]] Look at how many beads there are altogether and how many groups share them equally. Then think about which operation shares a total into equal groups. What would you write first?'.match(/\S+\s*/g);
function sse(chunks, first, gap, signal) {
  const enc = new TextEncoder();
  return new Response(new ReadableStream({ async start(c) {
    try { await wait(first); for (const x of chunks) { if (signal?.aborted) throw 0; c.enqueue(enc.encode('data: ' + JSON.stringify(x) + '\n\n')); await wait(gap); } c.close(); } catch { try { c.error(new Error('stopped')); } catch {} }
  } }));
}
const row = (page, q) => ({ continuation: false, number: String((page - 1) * 6 + q), page: 1, type: 'open', question: 'Work out the value of the unknown in this question and show every step of your working clearly.', options: [], option: '', answer: '24 beads', explanation: 'There are 72 beads shared equally among 3 groups, so one group has 72 divided by 3, which is 24 beads. Check by multiplying back.', studentAnswer: '72 / 3 = 23', verdict: q % 3 ? 'correct' : 'wrong', marks: (q % 3 ? 2 : 1) + '/2', at: [500, 120 + q * 120], feedback: 'Your method is right. Look again at the last line of the division.', tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: 'Divide a total into equal groups' });
const markReply = page => JSON.stringify({ questions: [1, 2, 3, 4, 5, 6].map(q => row(page, q)) });
async function upstream(url, init) {
  const body = JSON.parse(init.body);
  if (url.includes('api.openai.com')) {
    if (!credit) { await wait(T.quota); return new Response('{"error":{"code":"insufficient_quota"}}', { status: 429 }); }
    if (url.endsWith('/decisions')) { await wait(T.select); const q = body.questions[0]; return Response.json({ answers: [{ type: 'choice', name: q.name, choice: 'FRESH', confidence: 0.97, probabilities: q.choices.map((c, i) => ({ value: c.value, probability: c.value === 'FRESH' ? 1 : 0 })) }] }); }
    if (url.endsWith('/chat/completions')) {
      const page = Number(/picture is page (\d+)/.exec(JSON.stringify(body.messages))?.[1] || 1), words = markReply(page).match(/[\s\S]{1,4}/g);
      return sse([...words.map(content => ({ choices: [{ delta: { content } }] })), { choices: [{ delta: {}, finish_reason: 'stop' }] }], T.markThink, T.markToken, init.signal);
    }
    if (!body.stream) { await wait(1500); return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ questions: [{ label: '1', summary: 'Beads in equal groups.', responses: [{ level: 'nudge', kind: 'hint', text: 'Find the total first.', when: 'Starting' }] }] }) }] }] }); }
    return sse([...liveWords.map(delta => ({ type: 'response.output_text.delta', delta })), { type: 'response.completed' }], T.liveFirst, T.liveToken * 1.4, init.signal);
  }
  if (url.includes('stream')) return sse(liveWords.map((text, i) => ({ candidates: [{ content: { parts: [{ text }] }, ...(i === liveWords.length - 1 ? { finishReason: 'STOP' } : {}) }] })), T.gemini, T.liveToken, init.signal);
  await wait(T.gemini + liveWords.length * T.liveToken); return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: liveWords.join('') }] } }] });
}

/* ---- this repository's server ---- */
const { APP_ID } = require('./live-service'), { createTeachService } = require('./fast-tutor-service'), { createTeachProvider } = require('./fast-tutor-provider');
const auth = { async verifyIdToken(t, revoked) { if (revoked) await wait(T.revoked); return { uid: 'child', firebase: { sign_in_provider: 'google.com' } }; } }, appCheck = { async verifyToken() { return { appId: APP_ID }; } };
let pack = null; const db = n => wait(T.database * n);
const options = { apiKey: () => 'k', geminiApiKey: () => 'g', kimiApiKey: () => '', fetchImpl: upstream };
const teach = createTeachService({ auth, appCheck, provider: createTeachProvider(options), repository: {
  async resolve() { await db(1); return { uid: 'child', learner: 'l', ceiling: 'method', authority: { ceiling: 'method', level: 'P5', subject: 'math', keyRows: [], keyPages: [], pageCount: 6 } }; },
  async read() { await db(1); return pack; }, async reserve() { await db(3); return { id: 1 }; }, async release() { await db(3); }, async save(c, b, p) { pack = p; } } }).handler;
let ask = null;
if (fs.existsSync(path.join(root, 'functions/ask-service.js'))) {
  const A = require('./ask-service');
  ask = A.createAskService({ auth, appCheck, provider: A.createAskProvider({ apiKey: () => 'k', fetchImpl: upstream }), repository: { async reserve() { await db(3); }, async warm() { await db(1); } } }).handler;
}
const api = createServer(async (req, res) => {
  if (process.env.TRACE) console.log(Date.now() % 1e6, req.method, req.url);
  await wait(T.rtt);
  const chunks = []; for await (const c of req) chunks.push(c);
  req.rawBody = Buffer.concat(chunks); try { req.body = JSON.parse(req.rawBody); } catch { req.body = {}; }
  req.get = k => req.headers[k.toLowerCase()];
  res.status = c => { res.statusCode = c; return res; }; res.set = (k, v) => { res.setHeader(k, v); return res; };
  res.json = v => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(v)); return res; }; res.send = v => { res.end(v); return res; };
  if (req.url === '/teach') return teach(req, res);
  if (req.url === '/ask' && ask) return ask(req, res);
  // `askOpenAi`, the callable: the same call, handed back when it is finished.
  res.set('Access-Control-Allow-Origin', req.headers.origin || '*').set('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(204).send('');
  await db(4); const r = await upstream('https://api.openai.com/v1/chat/completions', { body: JSON.stringify({ messages: req.body.prompt }) });
  if (!r.ok) return res.status(429).json({ error: 'ChatGPT API error 429' });
  const text = (await r.text()).split('\n').filter(l => l.startsWith('data:')).map(l => JSON.parse(l.slice(5)).choices[0].delta.content || '').join('');
  res.json({ text, model: 'gpt-6.3-astra' });
});
const site = createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)); const target = file.endsWith('/') ? file + 'index.html' : file;
  if (!target.startsWith(root) || !fs.existsSync(target)) return res.writeHead(404).end();
  res.setHeader('Content-Type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(target)] || 'application/octet-stream'); res.end(fs.readFileSync(target));
});
const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port)));
const [apiAt, siteAt] = [await listen(api), await listen(site)];

const browser = await chromium.launch({});
const page = await (await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true })).newPage();
const faults = []; page.on('pageerror', e => faults.push(e.message));
await page.route('https://**/*', route => {
  const url = route.request().url(), js = body => route.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body });
  if (url.endsWith('/firebase-app.js')) return js('export const initializeApp = () => ({});');
  if (url.endsWith('/firebase-app-check.js')) return js('export const initializeAppCheck = () => ({}); export class ReCaptchaV3Provider {} export const getToken = async () => ({ token: "app" });');
  if (url.endsWith('/firebase-ai.js')) return js('export const getAI = () => ({}); export class GoogleAIBackend {} export const getGenerativeModel = () => ({});');
  return route.abort();
});
if (process.env.UPDATED) await withStudyUpdate(page);
await page.goto(siteAt + '/index.html');
if (process.env.UPDATED) await waitForStudyUpdate(page); else await page.waitForTimeout(800);
/* The endpoints are constants in a module; the page's own fetch sends them here. */
await page.evaluate(at => {
  const real = window.fetch.bind(window);
  window.fetch = (url, init) => { const m = /cloudfunctions\.net\/(studyBuddyTeach|studyBuddyAsk|askOpenAi)$/.exec(String(url)); return real(m ? at + { studyBuddyTeach: '/teach', studyBuddyAsk: '/ask', askOpenAi: '/callable' }[m[1]] : url, init); };
  const user = { uid: 'child', email: 'x@example.invalid', getIdToken: async () => 'id' };
  window.firebase = { functions: true, auth: () => ({ currentUser: user }), app: () => ({ functions: () => ({ httpsCallable: () => async data => {
    const r = await window.fetch('https://x.cloudfunctions.net/askOpenAi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (!r.ok) throw new Error((await r.json()).error); return { data: await r.json() }; } }) }) };
  window.liveAppCheckToken = async () => 'app';
  currentUser = user; myStudents = [{ name: 'Test', level: 'P5', subject: 'math' }]; _activeIdx = 0;
  loadTeachingNotes = async () => []; keyEnsureReady = async () => true; paperLevelEnsure = async () => ''; setDirty = () => {}; scheduleRaster = () => {}; fileMistakes = async () => ({ filed: 0, wentPast: 0 });
  kwQuizForLive = mthAfterLive = () => {}; if (typeof StudyAdventure !== 'undefined') StudyAdventure.marked = () => {};
  premarkSoon = () => {}; const auto = fastTutorPrepareSoon; fastTutorPrepareSoon = () => {}; window.__prepare = () => fastTutorPrepareNext();
  const box = $('pagesContainer'); box.replaceChildren(); pages = []; const W = 595, H = 842;
  for (let n = 1; n <= 6; n++) {
    const wrap = document.createElement('div'); wrap.className = 'pageWrap'; wrap.style.cssText = 'width:' + W + 'px;height:' + H + 'px';
    const canvas = document.createElement('canvas'); canvas.width = W * 2; canvas.height = H * 2; const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none' }); svg.classList.add('overlay');
    const draw = (ctx, k) => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W * k, H * k); ctx.fillStyle = '#111'; ctx.font = 18 * k + 'px serif'; for (let q = 0; q < 6; q++) ctx.fillText((n * 10 + q) + ') Three equal groups contain 72 beads.', 40 * k, (90 + q * 120) * k); };
    draw(canvas.getContext('2d'), 2); wrap.append(canvas, svg); box.append(wrap);
    const p = { num: n, baseW: W, baseH: H, wrap, canvas, svg, renderTask: null, page: { getViewport: ({ scale }) => ({ width: W * scale, height: H * scale, scale }), render: ({ canvasContext, viewport }) => ({ promise: new Promise(r => setTimeout(() => { draw(canvasContext, viewport.scale); r(); }, 60)) }) } };
    pages.push(p); attachOverlayHandlers(p);
  }
  ensurePageRaster = async () => {}; renderPageCanvas = () => {};
  annotations = [1, 2, 3, 4, 5, 6].map(n => ({ id: 'i' + n, page: n, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 60, y: 140 }, { x: 460, y: 152 }] }));
  teachingNotes = []; notesOwnerUid = 'teacher'; notesLoaded = true; notesLoading = null; notesBusy = false; notesWatching = notesOwner(); _notesUnsub = () => {};
  wsKey = { pages: [], rows: [], scanned: true, scanVersion: 2, scanPending: false };
  wsMeta = Object.assign(wsMeta, { level: 'P5', subject: 'math', guidance: 'method', assignmentId: '' }); scale = 1; view = 'ws'; currentDocId = 'speed-check'; wsEpoch++; showView('ws');
}, apiAt);
await page.waitForTimeout(1500);
// Interception answers preflights itself, so it is switched off before anything is timed.
await page.unroute('https://**/*');
if (process.env.CPU) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU) });
const out = { version: await page.evaluate(() => APP_VERSION), interface: process.env.UPDATED ? 'preview' : 'classic' };
const only = process.env.ONLY || '';

if (only !== 'marking') {
  await page.evaluate(() => { openBuddy('live'); });
  await page.waitForTimeout(1200);                      // the tab is open while the student gets ready to speak
  const live = async question => page.evaluate(async question => {
    const t0 = performance.now(); let first = 0, sent = [];
    clearInterval(liveTutor.tick); liveTutor.generation++; liveTutor.phase = 'live'; liveTutor.epoch = wsEpoch; liveTutor.worksheetId = currentDocId; liveTutor.guidance = wsMeta.guidance; liveTutor.turn = null; liveTutor.separateNext = false;
    liveTutor.delegations = new Set(); liveTutor.checkController = null; liveTutor.working = false; liveTutor.transcript = (liveTutor.transcript || []).concat({ who: 'student', text: question, start: Date.now(), end: Date.now() + 1, newTurn: true });
    liveTutor.channel = { readyState: 'open', send: v => { v = JSON.parse(v); if (v.type === 'session.commentary.append') { first = first || performance.now() - t0; sent.push(v.content); } } };
    await runLiveDelegation('d' + t0, liveTutor.generation);
    return { sent: (fastTutorState.timing || {}).dispatch, first: Math.round(first), done: Math.round(performance.now() - t0), words: sent.join(' ') };
  }, question);
  const settle = () => page.waitForTimeout(6500);       // longer than the browser remembers a preflight unasked
  out.liveFirstQuestion = await live('Can you check my working for question 1'); await settle();
  await page.evaluate(() => window.__prepare()); await page.waitForTimeout(300);
  await live('Is my working right for question 1'); await settle();
  out.liveFollowUp = await live('How many beads should each group get'); await settle();
  credit = false;
  await live('Can you check my working for question 1'); await settle();
  out.liveOutOfCredit = await live('Can you check my working for question 1 again'); credit = true;
}
if (only !== 'live') {
  out.marking = await page.evaluate(async () => {
    openBuddy('marking'); await new Promise(r => setTimeout(r, 1200));
    const t0 = performance.now(), at = {}; const see = () => { const n = document.querySelectorAll('#markList .ansCard').length; if (n && !at.firstMark) at.firstMark = Math.round(performance.now() - t0); if (n >= 6 && !at.sixMarks) at.sixMarks = Math.round(performance.now() - t0); if (n >= 36 && !at.allShown) at.allShown = Math.round(performance.now() - t0); };
    const watch = new MutationObserver(see); watch.observe($('markList'), { childList: true });
    await runMarking(); see(); watch.disconnect();
    return Object.assign(at, { finished: Math.round(performance.now() - t0), questions: marking.items.length, marks: JSON.stringify(marking.items.map(i => [i.number, i.verdict, i.marks, i.answer, i.feedback, i.explanation, i.studentAnswer, i.at, i.page])) });
  });
  const { createHash } = await import('node:crypto'); out.marking.marks = createHash('sha256').update(out.marking.marks).digest('hex').slice(0, 16);
}
out.faults = faults.slice(0, 5);
console.log(JSON.stringify(out, null, 1));
await browser.close(); api.close(); site.close(); process.exit(0);
