/* Two things talking, or two things listening. */
import { evening, answered, air, playSolution, watch, startLive } from '../mixed-help.mjs';
import { clean, ask, join, linked, pb, alertOf } from '../class-help.mjs';
import { said } from '../help-teacher.mjs';
/* Mr Chung's recorded answer is watched while the live tutor is on. */
export async function hisAnswerWhileTheTutorListens(lab) {
  const { P, kid } = await evening(lab); lab.ok('(the lesson is on)', await startLive(lab, P)); await answered(lab, kid); await P.locator('.consultReply').waitFor(); await lab.shot(P, 'card-during-live');
  lab.ok('(his answer plays)', await watch(lab, P)); await lab.wait(1500); const a = await air(P); await lab.shot(P, 'answer-during-live'); lab.ok('the live tutor does not listen to his answer', !(a.answer && a.liveHears), a);
  const v = P.locator('.consultReplyPlayer button').first(); await v.click(); await lab.wait(300); lab.note('after closing', await air(P));
  await P.evaluate(() => { if (liveActive()) stopLiveTutor(); }); await lab.until(P, () => !liveActive()); await P.evaluate(() => document.getElementById('consultLogBtn').click()); await P.waitForSelector('.caLib'); lab.note('library', (await P.evaluate(() => document.querySelector('.caLib').innerText)).slice(0, 300));
  clean(lab, P);
}
/* He joins while she watches a video solution, or his last answer. */
export async function heJoinsWhileSheWatches(lab) {
  const { P, T, kid } = await evening(lab, { seconds: 60 }); lab.ok('(she has called)', await ask(lab, P)); lab.ok('(and watches the solution meanwhile)', await playSolution(lab, P)); await lab.shot(P, 'solution-while-waiting');
  await join(T, 'Caius'); lab.ok('(the call connects)', await linked(lab, P)); await lab.wait(800); let a = await air(P); await lab.shot(P, 'solution-in-the-call'); await lab.shot(T, 'solution-in-the-call-teacher'); lab.ok('the solution stops when he joins', !a.solution, a);
  lab.note('teacher marks go where?', await P.evaluate(() => ({ playing: document.body.classList.contains('lessonPlaying') })));
  await P.evaluate(() => lessonExitPlayback()); await answered(lab, kid, 1, 60); await lab.wait(1200); await T.locator('#consultRoom .cEnd').click(); await lab.until(P, () => TutorConsult.state().student.status === 'ended'); await pb(P, 'Clear').click().catch(() => {}); await lab.wait(500); lab.note('panel', await lab.text(P, '#consultPanel'));
  await P.evaluate(() => { const b = [...document.querySelectorAll('#consultPanel button')].at(-1); if (b) b.click(); }); await lab.wait(300); lab.ok('(she calls again)', await ask(lab, P)); lab.note('replies in a call', await lab.text(P, '.consultReplies'));
  await P.locator('.consultReplies .consultAlertAll').click(); lab.ok('(and watches his last answer)', await watch(lab, P)); await join(T, 'Caius'); lab.ok('(the call connects)', await linked(lab, P)); await lab.wait(800); a = await air(P); await lab.shot(P, 'answer-in-the-call'); lab.ok('his recorded answer stops when he joins himself', !a.answer, a); clean(lab, P, T);
}
/* The other way round: the solution is started in the call. */
export async function aSolutionInTheCall(lab) {
  const { P, T } = await evening(lab, { seconds: 60 }); await ask(lab, P); await join(T, 'Caius'); await linked(lab, P); await playSolution(lab, P); await lab.wait(500); const a = await air(P); lab.note('a solution pressed during the call', a);
  await T.locator('#consultRoom .cEnd').click(); await lab.until(P, () => TutorConsult.state().student.status === 'ended'); await P.evaluate(() => lessonExitPlayback()); clean(lab, P, T);
}
/* Live is started over a video that is playing. */
export async function liveOverASolution(lab) {
  const { P } = await evening(lab, { size: 'ipadWide', seconds: 60 }); await P.evaluate(() => openBuddy('live')); lab.ok('(the solution plays)', await playSolution(lab, P)); await lab.shot(P, 'solution-live-tab'); const can = await P.locator('#liveStartBtn').isVisible(); lab.note('Start can be seen', can);
  if (can) { await P.locator('#liveStartBtn').click(); await lab.until(P, () => liveTutor.phase === 'live', null, 15000); await lab.wait(600); const a = await air(P); await lab.shot(P, 'live-over-solution'); lab.ok('the tutor is not listening to the video', !(a.solution && a.liveHears), a); } clean(lab, P);
}
/* Not now: the question form comes up by itself while the tutor is on, and she says her question. */
export async function sayingTheQuestionWithTheTutorOn(lab) {
  const { P, T } = await evening(lab); await ask(lab, P); lab.ok('(the live tutor is on while she waits)', await startLive(lab, P)); const b = alertOf(T, 'Caius'); await b.waitFor(); await b.locator('button', { hasText: 'Not now' }).click(); lab.ok('(the page asks where)', await lab.until(P, () => /Tap the page/.test(document.getElementById('consultPanel')?.innerText || ''))); await lab.shot(P, 'pick-with-live');
  await P.evaluate(() => { document.getElementById('buddyClose').click(); pages[0].wrap.scrollIntoView(); }); await lab.wait(400); const r = await P.evaluate(() => { const b = pages[0].wrap.getBoundingClientRect(); return [b.x + 200, Math.max(b.y, 120) + 150]; }); await P.mouse.click(...r); await P.locator('#consultPanel textarea').waitFor({ timeout: 5000 }); await lab.shot(P, 'form-with-live');
  await P.locator('#consultPanel button', { hasText: '🎤' }).click(); await lab.wait(1200); const a = await air(P); lab.note('panel', await lab.text(P, '#consultPanel')); await lab.shot(P, 'saying-with-live'); lab.ok('only one thing listens to her question', a.mics <= 1 && !a.liveHears, a); clean(lab, P, T);
}
/* She is speaking into Ask when he joins. */
export async function speakingWhenHeJoins(lab) {
  const { P, T } = await evening(lab); await ask(lab, P); await P.evaluate(() => openBuddy('chat')); await P.evaluate(() => { window.transcribeAudio = async () => 'Hello Caius it is Mr Chung can you hear me'; }); await P.locator('#chatMicBtn').click({ timeout: 4000 }).catch(async e => { lab.note('the 🎤 is covered: ' + e.message.split('\n').slice(0, 12).join(' ').slice(0, 500)); await P.locator('#chatMicBtn').evaluate(b => b.click()); }); lab.ok('(she is speaking into Ask)', await lab.until(P, () => voice.on)); await lab.shot(P, 'speaking-while-waiting'); await join(T, 'Caius'); await linked(lab, P); await lab.wait(800); const a = await air(P); await lab.shot(P, 'speaking-in-the-call'); lab.ok('the recording for Ask ends when he joins', !a.voice, a);
  await P.evaluate(() => { if (voice.on) stopVoice(); }); await lab.wait(1200); lab.note('in the Ask box', await P.evaluate(() => document.getElementById('chatInput')?.value)); clean(lab, P, T);
}
for (const f of [hisAnswerWhileTheTutorListens, heJoinsWhileSheWatches, sayingTheQuestionWithTheTutorOn, speakingWhenHeJoins, liveOverASolution, aSolutionInTheCall]) f.limit = 120000;
