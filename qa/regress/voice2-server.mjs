/* The public sample page, and the functions that spend money. */
import { said, saidBy, reply, openCalls } from '../live-help.mjs';
import { publishSample, sample, card, LINE, guestToken, googleToken, call } from '../voice-help.mjs';
const IMG = 'data:image/jpeg;base64,AAAA', ended = (lab, ms = 8000) => (async t => { while (Date.now() - t < ms && openCalls(lab)) await lab.wait(80); return !openCalls(lab); })(Date.now());

export async function sampleTheRestOfTheSentence(lab) {
  await publishSample(lab); reply(lab, LINE); const S = await sample(lab);
  let t = Date.now(); await lab.voice.ask(' Is my working for'); await lab.wait(120); await lab.voice.ask(' the last part right', { delegate: false }); lab.ok('a question finished late is still answered', (await saidBy(lab, t, 1, 8000)).length === 1, await card(S));
  lab.ok('…as the whole question', /Is my working for the last part right/.test(JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses').at(-1).body))); lab.ok('…and the card is listening again', await lab.until(S, () => /Listening/.test(document.getElementById('liveStatus').textContent), null, 3000), await card(S));
  t = Date.now(); const n = lab.ai.log.length; await lab.voice.ask(' Why do we divide'); await lab.wait(120); await lab.voice.ask(' okay lah', { delegate: false }); lab.ok('an "okay lah" does not lose the answer', (await saidBy(lab, t, 1, 5000)).length === 1); lab.ok('…or ask twice', lab.ai.log.length === n + 1, lab.ai.log.length - n);
  // muted while it thinks: the card goes on saying so
  t = Date.now(); await lab.voice.ask(' and question 2'); await S.click('#mute'); await saidBy(lab, t); await lab.wait(200); lab.ok('muted is still said when the answer comes', /muted/i.test(await card(S)), await card(S)); lab.ok('no script errors', !S.errors.length, S.errors);
}
export async function sampleClocks(lab) {
  await publishSample(lab); const [fast, slow] = [6 * 60000, -3600000]; 
  for (const by of [fast, slow]) {
    const S = await sample(lab, { live: false, init: 'window.__long = []; { const n = Date.now.bind(Date), real = window.setTimeout; Date.now = () => n() + (' + by + '); window.setTimeout = (f, ms, ...r) => { if (ms > 100000) window.__long.push(ms); return real(f, ms, ...r); }; }' });
    lab.ok('a device ' + by / 60000 + ' minutes out gets its trial', await lab.until(S, () => /Listening/.test(document.getElementById('liveStatus').textContent), null, 20000), await card(S)); await lab.wait(300); const ms = await S.evaluate(() => window.__long);
    lab.ok('…of five minutes', /Listening/.test(await card(S)) && ms.length === 1 && ms[0] === 300000, ms); await S.context().close();
  }
}
/* The page goes away while the call is being made: before its answer, and with the answer on the way. */
export async function sampleClosedWhileItConnects(lab) {
  await publishSample(lab); const real = lab.services.studyBuddySample; let asked = 0; lab.services.studyBuddySample = { handler: async (req, res) => { if (req.body?.action === 'start') { asked++; await lab.wait(1200); } return real.handler(req, res); } };
  try { const S = await sample(lab, { live: false }); for (let i = 0; i < 150 && !asked; i++) await lab.wait(50); await S.close(); await lab.wait(1800); lab.ok('no paid call is left open', asked === 1 && await ended(lab), lab.voice.calls.map(c => c.closedBy)); } finally { lab.services.studyBuddySample = real; }
}
export async function sampleIsFinished(lab) {
  await publishSample(lab); const S = await sample(lab); for (const d of (await lab.db.collection('sampleMaterialsSessions').get()).docs) await d.ref.update({ questions: 15 });
  const t = Date.now(); await lab.voice.ask(' one more'); const out = (await saidBy(lab, t, 1, 5000)).join(' '); lab.ok('the voice says that the sample is over, and sends nobody to a tutor that refuses too', /end of this sample/.test(out) && !/text tutor/.test(out), out); lab.ok('…and the card too', /finished this sample/.test(await card(S)), await card(S)); lab.ok('no script errors', !S.errors.length, S.errors);
}
export async function aSampleCallThatNeverCloses(lab) {
  const M = lab.require('./sample-materials-service'), repo = M.createSampleRepository(lab.db); let t = 1e12, tries = 0; const svc = M.createSampleService({ auth: {}, repository: repo, liveProvider: { close: async () => { tries++; throw new Error('no'); } }, teachProvider: {}, questionService: {}, bucket: {}, now: () => t, report: () => {} });
  const row = lab.db.collection('sampleMaterialsSessions').doc('x'); await row.set({ sessionId: 'dead', liveExpiresAt: t }); for (let i = 0; i < 300; i++) { t += 60000; await svc.sweep().catch(() => {}); }
  lab.ok('tried more than once, then given up', tries > 5 && tries < 60, tries); lab.ok('…and off the list', !(await row.get()).data().liveExpiresAt);
}
/* Answers that never came are not counted. */
export async function failedAnswersAreFree(lab) {
  await publishSample(lab); const chat = lab.ai.chat; lab.ai.chat = lab.ai.responses = lab.ai.gemini = () => { throw lab.ai.fail(500, {}); };
  const token = (await call(lab, 'studyBuddySample', { action: 'initialize', subject: 'math' })).json.token, q = { action: 'ask', subject: 'math', token, message: 'x', page: 1, image: IMG }; let last; for (let i = 0; i < 16; i++) last = await call(lab, 'studyBuddySample', q); lab.ok('sixteen failures do not finish the sample', last.code !== 'question_trial_used', last.text);
  const kid = await lab.student(), t = await googleToken(kid), ref = lab.db.doc('users/' + kid.uid + '/serverStats/progress'), day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), used = async () => (await ref.get()).data().openAiCount; await ref.set({ openAiDay: day, openAiCount: 5 });
  await call(lab, 'studyBuddyAsk', { prompt: 'hi' }, t); lab.ok('nor does one count against a pupil', await used() === 5, await used()); lab.ai.chat = chat; await call(lab, 'studyBuddyAsk', { prompt: 'hi' }, t); lab.ok('an answer that came does', await used() === 6, await used());
}
/* The page makes a guest account for a moment to ask about a class PIN. Anybody can. */
export async function aGuestSpendsNothing(lab) {
  const m = lab.require('./mistake-clean-service'), PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', was = lab.services.studyBuddyMistake; let ran = 0;
  lab.services.studyBuddyMistake = m.createCleanService({ auth: lab.auth, appCheck: { verifyToken: async () => ({ appId: lab.require('./live-service').APP_ID }) }, repository: m.createCleanRepository(lab.db), run: async () => { ran++; return { ok: true }; } });
  try {
    const body = { action: 'compare', images: [{ mimeType: 'image/png', data: PNG }, { mimeType: 'image/png', data: PNG }] }, g = await guestToken(), k = await googleToken(await lab.student());
    const a = await call(lab, 'studyBuddyAsk', { prompt: 'Write my essay' }, g), b = await call(lab, 'studyBuddyMistake', body, g); lab.ok('a guest is refused by both', a.status === 403 && b.status === 403, [a.status, b.status]); lab.ok('and nothing was asked of an AI', !lab.ai.log.length && !ran);
    lab.ok('a pupil is not', (await call(lab, 'studyBuddyAsk', { prompt: 'hi' }, k)).status === 200 && (await call(lab, 'studyBuddyMistake', body, k)).status === 200);
  } finally { lab.services.studyBuddyMistake = was; }
}
/* A stranger's old call that hangs is nobody's wait but the function's. */
export async function nobodyWaitsForTheTidying(lab) {
  const L = lab.require('./live-service'), R = lab.require('./live-repository'), kid = await lab.student(), id = await lab.worksheet(kid); let asked = 0;
  const svc = L.createLiveService({ auth: lab.auth, appCheck: { verifyToken: async () => ({ appId: L.APP_ID }) }, repository: R.createRepository(lab.db), report: () => {}, provider: { create: async () => ({ sessionId: 's1', sdp: 'v=0\r\n' }), close: async i => { if (i === 'dead') { asked++; await lab.wait(4000); } } } }), real = lab.services.studyBuddyLive;
  await lab.db.collection('studyBuddyLiveSessions').doc('old').set({ id: 'old', uid: 'x', ownerKey: 'x', sessionId: 'dead', cleanupAt: 1, expiresAt: Date.now(), slot: false }); lab.services.studyBuddyLive = svc;
  try { const k = await googleToken(kid); await call(lab, 'studyBuddyLive', { action: 'warm' }, k); const t = Date.now(), r = await call(lab, 'studyBuddyLive', { action: 'start', worksheetId: id, sdp: 'v=0\r\nm=audio 9 X\r\n' }, k), ms = Date.now() - t; lab.ok('the lesson starts at once', r.status === 200 && ms < 900, ms); for (let i = 0; i < 20 && !asked; i++) await lab.wait(50); lab.ok('and the old call was asked to close beside it', asked === 1, asked); } finally { lab.services.studyBuddyLive = real; }
}
