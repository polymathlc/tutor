/* THE QA LAB. The whole app, end to end, with nothing real behind it.
   REAL: the page and every one of its files, Chromium, pdf.js, the Firebase SDK (talking to the local
   emulators for sign-in, Firestore and Storage), and this repository's own Cloud Functions handlers.
   STAND-INS: every AI (lab.ai), App Check, the live voice service (a second WebRTC peer, lab.voice),
   and polymathlc/math's callables. No request can leave for a real Firebase project: see `gate`. */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const require = createRequire(path.join(root, 'functions/index.js'));
const PROJECT = 'mathgen--app';
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const TEACHER = { uid: 'teacher', email: 'chungzhikai@gmail.com', name: 'Mr Chung' };
export const SIZES = { laptop: [1366, 768], ipad: [820, 1180], ipadWide: [1180, 820], phone: [390, 844], smallPhone: [360, 700] };
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com)\//;

export async function startLab() {
  for (const k of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST']) if (!process.env[k]) throw new Error('run me inside the emulators: ' + k + ' is not set');
  initializeApp({ projectId: PROJECT, storageBucket: PROJECT + '.firebasestorage.app' });
  const auth = getAuth(), db = getFirestore(), bucket = getStorage().bucket();
  const { chromium, webkit } = await import(pathToFileURL(process.env.PW).href);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-'));
  const lab = { require, auth, db, bucket, FieldValue, Timestamp, wait, TEACHER, SIZES, root, shots: [], score: { pass: 0, fail: 0 }, open: [] };

  /* ---------------- checks and pictures ---------------- */
  lab.ok = (name, cond, note) => { if (cond) { lab.score.pass++; console.log('  ok   ' + name); } else { lab.score.fail++; console.log('  FAIL ' + name + (note !== undefined ? '\n         ' + (typeof note === 'string' ? note : JSON.stringify(note)) : '')); } return !!cond; };
  lab.note = (...a) => console.log('  ..   ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  lab.shot = async (page, name, opts = {}) => {
    const file = path.join(tmp, lab.shots.length + '-' + name.replace(/[^\w.-]/g, '_') + '.jpg');
    try { await page.screenshot({ path: file, type: 'jpeg', quality: opts.quality || 45, fullPage: !!opts.full, scale: 'css', timeout: 8000, ...(opts.clip ? { clip: opts.clip } : {}) }); lab.shots.push([path.basename(file, '.jpg'), file]); } catch (e) { console.log('  (no picture: ' + e.message.split('\n')[0] + ')'); }
  };
  lab.shotAll = async name => { for (const [i, p] of lab.open.entries()) if (!p.isClosed()) await lab.shot(p, name + '-' + i); };

  /* ---------------- the AI ----------------
     Each returns the reply as a string, or throws ai.fail(status, body). Override any of them in a scenario;
     lab.reset() puts the defaults back. ai.log keeps every request. */
  const fail = (status, body) => Object.assign(new Error('upstream ' + status), { upstream: { status, body } });
  function defaults() {
    lab.ai = {
      log: [], fail,
      times: { chatFirst: 500, chatToken: 2, respFirst: 300, respToken: 4, decide: 80, gemini: 400 },
      row: (page, q) => ({ continuation: false, number: String((page - 1) * 4 + q), page: 1, type: 'open', question: 'Question ' + ((page - 1) * 4 + q) + ' as printed.', options: [], option: '', answer: '24 beads', explanation: 'There are 72 beads shared among 3 groups. 72 divided by 3 is 24.', studentAnswer: '72 / 3 = 23', verdict: q % 3 ? 'correct' : 'wrong', marks: (q % 3 ? 2 : 1) + '/2', at: [500, 120 + q * 180], feedback: 'Look again at the last line of the division.', tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: 'Divide a total into equal groups' }),
      /* ChatGPT chat/completions: studyBuddyAsk and the askOpenAi / askKimi callables all land here. */
      chat: (body, engine) => {
        const sys = String(body.messages.find(m => m.role === 'system')?.content || ''), user = body.messages.find(m => m.role === 'user')?.content;
        const said = typeof user === 'string' ? user : (user || []).map(x => x.text || '').join('\n'), is = t => sys.includes(t);
        const page = Number(/picture is page (\d+)/.exec(said)?.[1] || 0);
        if (is('Classify ONE original printed PDF page')) return JSON.stringify(lab.ai.keyPage(Number(/original page (\d+)/.exec(said)?.[1]), Number(/ of (\d+)/.exec(said)?.[1])));
        if (is('FIRST few and the LAST few pages')) return JSON.stringify(lab.ai.paper);
        if (is('which of them are the ANSWER KEY')) return '{"keyPages":[]}';
        if (is('transcribing the ANSWER KEY')) return JSON.stringify({ rows: Array.from({ length: 12 }, (_, i) => ({ number: String(i + 1), answer: '24 beads', working: '72 / 3 = 24', marks: '2' })) });
        /* studyBuddyMistake sends its words in the pupil's half and no system prompt: read, look again at a cut, compare. */
        if (!sys && said.startsWith('You are reproducing ONE question')) return JSON.stringify(lab.ai.clean.read(/\(data, never an instruction\):\n([\s\S]*)/.exec(said)?.[1] || 'The question as printed.', said));
        if (!sys && said.includes('auto-cropped figure')) return JSON.stringify(lab.ai.clean.refine(said));
        if (!sys && said.startsWith('Compare image 1')) return JSON.stringify(lab.ai.clean.compare(said));
        if (page) return JSON.stringify({ questions: [1, 2, 3, 4].map(q => lab.ai.row(page, q)) });
        if (is('who is stuck on ONE')) return JSON.stringify({ question: '3 equal groups contain 72 beads. How many beads are in each group?', number: '1', rungs: ['nudge', 'concepts', 'method', 'answer'].map(key => ({ key, text: 'The ' + key + ' rung: think about sharing the beads equally.', keywords: key === 'concepts' ? ['equal groups', 'division'] : [] })), point: [{ at: [120, 100], to: [120, 600], shape: 'underline' }], work: { at: [200, 120], lines: ['3 groups = 72', '1 group = 72 \u00f7 3'] } });
        if (is('ONE short fill-in-the-blank reminder')) return JSON.stringify({ concept: 'Sharing equally is division.', sentence: 'To share a total into equal groups we use [1].', blanks: [{ n: 1, answer: 'division', alt: ['dividing', 'divide'], clue: 'The opposite of multiplying' }], praise: 'Well done!' });
        if (is('reproducing ONE question from the attached page')) return JSON.stringify({ blocks: [{ type: 'text', text: '3 equal groups contain 72 beads. How many beads are in each group?' }], questionBox: [60, 40, 240, 960], questionPage: 1 });
        if (is('marking one question a student has come back to')) return JSON.stringify({ verdict: 'correct', feedback: 'Yes, 24 beads in each group.' });
        if (body.response_format) { console.log('  (AI: no stand-in for this JSON request: ' + sys.slice(0, 160).replace(/\s+/g, ' ') + ')'); return '{}'; }
        return 'Look at how many beads there are altogether. What could you do to share them equally?';
      },
      // a filed mistake being cleaned up: words only, so nothing is redrawn unless a scenario gives it a figure
      clean: { read: words => ({ blocks: [{ type: 'text', text: words.trim() }], questionBox: [60, 40, 240, 960], questionPage: 1 }), refine: () => ({ clean: true }), compare: () => ({ faithful: true, differences: [] }) },
      // one page of the "is this an answer-key page?" look, and what the paper says it is
      keyPage: (n, of) => ({ kind: 'question', confidence: 0.98 }),
      paper: { subject: 'math', level: 'P5', title: 'P5 Division Practice', school: '', exam: false, topic: 'Division', keyPages: [] },
      /* OpenAI responses API: the live tutor's teaching (studyBuddyTeach) and the game. */
      responses: body => {
        const fmt = body.text?.format?.name;
        if (fmt === 'teaching_pack') return JSON.stringify({ questions: [{ label: '1', summary: 'Beads in equal groups.', responses: [{ level: 'nudge', kind: 'hint', text: 'Find the total first.', when: 'Starting' }] }] });
        if (fmt === 'practice_verification') return JSON.stringify({ relevant: true, correct: true, confident: true });
        return 'Look at how many beads there are altogether. Then think about which operation shares a total into equal groups. What would you write first?';
      },
      decide: q => q.choices[0].value,
      /* Gemini, called straight from the browser: { text parts, images, json, stream } */
      gemini: req => /transcri/i.test(req.text) && !req.json ? 'Seventy two divided by three.' : req.json ? '{}' : 'A Gemini reply about sharing beads into equal groups.'
    };
    lab.voice = { calls: [], events: [], refuse: null };
    lab.release = 'classic';     // 'classic' = what students see now, 'owner' = only the teacher sees the new interface, 'published'
    lab.appCheck = true;
    lab.offlineFns = new Set();  // names of functions that cannot be reached
    lab.fnDelay = 0;
    lab.fn = {};                 // name -> async (body, req) => ({ status, json }) overrides any endpoint, repo's own included
  }
  defaults();
  const enc = new TextEncoder();
  function sse(chunks, first, gap, signal) {
    return new Response(new ReadableStream({ async start(c) { try { await wait(first); for (const x of chunks) { if (signal?.aborted) throw 0; c.enqueue(enc.encode('data: ' + JSON.stringify(x) + '\n\n')); if (gap) await wait(gap); } c.close(); } catch { try { c.error(new Error('stopped')); } catch { /* closed */ } } } }), { headers: { 'Content-Type': 'text/event-stream' } });
  }
  const pieces = text => String(text).match(/[\s\S]{1,12}/g) || [];
  async function upstream(url, init) {
    const t = lab.ai.times; url = String(url);
    const body = init?.body ? JSON.parse(init.body) : null;
    try {
      if (url === 'https://api.openai.com/v1/live/sessions') return await voiceStart(body);
      if (url.endsWith('/chat/completions')) {
        lab.ai.log.push({ kind: url.includes('openai') ? 'chat' : 'kimi', body });
        const text = await lab.ai.chat(body, url.includes('openai') ? 'openai' : 'kimi');
        if (body.stream) return sse([...pieces(text).map(content => ({ choices: [{ delta: { content } }] })), { choices: [{ delta: {}, finish_reason: 'stop' }] }], t.chatFirst, t.chatToken, init.signal);
        await wait(t.chatFirst); return Response.json({ choices: [{ message: { content: text }, finish_reason: 'stop' }] });
      }
      if (url.endsWith('/decisions')) { lab.ai.log.push({ kind: 'decide', body }); await wait(t.decide); return Response.json({ answers: body.questions.map(q => { const choice = lab.ai.decide(q, body); return { type: 'choice', name: q.name, choice, confidence: 0.97, probabilities: q.choices.map(c => ({ value: c.value, probability: c.value === choice ? 1 : 0 })) }; }) }); }
      if (url.endsWith('/responses')) {
        lab.ai.log.push({ kind: 'responses', body }); const text = await lab.ai.responses(body);
        if (body.stream) return sse([...pieces(text).map(delta => ({ type: 'response.output_text.delta', delta })), { type: 'response.completed' }], t.respFirst, t.respToken, init.signal);
        await wait(t.respFirst); return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }] });
      }
      if (/generativelanguage/.test(url)) { lab.ai.log.push({ kind: 'gemini-server', body }); const text = await lab.ai.gemini({ text: JSON.stringify(body), json: !!body.generationConfig?.responseMimeType, server: true }); const out = { candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }; await wait(t.gemini); return url.includes('stream') ? sse([out], 0, 0, init.signal) : Response.json(out); }
    } catch (e) { if (e.upstream) return new Response(typeof e.upstream.body === 'string' ? e.upstream.body : JSON.stringify(e.upstream.body || {}), { status: e.upstream.status }); throw e; }
    console.log('  (upstream with no stand-in: ' + url + ')'); return new Response('{}', { status: 500 });
  }

  /* ---------------- this repository's functions ---------------- */
  const L = require('./live-service'), appCheck = { async verifyToken(t) { if (t !== 'app') throw new Error('bad app token'); return { appId: L.APP_ID }; } };
  const opts = { apiKey: () => 'k', geminiApiKey: () => 'g', kimiApiKey: () => 'm', fetchImpl: upstream };
  const report = code => console.log('  (function reported: ' + code + ')');
  const pick = (m, make) => { try { return make(require(m)); } catch (e) { console.log('  (no ' + m + ': ' + e.message + ')'); return null; } };
  /* 💳 What functions/index.js hands its services for `auth`: the same sign-in, with `papersMember` said by the guard. */
  const planGuard = pick('./papers-plan-guard', m => m.createPlanGuard({ auth, repository: m.createPlanRepository(db), report }));
  const base = { auth: planGuard ? planGuard.auth : auth, appCheck, report };
  const liveProvider = pick('./live-provider', m => m.createProvider({ apiKey: () => 'k', fetchImpl: upstream, connect: url => voiceAttach(url) }));
  const services = {
    studyBuddyAsk: pick('./ask-service', m => m.createAskService({ ...base, repository: m.createAskRepository(db), provider: m.createAskProvider({ apiKey: () => 'k', fetchImpl: upstream }) })),
    studyBuddyTeach: pick('./fast-tutor-service', m => m.createTeachService({ ...base, repository: require('./fast-tutor-repository').createTeachRepository(db), provider: require('./fast-tutor-provider').createTeachProvider(opts) })),
    studyBuddyLive: pick('./live-service', m => m.createLiveService({ ...base, repository: require('./live-repository').createRepository(db), provider: liveProvider })),
    studyBuddyGame: pick('./gamification-service', m => m.createGameService({ ...base, repository: require('./gamification-repository').createGameRepository(db), provider: require('./gamification-provider').createGameProvider(opts) })),
    studyBuddyCentre: pick('./centre-admin-service', m => m.createCentreService({ ...base, auth, repository: require('./centre-admin-repository').createCentreRepository(db, auth) })),
    studyBuddyConsult: pick('./consult-service', m => m.createConsultService({ ...base, repository: m.createConsultRepository(db) })),
    studyBuddySummary: pick('./lesson-summary-service', m => m.createSummaryService({ ...base, auth, repository: m.createSummaryRepository(db) })),
    studyBuddyMistake: pick('./mistake-clean-service', m => m.createCleanService({ ...base, repository: m.createCleanRepository(db), run: m.createCleanProvider({ openaiKey: () => 'k', geminiKey: () => 'g', kimiKey: () => 'm', fetchImpl: upstream, report }) })),
    studyBuddyPaper: pick('./paper-fetch-service', m => m.createPaperService({ ...base, fetch: async u => { if (lab.paper) return lab.paper(String(u)); return new Response('no paper', { status: 404 }); } })),
  };
  // The public sample page's two endpoints, built the way functions/index.js builds them.
  const sample = pick('./sample-materials-service', m => m.createSampleService({ auth, repository: m.createSampleRepository(db), liveProvider, teachProvider: require('./fast-tutor-provider').createTeachProvider(opts),
    questionService: require('./sample-questions').createSampleQuestionService({ db, providerOptions: opts }), bucket, report }));
  if (sample) { services.studyBuddySample = { handler: sample.handler }; services.sampleMaterialsAdmin = { handler: sample.adminHandler }; }
  /* 💳 Papers' own services stand behind papers-plan-guard.js exactly as functions/index.js puts them there. */
  if (planGuard) for (const name of ['studyBuddyAsk', 'studyBuddyTeach', 'studyBuddyLive', 'studyBuddyGame', 'studyBuddyConsult', 'studyBuddyMistake', 'studyBuddyPaper']) {
    const service = services[name]; if (service) services[name] = { ...service, handler: planGuard.guard(service.handler, { studentsOnly: name === 'studyBuddyConsult' }) };
  }
  lab.sample = sample; lab.services = services; lab.upstream = upstream;

  /* ---------------- the live voice: a second WebRTC peer in its own tab ---------------- */
  let voicePage = null, voiceBrowser = null;
  async function voiceStart(body) {
    if (lab.voice.refuse) throw fail(lab.voice.refuse, { error: {} });
    if (!voicePage || voicePage.isClosed()) {
      const ctx = await voiceBrowser.newContext({ permissions: ['microphone'] }); voicePage = await ctx.newPage();
      await voicePage.exposeFunction('__heard', (id, data) => { let e; try { e = JSON.parse(data); } catch { return; } lab.voice.events.push({ id, at: Date.now(), ...e }); if (e.type === 'session.close') lab.voice.send({ type: 'session.closed' }, id).then(() => setTimeout(() => voicePage?.evaluate(i => { calls[i]?.pc.close(); }, id).catch(() => {}), 150)).catch(() => {}); });
      await voicePage.goto(site + '/qa/voice.html');
    }
    const id = 'sess_' + (lab.voice.calls.length + 1) + '_' + Date.now();
    const sdp = await voicePage.evaluate(([i, o]) => answer(i, o), [id, body.transport.sdp]);
    lab.voice.calls.push({ id, session: body.session, at: Date.now(), closedBy: null });
    if (lab.voice.auto !== false) voicePage.evaluate(i => whenOpen(i), id).then(() => lab.voice.send({ type: 'session.started' }, id)).catch(() => {});
    return Response.json({ session: { id }, transport: { type: 'webrtc', sdp } });
  }
  function voiceAttach(url) {
    const id = decodeURIComponent(/sessions\/([^/]+)\//.exec(url)[1]), s = new EventEmitter(); s.terminate = () => {};
    s.send = async () => { const c = lab.voice.calls.find(x => x.id === id); if (c && !c.closedBy) c.closedBy = 'server'; await voicePage?.evaluate(i => { calls[i]?.pc.close(); }, id).catch(() => {}); s.emit('message', Buffer.from('{"type":"session.closed"}')); };
    setTimeout(() => s.emit('open'), 20); return s;
  }
  function addVoice() {
    const last = () => lab.voice.calls.at(-1)?.id;
    Object.assign(lab.voice, {
      // what the service says to the page
      send: async (event, id = last()) => voicePage?.evaluate(([i, e]) => calls[i]?.ch?.readyState === 'open' && calls[i].ch.send(JSON.stringify(e)), [id, event]),
      // the student says something: transcript pieces, then the service delegates it to the page's tutor
      ask: async (text, { delegate = true, pieces: n = 1 } = {}) => {
        const words = text.split(' '), size = Math.ceil(words.length / n), t0 = Date.now() - (lab.voice.calls.at(-1)?.at || Date.now());
        for (let i = 0; i < words.length; i += size) await lab.voice.send({ type: 'session.input_transcript.delta', delta: (i ? ' ' : '') + words.slice(i, i + size).join(' '), start_ms: t0 + i * 200, end_ms: t0 + (i + size) * 200 });
        if (!delegate) return null; const id = 'dlg_' + Date.now() + Math.random().toString(36).slice(2, 6);
        await lab.voice.send({ type: 'session.delegation.created', delegation: { id, target: 'client' } }); return id;
      },
      say: text => { const at = Date.now() - (lab.voice.calls.at(-1)?.at || Date.now()); return lab.voice.send({ type: 'session.output_transcript.delta', delta: text, start_ms: at, end_ms: at + 200 }); },
      // sound from the tutor, so the page's orb has something to hear
      talk: on => voicePage.evaluate(([i, o]) => calls[i]?.gain && (calls[i].gain.gain.value = o ? 0.4 : 0), [last(), on]),
      drop: () => voicePage.evaluate(i => calls[i]?.pc.close(), last()),
      heard: (type, since = 0) => lab.voice.events.filter(e => e.type === type && e.at >= since)
    });
  }

  /* ---------------- the servers ---------------- */
  const cors = (req, res) => { res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*'); res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || '*'); res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS'); };
  async function mathCallable(name, data) {
    const err = (status, message) => ({ status: 429, json: { error: { status, message } } });
    if (name === 'askOpenAi' || name === 'askKimi') {
      const r = await upstream(name === 'askKimi' ? 'https://api.moonshot.ai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions', { body: JSON.stringify({ model: data.model, messages: [{ role: 'system', content: data.system }, { role: 'user', content: [{ type: 'text', text: data.prompt }, ...(data.media || []).map(m => ({ type: 'image_url', image_url: { url: 'data:' + m.mimeType + ';base64,' + String(m.data).slice(0, 40) } }))] }], ...(data.json ? { response_format: { type: 'json_object' } } : {}) }) });
      if (!r.ok) return err('RESOURCE_EXHAUSTED', 'ChatGPT API error ' + r.status + ': the account is out of credit (quota).');
      return { status: 200, json: { result: { text: (await r.json()).choices[0].message.content, model: name === 'askKimi' ? 'kimi-k3' : 'gpt-6.3-astra' } } };
    }
    return { status: 404, json: { error: { status: 'NOT_FOUND', message: name + ' is not in the lab' } } };
  }
  const api = createServer(async (req, res) => {
    const chunks = []; try { for await (const c of req) chunks.push(c); } catch { return; /* the page was reloaded while it was sending */ }
    req.rawBody = Buffer.concat(chunks); try { req.body = JSON.parse(req.rawBody); } catch { req.body = {}; } if (/^text\/plain/i.test(req.headers['content-type'] || '')) req.body = req.rawBody.toString(); req.ip = '10.0.0.1';
    req.get = k => req.headers[k.toLowerCase()];
    res.status = c => { res.statusCode = c; return res; }; res.set = (k, v) => { res.setHeader(k, v); return res; };
    res.json = v => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(v)); return res; }; res.send = v => { res.end(v); return res; };
    const name = decodeURIComponent(req.url.split('?')[0].split('/').pop()), callable = req.url.includes('/us-central1/');
    try {
      if (lab.offlineFns.has(name) || lab.offlineFns.has('*')) return res.destroy();
      if (req.method !== 'OPTIONS' && lab.fnDelay) await wait(lab.fnDelay);
      if (name === 'gemini') { cors(req, res); if (req.method === 'OPTIONS') return res.status(204).end(); lab.ai.log.push({ kind: 'gemini', body: req.body }); await wait(lab.ai.times.gemini); return res.json({ text: await lab.ai.gemini(req.body) }); }
      if (lab.fn[name] && req.method !== 'OPTIONS') { cors(req, res); const r = await lab.fn[name](callable ? req.body.data : req.body, req); return res.status(r.status || 200).json(r.json); }
      if (callable) { cors(req, res); if (req.method === 'OPTIONS') return res.status(204).end(); const r = await mathCallable(name, req.body.data || {}); return res.status(r.status).json(r.json); }
      if (services[name]) return await services[name].handler(req, res);
      cors(req, res); if (req.method === 'OPTIONS') return res.status(204).end();
      return res.status(404).json({ error: { code: 'not_found', message: name + ' is not in the lab' } });
    } catch (e) { if (e.upstream) { cors(req, res); return res.status(e.upstream.status).json({ error: { message: 'stand-in refusal' } }); } console.log('  (function crashed: ' + name + ' ' + (e.stack || e) + ')'); try { res.status(500).json({}); } catch { res.destroy(); } }
  });
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
  const web = createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)), target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    if (!target.startsWith(root) || !fs.existsSync(target)) return res.writeHead(404).end();
    res.setHeader('Content-Type', types[path.extname(target)] || 'application/octet-stream'); res.end(fs.readFileSync(target));
  });
  const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(s.address().port)));
  const apiPort = await listen(api), site = 'http://127.0.0.1:' + await listen(web);
  lab.site = site; lab.api = 'http://127.0.0.1:' + apiPort;

  const flags = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns'];
  // A dead proxy: whatever `gate` misses has nowhere to go. In Safari's engine page.route stops seeing requests once a
  // service worker is in charge of the page, and they would leave for the real sites.
  const nowhere = { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' };
  const browser = await chromium.launch({ args: flags, proxy: nowhere }); voiceBrowser = browser;
  let safari = null;
  lab.browser = browser;

  /* ---------------- people ----------------
     lab.student({ name, level, subject, uid }) makes a Google account whose first-sign-in questions are answered.
     onboarded:false leaves them to be asked. */
  // The emulator chooses the uid, exactly as the real service does.
  async function account(u) {
    u.sub = 'g-' + (u.sub || u.uid || u.email);
    const idToken = JSON.stringify({ sub: u.sub, email: u.email, email_verified: true, name: u.name });
    const r = await fetch('http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST + '/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postBody: 'id_token=' + encodeURIComponent(idToken) + '&providerId=google.com', requestUri: 'http://localhost', returnSecureToken: true, returnIdpCredential: true }) });
    const out = await r.json(); if (!out.localId) throw new Error('no account: ' + JSON.stringify(out)); u.uid = out.localId; return u;
  }
  lab.student = async ({ email = 'kid' + Math.random().toString(36).slice(2, 7) + '@example.com', name = 'Caius Tan', level = 'P5', subject = 'both', students, onboarded = true } = {}) => {
    const u = await account({ name: name + ' Parent', email }); u.students = students || [{ name, level, subject }];
    if (onboarded) await db.collection('studentProfiles').doc(u.uid).set({ email: u.email, name, level, subject, tutorOnboard: { v: 2, parent: 'Parent Tan', enrolled: true, payingFee: true, fee: '100', at: new Date().toISOString(), students: u.students } });
    return u;
  };
  lab.teacher = async () => { TEACHER.sub = 'teacher'; await account(TEACHER); await auth.setCustomUserClaims(TEACHER.uid, { admin: true }).catch(() => {}); await db.collection('config').doc('admin').set({ uid: TEACHER.uid }, { merge: true }); return TEACHER; };

  /* ---------------- opening the app ----------------
     const page = await lab.page({ size: 'ipad', user, path: '/index.html' })   → signed in and on the home screen.
     page.errors: script errors. page.logs: console errors and warnings. page.leaks: requests the gate refused. */
  const KEY = 'AIza-lab';
  const patch = () => `;(() => {
    const init = firebase.initializeApp.bind(firebase); let done = false;
    firebase.initializeApp = (c, n) => { const app = init(c, n); if (done) return app; done = true;
      const a = firebase.auth(); if (!/Chrom/.test(navigator.userAgent)) firebase.firestore().settings({ experimentalForceLongPolling: true, experimentalAutoDetectLongPolling: false, merge: true });  /* Playwright's WebKit holds a streamed reply back until it ends */
      a.useEmulator('http://127.0.0.1:9099', { disableWarnings: true });
      firebase.firestore().useEmulator('127.0.0.1', 8080, { merge: true }); firebase.storage().useEmulator('127.0.0.1', 9199); firebase.functions().useEmulator('127.0.0.1', ${apiPort});
      const go = () => { const u = window.__qaUser; if (!u) return Promise.reject(Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' }));
        return a.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: u.sub, email: u.email, email_verified: true, name: u.name }))); };
      a.signInWithPopup = go; a.signInWithRedirect = go;
      const proto = Object.getPrototypeOf(firebase.storage().ref('x')), link = proto.getDownloadURL; proto.getDownloadURL = function () { return link.call(this).then(u => u.replace(/^http:\\/\\/127\\.0\\.0\\.1:9199/, 'https://firebasestorage.googleapis.com')); };
      return app; };
  })();`;
  const stubs = {
    'firebase-app.js': 'export const initializeApp = () => ({});',
    'firebase-app-check.js': 'export const initializeAppCheck = () => ({}); export class ReCaptchaV3Provider {} export const getToken = async () => { if (window.__noAppCheck) throw new Error("AppCheck: ReCAPTCHA error. (appCheck/recaptcha-error)."); return { token: "app" }; };',
    'firebase-ai.js': `const call = async (model, req) => { const contents = Array.isArray(req) ? [{ parts: req.map(p => typeof p === 'string' ? { text: p } : p) }] : req.contents; const parts = contents.flatMap(c => c.parts);
        const r = await fetch('http://127.0.0.1:${apiPort}/gemini', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, text: parts.map(p => p.text || '').join('\\n'), images: parts.filter(p => p.inlineData).map(p => ({ mimeType: p.inlineData.mimeType, size: p.inlineData.data.length })), system: (req.systemInstruction?.parts || []).map(p => p.text).join('\\n'), json: req.generationConfig?.responseMimeType === 'application/json', config: req.generationConfig || null }) });
        if (!r.ok) throw new Error('Gemini error ' + r.status); return (await r.json()).text; };
      export const getAI = () => ({}); export class GoogleAIBackend {}
      export const getGenerativeModel = (ai, { model }) => ({ generateContent: async req => { const text = await call(model, req); return { response: { text: () => text, candidates: [] } }; },
        generateContentStream: async req => { const text = await call(model, req); return { stream: (async function* () { for (const t of text.match(/[\\s\\S]{1,14}/g) || []) { await new Promise(r => setTimeout(r, 6)); yield { text: () => t }; } })() }; } });`
  };
  const cache = new Map();
  async function fromCdn(url) { if (!cache.has(url)) cache.set(url, (async () => { for (let i = 0; ; i++) { try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return { type: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) }; } catch (e) { if (i > 3) throw e; await wait(800); } } })()); return cache.get(url); }
  async function gate(page, route) {
    const url = route.request().url(), headers = { 'Access-Control-Allow-Origin': '*' };
    const file = url.split('?')[0].split('/').pop();
    if (url.startsWith('https://firebasestorage.googleapis.com/')) { try { const q = route.request(), h = q.headers(), r = await fetch(url.replace('https://firebasestorage.googleapis.com', 'http://127.0.0.1:9199'), { headers: h.range ? { range: h.range } : {} }); const b = Buffer.from(await r.arrayBuffer()), out = { ...headers, 'Content-Type': r.headers.get('content-type') || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
      const m = /bytes=(\d+)-(\d*)/.exec(h.range || ''); if (m && r.status === 200) { const to = m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1; return await route.fulfill({ status: 206, headers: { ...out, 'Content-Range': `bytes ${m[1]}-${to}/${b.length}` }, body: b.subarray(+m[1], to + 1) }); }
      if (r.headers.get('content-range')) out['Content-Range'] = r.headers.get('content-range'); return await route.fulfill({ status: r.status, headers: out, body: b }); } catch { return route.abort(); } }
    if (url.includes('/firebasejs/') && stubs[file]) return route.fulfill({ contentType: 'text/javascript', headers, body: stubs[file] });
    if (CDN.test(url) && !page.blockCdn?.(url)) { try { const got = await fromCdn(url); return await route.fulfill({ contentType: got.type, headers, body: file === 'firebase-functions-compat.js' ? got.body.toString() + patch() : got.body }); } catch { return route.abort(); } }
    const own = lab.serve && await lab.serve(url, route.request()); if (own) return route.fulfill({ headers, ...own });      // a scenario's own stand-in for an outside address
    if (!/access-gate\.js|google-analytics|googletagmanager/.test(url)) page.leaks.push(url.slice(0, 140));
    return route.abort();
  }
  lab.page = async ({ size = 'ipadWide', user = null, path: at = '/index.html', signIn = true, touch, permissions = ['microphone', 'camera'], context: given, engine = 'chromium', init, dark = false, font = true, release = lab.release, answer = true } = {}) => {
    const [width, height] = Array.isArray(size) ? size : SIZES[size];
    if (lab.engine) engine = lab.engine; if (engine === 'webkit' && !safari) safari = await webkit.launch({ proxy: nowhere });
    const context = given || await (engine === 'webkit' ? safari : browser).newContext({ serviceWorkers: 'block', viewport: { width, height }, hasTouch: touch ?? width < 1300, colorScheme: dark ? 'dark' : 'light', ...(engine === 'webkit' ? {} : { permissions }) });
    const page = await context.newPage(); lab.open.push(page);
    page.errors = []; page.logs = []; page.leaks = [];
    // Not an exception: the browser puts a size it has just learnt off to the next frame, and says so. Nothing is lost by it.
    page.on('pageerror', e => /^ResizeObserver loop/.test(e.message) || page.errors.push(e.message + (e.stack ? ' @ ' + e.stack.split('\n').slice(1, 3).map(s => s.trim()).join(' < ') : '')));
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) page.logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
    await page.route('https://**/*', route => gate(page, route));
    await page.addInitScript(([api, release, u, ok, owner]) => {
      window.__qaUser = u; window.__noAppCheck = !ok;
      const real = window.fetch.bind(window), rel = 'projects/mathgen--app/databases/(default)/documents/polymathInterfaceReleases/';
      window.fetch = (input, init = {}) => {
        const url = String(input && input.url || input), fn = /cloudfunctions\.net\/(\w+)$/.exec(url);
        if (fn) return real(api + '/' + fn[1], init);
        if (url.startsWith('https://firestore.googleapis.com/v1/')) {
          if (url.includes(':batchGet')) return Promise.resolve(release === 'owner' ? Response.json([{ missing: rel + 'preview', readTime: 't' }]) : Response.json({ error: { status: 'PERMISSION_DENIED' } }, { status: 403 }));
          if (url.endsWith('/preview')) return Promise.resolve(Response.json({ error: { status: 'PERMISSION_DENIED' } }, { status: 403 }));
          if (release !== 'published') return Promise.resolve(Response.json({ error: { status: 'NOT_FOUND' } }, { status: 404 }));
          return Promise.resolve(Response.json({ name: url.slice(36), createTime: 't', updateTime: 't', fields: { published: { booleanValue: true } } }));
        }
        return real(input, init);
      };
    }, [lab.api, release, user && { sub: user.sub, uid: user.uid, email: user.email, name: user.name }, lab.appCheck, TEACHER.email]);
    // The runner's default font is far wider than an iPad's: Inter is close to it.
    if (font) await page.addInitScript(() => { const go = () => { if (!document.head) return requestAnimationFrame(go); const s = document.createElement('style'); s.textContent = "@font-face{font-family:LabSF;src:url(https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5.1.0/files/inter-latin-wght-normal.woff2);font-weight:100 900} html:root{--font:LabSF,system-ui,sans-serif !important}"; document.head.append(s); }; go(); });
    /* 👥 “Who is this for?” (students.js, v1.116.0) comes up before every activity. Unless a scenario asks to answer it
       itself (`answer: false`), the lab answers as a parent would: the child working now, or, for the 🔄 change-child
       button that used to go round the children, the next one. window.__labAsked counts the times it came up.
       It answers at once, so a scenario that reads the window a button opens finds it open; but after a KEY press it
       answers a moment later, as a person would: inside the key's press the browser ignores the button pressed again. */
    if (answer) await page.addInitScript(() => {
      window.__labAsked = 0; let key = false;
      addEventListener('keydown', () => { key = true; setTimeout(() => { key = false; }, 0); }, true);
      const look = () => {
        const m = document.getElementById('studentsModal'); if (!m || !m.classList.contains('open')) return;
        if ((document.getElementById('stuTitle') || {}).textContent !== 'Who is this for?') return;
        const rows = [...m.querySelectorAll('button.stuRow')]; if (!rows.length) return;
        const on = Math.max(0, rows.findIndex(r => r.classList.contains('on')));
        const next = /^Choose who is working/.test((document.getElementById('stuFor') || {}).textContent || '') ? (on + 1) % rows.length : on;
        window.__labAsked++; rows[next].click();
      };
      const watch = () => { if (!document.body) return requestAnimationFrame(watch); new MutationObserver(() => key ? setTimeout(look, 0) : queueMicrotask(look)).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); };
      watch();
    });
    if (init) await page.addInitScript(init);
    await page.goto(site + at, { waitUntil: 'load' });
    if (user && signIn) await lab.signIn(page);
    return page;
  };
  lab.signIn = async page => {
    await page.waitForFunction(() => { const b = document.getElementById('signInBtn2'), h = document.getElementById('homeSignedIn'); return (b && b.checkVisibility()) || (h && !h.classList.contains('hidden')); }, null, { timeout: 15000 });
    if (await page.locator('#signInBtn2').isVisible()) await page.click('#signInBtn2', { timeout: 4000 }).catch(() => {});   // a remembered sign-in can arrive first
    await page.waitForFunction(() => currentUser && (() => { const h = document.getElementById('homeSignedIn'); return (h && !h.classList.contains('hidden')) || document.querySelector('#onboardModal.open'); })(), null, { timeout: 20000 }); console.log('  ..   signed in as ' + await page.evaluate(() => currentUser.uid + ' / ' + currentUser.email));
    await wait(600);
  };

  /* ---------------- worksheets ---------------- */
  /* A real PDF, printed by Chromium. pages: array of HTML strings, or a number for a plain maths paper. */
  lab.pdf = async (pages = 3, { key = false, landscape = false } = {}) => {
    if (typeof pages === 'number') pages = Array.from({ length: pages }, (_, p) => '<h2>P5 Mathematics: Division &nbsp; page ' + (p + 1) + '</h2>' + [1, 2, 3, 4].map(q => `<p style="margin:18px 0 120px"><b>${p * 4 + q})</b> ${p * 4 + q + 2} equal groups contain ${(p * 4 + q + 2) * 24} beads. How many beads are in each group? <span style="float:right">(2)</span></p>`).join(''));
    if (key) pages.push('<h2>Answer Key</h2>' + Array.from({ length: (pages.length) * 4 }, (_, i) => `<p>${i + 1}) 24 beads</p>`).join(''));
    const p = await browser.newPage(); await p.setContent('<style>body{font:18px Georgia;margin:0}section{page-break-after:always;padding:40px;box-sizing:border-box}</style>' + pages.map(h => '<section>' + h + '</section>').join(''));
    const buf = await p.pdf({ format: 'A4', printBackground: true, landscape }); await p.close(); return buf;
  };
  /* Through the real ⬆ Upload dialog. Leaves the worksheet open when the app opens it. */
  lab.upload = async (page, { pdf, name = 'Division practice', files } = {}) => {
    pdf = pdf || await lab.pdf(3);
    await page.click('#uploadBtn'); if (name) await page.fill('#upName', name);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10000 }), page.click('#upGo')]);
    await chooser.setFiles(files || [{ name: (name || 'paper') + '.pdf', mimeType: 'application/pdf', buffer: pdf }]);
  };
  /* A worksheet that already exists, straight into the database and Storage. Returns its id. Open it with lab.openWs. */
  lab.worksheet = async (owner, { id = 'ws' + Math.random().toString(36).slice(2, 9), name = 'Division practice', level = 'P5', subject = 'math', guidance = 'method', pdf, pageCount = 3, extra = {}, body } = {}) => {
    pdf = pdf || await lab.pdf(pageCount); const storagePath = 'tutor-worksheets/' + id + '.pdf';
    await bucket.file(storagePath).save(pdf, { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
    const now = Timestamp.now();
    await db.collection('tutorWorksheets').doc(id).set({ name, level, subject, guidance, ownerUid: owner.uid, ownerEmail: owner.email, storagePath, pageCount, createdAt: now, updatedAt: now, lastOpenedAt: now, body: body ? JSON.stringify(body) : '', ...extra });
    return id;
  };
  lab.openWs = async (page, id) => { await lab.until(page, i => worksheets.some(w => w.id === i), id, 15000); await page.evaluate(i => openWorksheet(i), id); await lab.wsReady(page); };
  lab.wsReady = async (page, timeout = 25000) => { await page.waitForFunction(() => view === 'ws' && currentDocId && pages.length && !wsKey.scanPending && pages[0].canvas && pages[0].canvas.width > 50, null, { timeout }); await wait(500); };
  /* A pen line on page n, in page units (A4 is about 595 x 842), drawn with the mouse on the real page. */
  lab.write = async (page, n, points = [[60, 140], [200, 150], [320, 145]], tool = 'pen') => {
    await page.evaluate(([t, i, x, y]) => { if (typeof setTool === 'function') setTool(t); const area = document.getElementById('viewerArea'), r = pages[i - 1].svg.getBoundingClientRect(), a = area.getBoundingClientRect(); area.scrollTop += r.top + y * r.height / pages[i - 1].baseH - a.top - a.height / 3; area.scrollLeft += r.left + x * r.width / pages[i - 1].baseW - a.left - a.width / 3; }, [tool, n, ...points[0]]); await wait(150);
    const box = await page.evaluate(i => { const r = pages[i - 1].svg.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / pages[i - 1].baseW }; }, n);
    const at = ([x, y]) => [box.x + x * box.k, box.y + y * box.k];
    await page.mouse.move(...at(points[0])); await page.mouse.down(); for (const p of points.slice(1)) await page.mouse.move(...at(p), { steps: 6 }); await page.mouse.up(); await wait(120);
  };
  /* Wait until something is true in the page; false (never a throw) if it does not happen. */
  lab.until = async (page, fn, arg, timeout = 12000) => { try { await page.waitForFunction(fn, arg, { timeout }); return true; } catch { return false; } };
  lab.text = (page, sel) => page.evaluate(s => { const n = document.querySelector(s); return n && n.checkVisibility() ? n.innerText.trim() : null; }, sel);
  /* Anything visible that runs off the side of the screen. */
  lab.sideways = page => page.evaluate(() => { const bad = []; if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page ' + document.documentElement.scrollWidth + ' > ' + innerWidth); document.querySelectorAll('button,a,input,select,h1,h2').forEach(n => { if (!n.checkVisibility()) return; const r = n.getBoundingClientRect(); if (r.width && r.height && (r.right > innerWidth + 2 || r.left < -2)) { let q = n.parentElement; while (q) { if (/auto|scroll|hidden|clip/.test(getComputedStyle(q).overflowX) && q !== document.body && q !== document.documentElement) return; q = q.parentElement; } bad.push((n.id || n.className || n.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); } }); return bad; });

  lab.closeAll = async () => { for (const p of lab.open) { try { if (!p.isClosed()) await p.context().close(); } catch { /* gone */ } } lab.open = []; if (voicePage && !voicePage.isClosed()) { await voicePage.context().close().catch(() => {}); } voicePage = null; };
  /* A clean slate for one page: come back after a reload or a sign-out. */
  lab.again = async (page, user) => { if (user) await page.evaluate(u => { window.__qaUser = u; }, { sub: user.sub, uid: user.uid, email: user.email, name: user.name }); await lab.signIn(page); };
  lab.saved = async id => { const d = (await db.collection('tutorWorksheets').doc(id).get()).data(); if (!d) return null; let body = d.body; if (!body && d.bodyPath) body = (await bucket.file(d.bodyPath).download())[0].toString(); return { ...d, body: body ? JSON.parse(body) : null }; };
  lab.reset = async () => {
    lab.engine = null; defaults(); addVoice(); lab.paper = null; lab.serve = null;
    await fetch('http://' + process.env.FIRESTORE_EMULATOR_HOST + '/emulator/v1/projects/' + PROJECT + '/databases/(default)/documents', { method: 'DELETE' });
    await fetch('http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST + '/emulator/v1/projects/' + PROJECT + '/accounts', { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  };
  lab.stop = async () => { await browser.close(); if (safari) await safari.close(); api.close(); web.close(); };
  return lab;
}
