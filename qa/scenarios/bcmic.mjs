/* 🎤 Say it, in the question for Mr Chung, tapped twice while the microphone is still being opened. */
import { pupil, pb, ask } from '../class-help.mjs';
import { at } from '../look-kit.mjs';
const slowMic = () => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.__streams = []; navigator.mediaDevices.getUserMedia = async c => { await new Promise(r => setTimeout(r, 700)); const s = await g(c); window.__streams.push(s); return s; }; };
const lit = p => p.evaluate(() => window.__streams.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length);
export async function theQuestionsMicrophoneTappedTwice(lab) {
  await lab.teacher(); const { P } = await pupil(lab, 'Aisha Rahman', { init: slowMic }); await P.evaluate(() => closeBuddy()); if (!await P.evaluate(() => TutorConsult.state().student.status)) await ask(lab, P); await lab.wait(1200); const base = await lit(P); lab.note('the call itself holds', base); await pb(P, 'Leave a question').click(); await lab.wait(300);
  const a = await at(P, 1, 80, 150), b = await at(P, 1, 380, 260); await P.mouse.move(...a); await P.mouse.down(); await P.mouse.move(...b, { steps: 5 }); await P.mouse.up(); lab.ok('the question box is there', await lab.until(P, () => !!document.querySelector('.consultQMic')), await lab.text(P, '#consultPanel'));
  await P.click('.consultQMic'); await lab.wait(250); await P.click('.consultQMic'); await lab.wait(1500); await lab.shot(P, 'question-mic'); lab.note('open', await lit(P), await lab.text(P, '#consultPanel'));
  await P.locator('.consultQMic').click(); await lab.wait(3000); lab.ok('⏹ Done speaking: no microphone is left on', await lit(P) === base, [await lit(P), await lab.text(P, '#consultPanel')]);
  await P.locator('#consultPanel button', { hasText: 'Cancel' }).first().click(); await P.click('#backBtn'); await lab.wait(2000); lab.ok('nor after Cancel and ←', await lit(P) <= base, await lit(P)); lab.ok('no script errors', !P.errors.length, P.errors);
}
/* Once, and the panel closed or the paper left before the microphone is up. */
export async function cancelledBeforeTheMicrophoneIsUp(lab) {
  await lab.teacher(); const { P } = await pupil(lab, 'Bryan Koh', { init: slowMic }); const pick = async () => { await P.evaluate(() => closeBuddy()); if (!await P.evaluate(() => TutorConsult.state().student.status)) await ask(lab, P); await lab.wait(1200); const base = await lit(P); lab.note('the call itself holds', base); await pb(P, 'Leave a question').click(); await lab.wait(300); const a = await at(P, 1, 80, 150), b = await at(P, 1, 380, 260); await P.mouse.move(...a); await P.mouse.down(); await P.mouse.move(...b, { steps: 5 }); await P.mouse.up(); await lab.until(P, () => !!document.querySelector('.consultQMic')); };
  await pick(); const b0 = await lit(P); await P.click('.consultQMic'); await lab.wait(200); await P.locator('#consultPanel button', { hasText: 'Cancel' }).first().click(); await lab.wait(200); await pick(); await lab.wait(1500); lab.ok('a new question does not begin by listening', await lit(P) === b0, [await lit(P), await lab.text(P, '#consultPanel')]);
}
