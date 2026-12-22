/* What was tried and works. */
import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, noErrors } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
/* Hints prepared ahead cost money: once a page, whatever the child writes. */
export async function preparedOncePerPage(lab) {
  const { page } = await begin(lab, { start: false }); for (let i = 0; i < 6; i++) { await lab.write(page, 1, [[80, 180 + i * 30], [160, 190 + i * 30]]); await page.evaluate(() => performSave(true)); await lab.wait(1500); } await lab.wait(4000);
  const n = lab.ai.log.filter(x => x.body.text?.format?.name === 'teaching_pack').length; lab.ok('three pages, at most three paid preparations', n <= 3 && n > 0, n);
}
export async function theOtherButtons(lab) {
  const { page } = await begin(lab, { release: 'published', size: 'ipadWide' }); lab.ai.times.respFirst = 60000; await lab.voice.ask(' why is it division'); await lab.until(page, () => !document.getElementById('liveTextBtn').hidden, null, 9000); lab.note(await status(page)); await lab.shot(page, 'slow-published'); await page.click('#liveTextBtn'); lab.ok('"switch to text" carries the question', /why is it division/.test(await page.inputValue('#chatInput'))); await idle(lab, page); lab.ai.times.respFirst = 300;
  const { page: c } = await begin(lab); reply(lab, LINE); await lab.voice.say(LINE); await lab.wait(200); lab.ok('subtitles show', !!await lab.text(c, '#liveSubs')); await c.click('#liveSubsBtn'); lab.ok('subtitles off', !await lab.text(c, '#liveSubs')); await c.click('#liveSubsBtn'); lab.ok('…and on again', !!await lab.text(c, '#liveSubs')); await lab.wait(7600); lab.ok('they go by themselves', !await lab.text(c, '#liveSubs')); noErrors(lab, page); noErrors(lab, c);
}
/* Thirty pupils ask in the same second. */
export async function thirtyAskTogether(lab) {
  const require = lab.require, F = require('./fast-tutor-service'), R = require('./fast-tutor-repository'), L = require('./live-service'), kids = Array.from({ length: 30 }, (_, i) => 'kid' + i); let at = 0, most = 0;
  await Promise.all(kids.map(k => lab.db.collection('tutorWorksheets').doc('w' + k).set({ ownerUid: k, level: 'P5', subject: 'math', pageCount: 2 })));
  const svc = F.createTeachService({ auth: { verifyIdToken: async t => ({ uid: t, email: t + '@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' } }) }, appCheck: { verifyToken: async () => ({ appId: L.APP_ID }) }, repository: R.createTeachRepository(lab.db), report: c => lab.note('reported ' + c), provider: { fresh: async (c, b, on) => { most = Math.max(most, ++at); await lab.wait(300); on('For ' + c.uid); at--; return 'For ' + c.uid; } } });
  const call = async uid => { const h = { authorization: 'Bearer ' + uid, 'x-firebase-appcheck': 'app', origin: 'https://polymathlc.github.io', 'content-type': 'application/json' }; let c = 0, out = ''; const res = { set() { return res; }, on() {}, status(x) { c = x; return res; }, flushHeaders() {}, write(x) { out += x; }, end() {}, json(j) { out = JSON.stringify(j); return res; } }; const t = Date.now(); await svc.handler({ method: 'POST', get: k => h[k], body: { action: 'reply', worksheetId: 'w' + uid, page: 1, message: 'help', image: 'data:image/jpeg;base64,AAAA' } }, res); return { uid, c, out, ms: Date.now() - t }; };
  const a = await Promise.all(kids.map(call)); lab.ok('all thirty are answered, each with their own', a.every(x => x.c === 200 && x.out.includes('For ' + x.uid + '"')), a.filter(x => x.c !== 200).slice(0, 3)); lab.note('slowest', Math.max(...a.map(x => x.ms)), 'at once', most);
}
