import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, settled, noErrors, openCalls, held } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
/* Two tabs of one browser. */
export async function twoTabs(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid); const { page: A } = await begin(lab, { user: kid, id });
  const B = await lab.page({ user: null, signIn: false, context: A.context() }); await lab.until(B, () => currentUser && worksheets.length, null, 15000); await lab.openWs(B, id); await B.evaluate(() => { openBuddy('live'); window.__mics = window.__mics || []; }); lab.ok('the second tab starts', await go(lab, B), await status(B)); await idle(lab, A); await lab.wait(1500);
  lab.note('first tab says', await status(A)); lab.ok('the first tab says where the lesson went', /another device or tab/.test(await status(A)), await status(A)); lab.ok('one paid call', openCalls(lab) === 1); lab.ok('the second goes on', await B.evaluate(() => liveTutor.phase === 'live')); noErrors(lab, A); noErrors(lab, B);
}
export async function theStart(lab) {
  const { page } = await begin(lab, { start: false });
  for (const code of [429, 500, 401]) { lab.voice.refuse = code; await go(lab, page); lab.note('voice service says', code, await status(page), await held(lab)); } lab.voice.refuse = null;
  await page.context().setOffline(true); await go(lab, page); lab.note('offline', await status(page)); await page.context().setOffline(false);
  lab.fn.studyBuddyLive = async () => ({ status: 502, json: {} }); await go(lab, page); lab.note('a proxy page', await status(page)); delete lab.fn.studyBuddyLive;
  lab.ok('and then it works', await go(lab, page), await status(page)); await page.click('#liveMuteBtn'); await page.click('#liveEndBtn'); await idle(lab, page); await settled(lab, 'muted, then ended', page); await go(lab, page); lab.ok('the next lesson is not muted', await page.evaluate(() => !liveTutor.muted && liveTutor.stream.getAudioTracks()[0].enabled && /^Mute/.test(document.getElementById('liveMuteBtn').textContent)));
  // no wifi in the middle: what is said, and when
  reply(lab, LINE); await ask(lab, page, ' first'); await page.context().setOffline(true); let t = Date.now(); await lab.voice.ask(' is question 1 right'); const s = await saidBy(lab, t, 1, 20000); lab.note('no wifi: after', Date.now() - t, 'ms', s, await status(page)); await page.context().setOffline(false); lab.note('back', await ask(lab, page, ' is question 1 right now'));
  // the tutor's own service is down: the older road answers
  lab.offlineFns.add('studyBuddyTeach'); await fresh(lab); t = Date.now(); lab.note('teach down', await ask(lab, page, ' and question 2'), Date.now() - t); lab.offlineFns.clear();
  const chat = lab.ai.chat, resp = lab.ai.responses; lab.ai.chat = () => { throw lab.ai.fail(429, { error: { code: 'insufficient_quota' } }); }; lab.ai.responses = () => { throw lab.ai.fail(429, {}); }; lab.ai.gemini = () => { throw lab.ai.fail(429, {}); }; await fresh(lab); t = Date.now(); await lab.voice.ask(' and question 3'); lab.note('every AI down', await saidBy(lab, t, 1, 20000), Date.now() - t, await status(page)); lab.ai.chat = chat; lab.ai.responses = resp; noErrors(lab, page);
}
theStart.limit = 200000;
export async function interruptions(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release }); reply(lab, LINE); lab.ai.times.respFirst = 500; lab.ai.times.respToken = 120;
    let t = Date.now(); await fresh(lab); await lab.voice.ask(' Is question 1 right'); await saidBy(lab, t); const mark = Date.now(); reply(lab, 'Question two is about ninety six beads. What do you do first?'); await lab.voice.ask(' No wait what about question 2'); await quiet(lab, page); const s = said(lab, mark); lab.ok(release + ': interrupted after the first sentence, only the new answer is said', !/What would you write/.test(words(s)) && /ninety six/.test(words(s)), s); lab.ai.times.respToken = 4;
    // the voice hands over before the words have come
    await fresh(lab); reply(lab, LINE); t = Date.now(); await lab.voice.send({ type: 'session.delegation.created', delegation: { id: 'early' + t, target: 'client' } }); await lab.wait(150); await lab.voice.ask(' why do we divide in question 3', { delegate: false }); const e = await saidBy(lab, t, 1, 12000); lab.note(release + ' words after the hand-over: answered after', Date.now() - t, e); await quiet(lab, page); lab.note('said in all', said(lab, t)); lab.note('asked as', JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body.input).match(/studentRequest\\":\\"([^\\]*)/)?.[1]);
    // the maths box while the lesson goes on
    await page.evaluate(() => { mthPad.lastLiveAt = 0; }); await fresh(lab); await ask(lab, page, ' help me with question 1'); const open = await page.evaluate(() => mthPad.open); if (open) { await page.fill('#mthPad .mthLine', '72 ÷ 3 = 24'); t = Date.now(); await page.locator('#mthPad .btnPrimary').first().click(); await lab.wait(2500); lab.note(release + ' pad', await lab.text(page, '#mthPad'), 'told the voice', lab.voice.heard('session.thinking.append', t).map(x => x.content.slice(0, 140)), await status(page)); await lab.shot(page, 'pad-' + release); }
    noErrors(lab, page); await page.context().close();
  }
}
/* A stranger's old call that will not close: who waits for it? */
export async function whoWaitsForTheTidying(lab) {
  const require = lab.require, L = require('./live-service'), R = require('./live-repository'), sdp = 'v=0\r\nm=audio 9 X\r\n'; let hang = 0;
  const make = () => L.createLiveService({ auth: { verifyIdToken: async t => ({ uid: t, email: t + '@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' } }) }, appCheck: { verifyToken: async () => ({ appId: L.APP_ID }) }, repository: R.createRepository(lab.db), report: () => {}, provider: { create: async () => ({ sessionId: 's' + Date.now(), sdp: 'v=0\r\n' }), close: async () => { await lab.wait(hang); } } });
  const call = async (svc, uid, body) => { const h = { authorization: 'Bearer ' + uid, 'x-firebase-appcheck': 'app', origin: 'https://polymathlc.github.io', 'content-type': 'application/json' }; let out; const res = { set() { return res; }, on() {}, status(c) { res.c = c; return res; }, json(j) { out = { status: res.c, j }; return res; }, send() { return res; } }; const t = Date.now(); await svc.handler({ method: 'POST', get: k => h[k], body }, res); return { ...out, ms: Date.now() - t }; };
  for (const k of ['a', 'b']) await lab.db.collection('tutorWorksheets').doc('w' + k).set({ ownerUid: k, level: 'P5' });
  await call(make(), 'a', { action: 'start', worksheetId: 'wa', sdp }); const plain = await call(make(), 'a', { action: 'start', worksheetId: 'wa', sdp }); await lab.db.collection('studyBuddyLiveSessions').doc('old').set({ id: 'old', uid: 'x', ownerKey: 'x', sessionId: 'dead', cleanupAt: 1, expiresAt: Date.now(), slot: false }); hang = 9000; const held = await call(make(), 'b', { action: 'start', worksheetId: 'wb', sdp }); lab.note('an ordinary start', plain.ms, 'ms; one beside a stranger’s old call that hangs', held.ms, 'ms');
}
