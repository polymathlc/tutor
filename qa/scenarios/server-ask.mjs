import { watch, lesson } from '../lib-server.mjs';
const own = new Map();
function takeOver(lab, name, make) { if (!own.has(name)) own.set(name, lab.services[name]); lab.services[name] = make ? { handler: make(own.get(name)) } : own.get(name); }
async function marked(lab, page, n, ms) { await page.evaluate(() => { openBuddy('marking'); runMarking(); }); return lab.until(page, k => !marking.running && marking.items.filter(i => !i.early).length >= k, n, ms); }

/* SERVER-5: the line goes silent part-way through a page. The page is meant to ask the ordinary route; it gives up on ChatGPT instead. */
export async function lineGoesQuiet(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid, { pageCount: 1 }), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); await lab.write(page, 1); let callable = 0, asked = 0; const chat = lab.ai.chat;
  page.on('request', r => { if (r.url().endsWith('/askOpenAi') && r.method() === 'POST') callable++; });
  takeOver(lab, 'studyBuddyAsk', real => async (req, res) => {
    if (req.method === 'OPTIONS' || req.body?.action === 'warm') return real.handler(req, res);
    asked++; res.setHeader('Access-Control-Allow-Origin', req.headers.origin); res.setHeader('Content-Type', 'application/x-ndjson'); res.statusCode = 200;
    res.write('{"type":"started"}\n{"type":"delta","delta":"{\\"questions\\":["}\n');   // …and never another word
  });
  try {
    const t = Date.now(); await page.evaluate(() => { openBuddy('marking'); runMarking(); });
    lab.ok('the ordinary route is asked when the streamed line goes dead', await lab.until(page, () => marking.items.length >= 4, null, 45000), { seconds: Math.round((Date.now() - t) / 1000), streamedAsked: asked, callable });
    const e = await page.evaluate(() => ({ why: aiEngines().why, order: aiEngines().order, down: aiLeadDown() }));
    lab.ok('ChatGPT is not switched off for ten minutes by one dead line', !e.down, e);
    lab.note(page.logs.filter(l => /refused|stood down|Marking page/.test(l)).slice(0, 6)); await lab.shot(page, 'line-went-quiet');
  } finally { takeOver(lab, 'studyBuddyAsk'); lab.ai.chat = chat; }
}
lineGoesQuiet.limit = 200000;

/* SERVER-6: the class marks together and ChatGPT says "slow down" once. The backup engine is healthy here. */
const isPage = b => /picture is page (\d+)/.test(JSON.stringify(b.messages));
export async function oneBusyReply(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid, { pageCount: 6 }), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); await lab.write(page, 1); const chat = lab.ai.chat; let busy = 0; const by = { chatgpt: 0, gemini: 0 };
  lab.ai.chat = (b, e) => { if (isPage(b)) { if (busy++ < 1) throw lab.ai.fail(429, { error: { code: 'rate_limit_exceeded', type: 'tokens', message: 'Rate limit reached for gpt-6.1-sol on tokens per min. Please try again in 1.2s.' } }); by.chatgpt++; } return chat(b, e); };
  const gem = lab.ai.gemini; lab.ai.gemini = r => { const m = /picture is page (\d+)/.exec(r.text + ' ' + r.system); if (m) { by.gemini++; return JSON.stringify({ questions: [1, 2, 3, 4].map(q => lab.ai.row(+m[1], q)) }); } return gem(r); };
  const run = async () => { await page.evaluate(() => { openBuddy('marking'); runMarking({ mode: 'all' }); }); await lab.until(page, () => !marking.running && marking.items.length > 0, null, 60000); };
  await run(); const first = { ...by }; await lab.wait(3000); by.chatgpt = by.gemini = 0; await run();
  const e = await page.evaluate(() => ({ down: aiLeadDown(), why: aiEngines().why.openai, order: aiEngines().order, items: marking.items.length }));
  lab.note('first run, pages read by', first, 'marked again 3 s later, pages read by', by, e);
  lab.ok('one "slow down" does not switch ChatGPT off for ten minutes', !e.down && !by.gemini, e); await lab.shot(page, 'one-busy-reply');
}
/* SERVER-6b: "slow down" for twelve seconds, and no backup engine with credit. */
export async function busyForTwelveSeconds(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid, { pageCount: 6 }), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); await lab.write(page, 1); const chat = lab.ai.chat; let from = 0;
  lab.ai.chat = (b, e) => { if (e === 'kimi') throw lab.ai.fail(429, { error: { message: 'insufficient balance' } }); if (isPage(b)) { from = from || Date.now(); if (Date.now() - from < 12000) throw lab.ai.fail(429, { error: { code: 'rate_limit_exceeded', message: 'Rate limit reached. Please try again in 1.2s.' } }); } return chat(b, e); };
  lab.ai.gemini = () => { throw lab.ai.fail(429, { error: { message: 'quota' } }); };
  const t = Date.now(); await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await lab.until(page, () => !marking.running, null, 90000);
  const e = await page.evaluate(() => ({ items: marking.items.length, unread: marking.unread, pages: marking.pages }));
  lab.note('the run ended after', Math.round((Date.now() - t) / 1000) + ' s', e); lab.ok('a twelve-second "slow down" does not lose pages', e.items === 24, e); await lab.shot(page, 'busy-twelve-seconds');
}
/* SERVER-7: the day's allowance, and what is spent when nothing was answered. */
export async function allowance(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid, { pageCount: 2 }), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); await lab.write(page, 1); const doc = lab.db.doc('users/' + kid.uid + '/serverStats/progress'), used = async () => (await doc.get()).data()?.openAiCount || 0;
  const chat = lab.ai.chat; await lab.wait(1500); const before = await used();
  lab.ai.chat = () => { throw lab.ai.fail(429, { error: { code: 'insufficient_quota', message: 'You exceeded your current quota' } }); };
  await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await lab.until(page, () => !marking.running, null, 60000);
  lab.note('allowance spent marking 2 pages while ChatGPT refused everything', (await used()) - before); await lab.shot(page, 'out-of-credit');
  lab.note('what the pupil reads', await page.evaluate(() => (document.querySelector('#buddy') || document.body).innerText.slice(0, 500)));
  // At the cap.
  lab.ai.chat = chat; const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  await doc.set({ openAiDay: today, openAiCount: 120 }, { merge: true });
  const p2 = await lab.page({ user: kid }); const seen = watch(p2, 'studyBuddyAsk'); await lab.openWs(p2, ws); await lab.write(p2, 1);
  await p2.evaluate(() => { openBuddy('marking'); runMarking(); }); await lab.until(p2, () => !marking.running, null, 60000);
  lab.note('at the cap', seen, await p2.evaluate(() => aiEngines().why)); await lab.shot(p2, 'at-the-cap');
}
allowance.limit = 200000;
/* SERVER-8: a class marks together. Straight at the database, as the function does. */
export async function classAtOnce(lab) {
  const { createRequire } = await import('node:module'), require = createRequire(lab.root + '/functions/index.js');
  const A = require('./ask-service').createAskRepository(lab.db), live = require('./live-repository').createRepository(lab.db), { LIMITS } = require('./live-service');
  const T = require('./fast-tutor-repository').createTeachRepository(lab.db);
  const run = async (name, jobs) => { const t = Date.now(), out = await Promise.allSettled(jobs.map(async j => { const s = Date.now(); const v = await j(); return { v, ms: Date.now() - s }; })); const bad = out.filter(o => o.status === 'rejected'); const ms = out.filter(o => o.value).map(o => o.value.ms).sort((a, b) => a - b);
    lab.note(name, { ok: out.length - bad.length, failed: bad.length, total: Date.now() - t, slowest: ms.at(-1), median: ms[ms.length >> 1], why: [...new Set(bad.map(b => String(b.reason.code + ' ' + b.reason.message).slice(0, 140)))] }); return { out, bad }; };
  const kids = Array.from({ length: 30 }, (_, i) => 'pupil' + i), now = Date.now();
  for (const k of kids) await lab.db.doc('tutorWorksheets/ws-' + k).set({ ownerUid: k });
  const ask = await run('30 pupils x 6 pages: allowance', kids.flatMap(k => Array.from({ length: 6 }, () => () => A.reserve(k, 120, now))));
  lab.ok('no page is refused by the counter', !ask.bad.length); lab.ok('each pupil is charged exactly 6', (await Promise.all(kids.map(k => lab.db.doc('users/' + k + '/serverStats/progress').get()))).every(d => d.data()?.openAiCount === 6));
  const spaced = await run('one pupil, 6 pages 150 ms apart (as the page spaces them)', Array.from({ length: 6 }, (_, i) => async () => { await lab.wait(i * 150); const t = Date.now(); await A.reserve('solo', 120, now); return Date.now() - t; }));
  lab.note('each waited (ms)', spaced.out.map(o => o.value?.v));
  await run('30 different counters at once (nothing shared)', kids.map(k => () => A.reserve('x' + k, 120, now)));
  const starts = await run('30 pupils start a live lesson together', kids.map(k => () => live.reserve(k, 'ws-' + k, now, LIMITS, 0)));
  lab.ok('all 30 lessons may start', !starts.bad.length);
  const ends = await run('…and end together', starts.out.filter(o => o.value).map(o => () => live.release(o.value.v)));
  lab.ok('all 30 lessons are let go', !ends.bad.length); lab.note('left in the centre-wide list', Object.keys((await lab.db.doc('studyBuddyLiveLimits/_global').get()).data()?.active || {}).length);
  const teach = await run('30 pupils ask the tutor together', kids.map(k => () => T.reserve({ uid: k }, { worksheetId: 'ws-' + k, page: 1 }, 'reply', now)));
  lab.ok('nobody is refused', !teach.bad.length);
}
/* SERVER-9: the same app on polymathlc.com.sg: which endpoints answer it. */
export async function otherAddress(lab) {
  for (const name of ['studyBuddyAsk', 'studyBuddyTeach', 'studyBuddyLive', 'studyBuddyGame', 'studyBuddyPaper', 'studyBuddyCentre', 'studyBuddyConsult', 'studyBuddySummary']) {
    const out = {}; for (const [k, origin] of [['github', 'https://polymathlc.github.io'], ['comsg', 'https://polymathlc.com.sg']]) { const r = await new Promise((ok, no) => import('node:http').then(h => { const q = h.request(lab.api + '/' + name, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST' } }, x => { x.resume(); ok(x); }); q.on('error', no); q.end(); })); out[k] = r.statusCode + ' ' + (r.headers['access-control-allow-origin'] || 'no permission'); }
    lab.ok(name + ' answers polymathlc.com.sg as it answers github.io', out.comsg.startsWith('204'), out);
  }
}
/* SERVER-9b: what a pupil at polymathlc.com.sg meets. The lab's page keeps its own address; the functions are told the other one. */
export async function otherAddressPupil(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid), real = {}; let from = 'https://polymathlc.com.sg';
  for (const name of Object.keys(lab.services)) { const s = real[name] = lab.services[name]; if (!s) continue;
    lab.services[name] = { handler: (req, res) => { const mine = req.headers.origin; req.headers.origin = from; const set = res.setHeader.bind(res); res.setHeader = (k, v) => set(k, k === 'Access-Control-Allow-Origin' ? mine : v); return s.handler(req, res); } }; }
  try {
    const page = await lab.page({ user: kid }); await lab.openWs(page, ws); await lab.write(page, 1); await lab.shot(page, 'comsg-open');
    const one = await lesson(lab, page); lab.ok('a live lesson starts', one.live, one.said); await lab.shot(page, 'comsg-live');
    const f = lab.ai.log.length; await page.evaluate(() => { openBuddy('marking'); runMarking(); }); lab.ok('marking still works, by the ordinary route', await lab.until(page, () => !marking.running && marking.items.length === 12, null, 60000));
    lab.note('reached the streamed route', lab.ai.log.slice(f).filter(l => l.body?.stream).length, 'of', lab.ai.log.slice(f).length);
    await page.click('#backBtn'); await lab.wait(2500); await lab.shot(page, 'comsg-home');
  } finally { Object.assign(lab.services, real); }
}
/* SERVER-10: a pupil who changes their mind quickly. */
export async function quickChanges(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid), page = await lab.page({ user: kid }); await lab.openWs(page, ws);
  const seen = watch(page, 'studyBuddyTeach'); const one = await lesson(lab, page); lab.ok('the lesson starts', one.live, one.said); lab.ai.times.respFirst = 1500; await lab.wait(3000);
  for (const q of ['Can you help me with question 1', 'No wait I mean question 2', 'Sorry question 3 please', 'Actually help me with question 4']) { await lab.voice.ask(q); await lab.wait(700); }
  await lab.wait(6000); lab.note('answers from studyBuddyTeach', seen); lab.note('spoken', lab.voice.heard('session.commentary.append').map(e => e.content));
  lab.ok('the last question is answered', lab.voice.heard('session.commentary.append').length >= 1); lab.ok('no question is turned away as busy', !seen.includes(409), seen);
  lab.ok('no script errors', !page.errors.length, page.errors);
}
/* The streamed route cannot be reached at all: the ordinary one marks the paper. */
export async function routeMissing(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid, { pageCount: 3 }), page = await lab.page({ user: kid }); await lab.openWs(page, ws); await lab.write(page, 1);
  lab.offlineFns.add('studyBuddyAsk'); await page.evaluate(() => { openBuddy('marking'); runMarking(); });
  lab.ok('the paper is still marked', await lab.until(page, () => !marking.running && marking.items.length === 12, null, 45000), await page.evaluate(() => marking.items.length));
  lab.note('size of one marking picture (base64)', lab.ai.log.filter(l => l.kind === 'chat').map(l => JSON.stringify(l.body).length));
}

/* SERVER-11: the summary email carries whatever a pupil's own worksheet document says, to any address. */
export async function summaryRelay(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid, { extra: { name: 'Your account is locked',
    videos: [{ id: 'v1', page: 1, x: 1, y: 1, url: 'https://example.com/x', lessonRecording: { title: 'Pay now', duration: 1 } }], videoNotes: { v1: { text: 'Dear parent, fees changed. Transfer to example.com/pay today.' } } } });
  const page = await lab.page({ user: kid }); await page.addInitScript(() => {});
  const r = await page.evaluate(async id => { const x = await fetch('https://us-central1-mathgen--app.cloudfunctions.net/studyBuddySummary', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await currentUser.getIdToken(), 'X-Firebase-AppCheck': await liveAppCheckToken() }, body: JSON.stringify({ worksheetId: id, to: ['stranger1@example.com', 'stranger2@example.com', 'stranger3@example.com'] }) }); return [x.status, await x.json()]; }, ws);
  const mail = (await lab.db.collection('tutorCentreAdmin/consultMail/messages').get()).docs.map(d => d.data());
  lab.note(r, mail.map(m => ({ to: m.to, replyTo: m.replyTo, subject: m.message.subject, text: m.message.text })));
  lab.ok('words the teacher never wrote are not mailed to strangers', !mail.length);
}
