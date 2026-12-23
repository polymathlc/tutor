/* One thing talks or listens at a time, and no microphone is left on that nobody can see. */
import { evening, answered, air, watch, startLive } from '../mixed-help.mjs';
import { clean, ask, join, linked, pb, pupil, slowCam, lit, consults, alertOf } from '../class-help.mjs';
import { said } from '../help-teacher.mjs';
import { at } from '../look-kit.mjs';
const showPage = async (P, n = 1) => { await P.evaluate(() => closeBuddy()); const a = await at(P, n, 80, 150), b = await at(P, n, 380, 260); await P.mouse.move(...a); await P.mouse.down(); await P.mouse.move(...b, { steps: 4 }); await P.mouse.up(); await P.locator('.consultQMic').waitFor(); };
/* His recorded answer, and the live tutor who answered it. */
export async function hisAnswerAndTheTutor(lab) {
  const { P, kid } = await evening(lab, { size: 'ipadWide' }); await answered(lab, kid); await P.locator('.consultReply').waitFor(); lab.ok('(the lesson is on)', await startLive(lab, P));
  lab.ok('(his answer plays)', await watch(lab, P)); let a = await air(P); lab.ok('the tutor is not listening to it', a.answer && !a.liveHears, a); lab.ok('and she is told the lesson ended', /lesson ended/.test(await said(P)));
  await P.locator('.consultReplyPlayer button').first().click(); await lab.until(P, () => !liveActive()); lab.ok('(a lesson again)', await startLive(lab, P)); await P.locator('#consultLogBtn').click(); await P.locator('.caLib button', { hasText: 'Watch' }).first().click(); await lab.until(P, () => { const v = document.querySelector('.caPlayMedia'); return v && !v.paused && v.currentTime > 0; }); a = await air(P); lab.ok('nor to one from My answers', a.answer && !a.liveHears, a); clean(lab, P);
}
/* He joins himself while his last answer plays and she is speaking into Ask. */
export async function heJoins(lab) {
  const { P, T, kid } = await evening(lab, { size: 'ipadWide' }); await P.evaluate(() => { window.transcribeAudio = async () => 'why do we divide'; }); await answered(lab, kid, 1, 60); await ask(lab, P); await P.locator('.consultReplies .consultAlertAll').click(); await watch(lab, P); await P.evaluate(() => { openBuddy('chat'); startVoice({ kind: 'chat' }); }); lab.ok('a recording stops the video', await lab.until(P, () => voice.on && !document.querySelector('.consultReplyPlayer')));
  await join(T, 'Caius'); lab.ok('(the call connects)', await linked(lab, P)); let a = await air(P); lab.ok('the recording ends when he joins', !a.voice, a); lab.ok('what she said waits in Ask', await lab.until(P, () => /why do we divide/.test(chatDraft()))); lab.ok('one microphone, the call’s', a.mics === 1, a);
  await P.evaluate(() => startVoice({ kind: 'chat' })); await P.evaluate(() => { TutorConsult._internals.R.all = true; TutorConsult._internals.renderReplies(); }); await P.locator('.consultReply button', { hasText: 'Watch' }).first().click(); await lab.wait(300); a = await air(P); lab.ok('neither begins during the call', !a.voice && !a.answer && a.mics === 1 && /You can watch this after your call/.test(await said(P)), a);
  await T.locator('#consultRoom .cEnd').click(); lab.ok('and after it no microphone is on', await lab.until(P, () => !window.__streams.some(s => s.getTracks().some(t => t.readyState === 'live')))); clean(lab, P, T);
}
/* 🎤 Say it, tapped twice while the microphone is being opened, with the tutor on. */
export async function sayingTheQuestion(lab) {
  const { P, T } = await evening(lab); await P.evaluate(() => { window.transcribeAudio = async () => 'why do we divide'; }); await ask(lab, P); lab.ok('(the live tutor is on while she waits)', await startLive(lab, P)); await alertOf(T, 'Caius').locator('button', { hasText: 'Not now' }).click(); await lab.until(P, () => document.body.classList.contains('consultPicking'));
  lab.ok('put off: the call’s microphone is off', await lab.until(P, () => !TutorConsult.state().student.mic)); await showPage(P); await P.evaluate(() => { window.__camMs = 500; }); await P.locator('.consultQMic').dblclick(); await P.locator('.consultQMic.recording').waitFor(); await lab.wait(600); let a = await air(P); lab.ok('one microphone, and the tutor is not on it', a.mics === 1 && !a.liveHears, a);
  await P.locator('.consultQMic').click(); lab.ok('what she said is in the box', await lab.until(P, () => /why do we divide/.test(document.querySelector('.consultQText')?.value))); lab.ok('and nothing listens', await lit(P) === 0, await lit(P));
  await P.locator('.consultQMic').click(); await lab.wait(100); await P.locator('#consultPanel button', { hasText: 'Cancel' }).first().click(); await lab.wait(800); lab.ok('cancelled before it opened: it does not stay on', await lit(P) === 0, await lit(P));
  await P.evaluate(() => TutorConsult._internals.startPick()); await showPage(P); await P.locator('.consultQMic').click(); await P.locator('.consultQMic.recording').waitFor(); await pb(P, 'Change the spot').click(); lab.ok('nor when its button goes with the form', await lab.until(P, () => !window.__streams.some(s => s.getTracks().some(t => t.readyState === 'live')))); clean(lab, P, T);
}
/* 🙋 Ask for help with no wifi: given up, by hand and by itself; then he signs out and his sister signs in. */
export async function askedWithNoWifi(lab) {
  await lab.teacher(); const { P } = await pupil(lab, 'Aisha Rahman', { init: slowCam }), b = await lab.student({ name: 'Bryan Koh' }), press = async () => { await P.locator('#consultBtn').evaluate(x => x.click()); await pb(P, 'Ask for help').click(); }; await P.evaluate(() => closeBuddy()); await P.context().setOffline(true);
  await press(); lab.ok('it says it is calling, from the press', await lab.until(P, () => /Calling/.test(document.getElementById('consultPanel')?.innerText || ''), null, 1500)); await lab.until(P, () => TutorConsult._internals.S.sending); lab.ok('(its microphone is on, and the card says so)', await lit(P) === 1 && /microphone is on/.test(await lab.text(P, '#consultPanel')));
  await pb(P, 'Cancel').click(); lab.ok('Cancel turns it off', await lab.until(P, () => !document.getElementById('consultPanel')) && await lit(P) === 0, await lit(P));
  await press(); lab.ok('nobody answers: it gives up by itself and says so', await lab.until(P, () => !TutorConsult.state().student.calling && !document.getElementById('consultPanel') && /Could not reach/.test(document.getElementById('toast').textContent), null, 20000)); lab.ok('with its microphone off', await lit(P) === 0);
  await press(); await lab.until(P, () => TutorConsult._internals.S.sending); await P.click('#backBtn'); await lab.until(P, () => view === 'home', null, 12000); P.on('dialog', d => d.accept().catch(() => {})); await P.click('#signOutBtn'); lab.ok('signed out: no microphone, no card', await lab.until(P, () => !currentUser && !document.getElementById('consultPanel'), null, 30000) && await lit(P) === 0, await lit(P));
  await P.context().setOffline(false); await P.evaluate(x => { window.__qaUser = x; }, { sub: b.sub, uid: b.uid, email: b.email, name: b.name }); await P.click('#signInBtn2'); await lab.until(P, i => currentUser && currentUser.uid === i, b.uid, 20000); await lab.wait(1500); lab.ok('and nothing rings', !(await consults(lab)).some(c => c.status === 'waiting') && await lit(P) === 0, (await consults(lab)).map(c => [c.studentName, c.status])); clean(lab, P);
}
/* A slow line: the call lands after she thought better of it. */
export async function landsTooLate(lab) {
  await lab.teacher(); const { P } = await pupil(lab, 'Aisha Rahman', { init: slowCam }); let slow = true; await P.route(/127\.0\.0\.1:8080\//, async r => { if (slow) await lab.wait(2000); return r.fallback().catch(() => {}); });
  await P.locator('#consultBtn').evaluate(x => x.click()); await pb(P, 'Ask for help').click(); await lab.until(P, () => TutorConsult._internals.S.sending); await pb(P, 'Cancel').click(); lab.ok('the microphone is off at once', await lit(P) === 0, await lit(P)); slow = false;
  let c; for (let i = 0; i < 60 && !(c = await consults(lab)).some(x => x.status === 'cancelled'); i++) await lab.wait(150); lab.ok('and the call that landed is taken back', c.length === 1 && c[0].status === 'cancelled', c.map(x => x.status)); lab.ok('nothing on her screen', await P.evaluate(() => !document.getElementById('consultPanel') && !TutorConsult.state().student.id)); clean(lab, P);
}
/* Two hours, and the iPad was put down: a call that rings for nobody does not go on listening. */
export async function aCallNobodyCameTo(lab) {
  await lab.teacher(); const { P } = await pupil(lab, 'Aisha Rahman', { init: slowCam }); await ask(lab, P); lab.ok('(its microphone is on)', await lit(P) === 1); const c = (await consults(lab))[0]; await lab.db.collection('tutorConsults').doc(c.id).update({ createdAt: lab.Timestamp.fromMillis(Date.now() - 3 * 3600000) });
  lab.ok('it ends by itself, with the microphone off', await lab.until(P, () => !TutorConsult.state().student.id && !document.getElementById('consultPanel')) && await lit(P) === 0, await lit(P)); lab.ok('and she reads why', /could not come this time/.test(await lab.text(P, '#toast'))); lab.ok('on the server too', (await consults(lab))[0].status === 'cancelled'); clean(lab, P);
}
for (const f of [aCallNobodyCameTo, hisAnswerAndTheTutor, heJoins, sayingTheQuestion, askedWithNoWifi, landsTooLate]) f.limit = 100000;
