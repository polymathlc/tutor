/* VOICE, round 2: every scenario here fails on v1.108.0 (51b983b) and should pass after its fix. */
import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, noErrors, openCalls } from '../live-help.mjs';
import { setup, tab, tapPaper, clean } from '../help-lab.mjs';
import { publishSample, sample, sampleState as st, LINE } from '../voice-help.mjs';
const now = lab => Date.now() - lab.voice.calls.at(-1).at;

/* VOICE-1 */
export async function theMicrophoneIsUnpluggedWhileSpeaking(lab) {
  for (const where of ['Ask', 'the page']) {
    const { page } = await setup(lab); await tab(page, 'chat'); if (where === 'Ask') await page.click('#chatMicBtn'); else { await page.click('#speakToolBtn'); await tapPaper(lab, page, 1, 200, 200); }
    await lab.until(page, () => voice.on); await lab.wait(1200); await page.evaluate(() => voice.stream.getTracks().forEach(t => t.stop())); await lab.wait(2500);
    const bar = await page.evaluate(() => document.getElementById('voiceBar').innerText); lab.ok(where + ': the bar no longer says it is listening', !/Listening/.test(bar), bar);
    await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn'); lab.ok(where + ': a live lesson can still be started', await lab.until(page, () => liveTutor.phase === 'live', null, 6000), await status(page)); clean(lab, page); await page.context().close();
  }
}
/* VOICE-2 */
export async function sampleTheRestOfTheSentence(lab) {
  await publishSample(lab); reply(lab, LINE); const S = await sample(lab);
  let t = Date.now(); await lab.voice.ask(' Is my working for'); await lab.wait(120); await lab.voice.ask(' the last part right', { delegate: false }); await lab.wait(8000);
  lab.ok('sample: a question finished late is still answered', said(lab, t).length > 0, await st(S)); lab.ok('sample: …and the card does not say Thinking for ever', !/Thinking/.test((await st(S)).status), await st(S));
  t = Date.now(); await lab.voice.ask(' Why do we divide'); await lab.wait(120); await lab.voice.ask(' okay', { delegate: false }); await lab.wait(5500); lab.ok('sample: an "okay" while it thinks does not lose the answer', said(lab, t).length > 0, await st(S));
}
/* VOICE-3 */
export async function sampleClockThatIsWrong(lab) {
  await publishSample(lab); const fast = await sample(lab, { live: false, init: () => { const n = Date.now.bind(Date); Date.now = () => n() + 6 * 60000; } }); await lab.until(fast, () => /Listening|ended/.test(document.getElementById('liveStatus').textContent), null, 20000); await lab.wait(1500);
  lab.ok('sample: a device six minutes fast still gets its trial', /Listening/.test((await st(fast)).status), await st(fast));
  const slow = await sample(lab, { init: () => { const n = Date.now.bind(Date), real = window.setTimeout; Date.now = () => n() - 3600000; window.__long = []; window.setTimeout = (f, ms, ...r) => { if (ms > 100000) window.__long.push(ms); return real(f, ms, ...r); }; } });
  const ms = await slow.evaluate(() => window.__long); lab.ok('sample: a device an hour slow still ends it at five minutes', ms.length && ms.every(x => x <= 305000), ms.map(x => Math.round(x / 60000) + ' min'));
}
/* VOICE-4 */
export async function sampleClosedWhileItConnects(lab) {
  await publishSample(lab); const real = lab.services.studyBuddySample, sent = []; lab.services.studyBuddySample = { handler: async (req, res) => { if (req.body?.action) sent.push(req.body.action); if (req.body?.action === 'start') await lab.wait(1500); return real.handler(req, res); } };
  try { const S = await sample(lab, { live: false }); for (let i = 0; i < 100 && !sent.includes('start'); i++) await lab.wait(50); await S.close(); await lab.wait(5000); lab.ok('sample closed while connecting: no paid call is left open', openCalls(lab) === 0, { made: lab.voice.calls.length, closed: lab.voice.calls.map(c => c.closedBy) }); } finally { lab.services.studyBuddySample = real; }
}
/* VOICE-5 */
const NOTE = () => { const g = document.querySelector('g[data-work]'); if (!g) return null; const r = g.getBoundingClientRect(), v = document.getElementById('viewerArea'), a = v.getBoundingClientRect(); let k = 0; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const x = r.left + r.width * i / 10, y = r.top + r.height * j / 10; if (x < a.left || x > a.right || y < a.top || y > a.bottom) continue; const h = document.elementFromPoint(x, y); if (h && v.contains(h)) k++; } return Math.round(100 * k / 81); };
export async function theWorkingCanBeSeen(lab) {
  for (const [name, size] of [['iPad upright', 'ipad'], ['iPad sideways', 'ipadWide'], ['phone', 'phone']]) {
    const { page } = await begin(lab, { size }); reply(lab, '[[focus p1 | 1 | 3 equal groups contain 72 beads]] [[work p1 200,500 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] ' + LINE); await ask(lab, page, ' Is my working for question 1 right'); await lab.wait(400);
    const next = page.locator('#workStep .btn'); if (await next.isVisible()) await next.click(); await lab.wait(500); const seen = await page.evaluate(NOTE); await lab.shot(page, 'working-' + size); lab.ok(name + ': after "Next step" the new line can be seen', seen >= 60, seen + '% of the note is on show'); await page.context().close();
  }
}
/* VOICE-6 */
export async function whichNumberIsDown(lab) {
  const { page } = await begin(lab), says = /\[\[work[\s\S]{0,900}?(top,? ?left number|\[top, ?left\]|top,left|\[y, ?x\]|down[^.]{0,30}across|first number[^.]{0,40}(down|top))/i, bare = t => says.test(t.replace(/TOP-LEFT/g, ''));
  lab.ok('the quick road says which of the two numbers is down', bare(await page.evaluate(() => fastTutorGrounding()))); lab.offlineFns.add('studyBuddyTeach'); await ask(lab, page, ' Is question 1 right'); const sys = String(lab.ai.log.filter(x => x.kind === 'chat').map(x => x.body.messages[0].content).find(t => /\[\[work/.test(t)) || ''); lab.ok('…and so does the older road', bare(sys), sys.length);
}
/* VOICE-7 */
export async function theDevice(lab) {
  const { page } = await begin(lab); reply(lab, LINE); await ask(lab, page, ' help me');
  await page.evaluate(() => { const t = liveTutor.stream.getAudioTracks()[0]; window.__muted = true; Object.defineProperty(t, 'muted', { configurable: true, get: () => window.__muted }); t.dispatchEvent(new Event('mute')); }); await lab.wait(1300); lab.ok('classic: a microphone taken by a call or another app is said', !/Listening/.test(await status(page)), await status(page)); await page.evaluate(() => { window.__muted = false; liveTutor.stream.getAudioTracks()[0].dispatchEvent(new Event('unmute')); });
  await page.evaluate(() => liveTutor.audio.pause()); await lab.wait(1300); const p = await page.evaluate(() => ({ paused: liveTutor.audio.paused, button: !document.getElementById('livePlaybackBtn').hidden })); lab.ok('classic: sound the device paused comes back, or can be put back', !p.paused || p.button, { ...p, status: await status(page) }); noErrors(lab, page);
}
/* VOICE-8 */
export async function theScreenStaysOn(lab) {
  const { page } = await begin(lab, { start: false, extra: { init: () => { window.__wake = 0; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake++; return { released: false, release: async () => {}, addEventListener() {} }; } } }); } } });
  await page.click('#liveStartBtn'); await lab.until(page, () => liveTutor.phase === 'live', null, 20000); await lab.wait(1200); lab.ok('the screen is asked to stay on during a lesson', await page.evaluate(() => window.__wake > 0));
}
/* VOICE-9 */
export async function aReplyThatBreaksOff(lab) {
  const { page } = await begin(lab); reply(lab, LINE); const F = lab.services.studyBuddyTeach; lab.services.studyBuddyTeach = { handler: async (req, res) => { if (req.body?.action !== 'reply' || req.method === 'OPTIONS') return F.handler(req, res); const w = res.write.bind(res); let sent = ''; res.write = x => { sent += x; if (/first/.test(sent)) { res.destroy(); return false; } return w(x); }; return F.handler(req, res); } };
  try { lab.ai.times.respToken = 60; const t = Date.now(); await lab.voice.ask(' Is question 2 right'); await saidBy(lab, t); await quiet(lab, page); lab.ok('what had arrived is said, or the child is told', said(lab, t).length > 1, said(lab, t)); } finally { lab.services.studyBuddyTeach = F; }
}
/* VOICE-10 */
export async function smallWordsOfSingapore(lab) {
  const { page } = await begin(lab); reply(lab, LINE); lab.ai.times.respFirst = 900; const slow = [];
  for (const w of [' okay lah', ' orh', ' can can', ' 好', ' yes please']) { await fresh(lab); const t = Date.now(); await lab.voice.ask(' Is question 1 right'); await lab.wait(250); await lab.voice.ask(w, { delegate: false }); await saidBy(lab, t, 1, 9000); const ms = Date.now() - t; if (ms > 3000) slow.push(w + ' ' + ms + ' ms'); await quiet(lab, page); } lab.ok('a listener’s noise does not hold the answer back', !slow.length, slow);
}
/* VOICE-11 */
export async function twoTabs(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid); const { page: A } = await begin(lab, { user: kid, id }), B = await lab.page({ user: null, signIn: false, context: A.context() }); await lab.until(B, () => currentUser && worksheets.length, null, 15000); await lab.openWs(B, id); await B.evaluate(() => openBuddy('live')); await go(lab, B); await idle(lab, A); await lab.wait(1500);
  lab.ok('the first tab says where the lesson went', /another device or tab/.test(await status(A)), await status(A)); lab.ok('one paid call', openCalls(lab) === 1);
}
/* VOICE-12 */
export async function sampleMuted(lab) {
  await publishSample(lab); reply(lab, LINE); const S = await sample(lab); await lab.voice.ask(' and question 2'); await S.click('#mute'); await lab.wait(2500); lab.ok('sample: muted is still said when the answer comes', !/^Listening/.test((await st(S)).status), await st(S));
}
export async function aSampleCallThatNeverCloses(lab) {
  const S = lab.require('./sample-materials-service'), repo = S.createSampleRepository(lab.db); let t = 1e12, tries = 0; const svc = S.createSampleService({ auth: {}, repository: repo, liveProvider: { close: async () => { tries++; throw new Error('no'); } }, teachProvider: {}, questionService: {}, bucket: {}, now: () => t, report: () => {} });
  await lab.db.collection('sampleMaterialsSessions').doc('x').set({ sessionId: 'dead', liveExpiresAt: t }); for (let i = 0; i < 60; i++) { t += 3600000; await svc.sweep().catch(() => {}); } lab.ok('sample: a five-minute call is given up within sixty hours', tries < 60, tries + ' tries in 60 looks');
}
