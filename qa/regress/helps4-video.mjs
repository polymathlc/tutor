/* A video solution is an inert view of the page: every press outside its player is swallowed. What comes up over it must still work, and what stood on the page waits behind it. */
import { evening, answered, air, playSolution } from '../mixed-help.mjs';
import { clean, ask, join, linked, pb } from '../class-help.mjs';
import { askHint, hintDone, gate, HINT } from '../help-lab.mjs';
import { free } from '../look-kit.mjs';
import { said } from '../help-teacher.mjs';
const seen = (P, sel) => P.evaluate(s => { const n = document.querySelector(s); return !!n && n.checkVisibility(); }, sel);
/* His answer has come, the card is up by itself, and she plays the solution of question 1. */
export async function anAnswersCardWaitsBehindTheVideo(lab) {
  const { P, kid } = await evening(lab, { size: 'phone', engine: 'webkit' }); await answered(lab, kid); await P.locator('.consultReply').waitFor(); await P.evaluate(() => closeBuddy());
  lab.ok('(the solution plays)', await playSolution(lab, P)); lab.ok('the card waits behind the video', !await seen(P, '.consultReply')); const c = await free(P, '#lessonPlayerClose'); lab.ok('the player’s Close can be pressed', c.free, c);
  const n = (await said(P)).split('Close the video first').length; await P.mouse.click(120, 200); await P.mouse.click(120, 240); lab.ok('a dead press says why, once', (await said(P)).split('Close the video first').length === n + 1, await said(P));
  await P.locator('#lessonPlayerClose').click(); lab.ok('closed, and the card is there again', await lab.until(P, () => !lessonPlayback && document.querySelector('.consultReply').checkVisibility())); clean(lab, P);
}
/* The working box and the step chip stood over most of the video; a hint still being read opened its own on top. */
export async function theBoxesWaitBehindTheVideo(lab) {
  const { P } = await evening(lab), g = gate(lab, HINT), old = lab.ai.chat; lab.ai.chat = async (b, e) => { const out = await old(b, e); return HINT(String(b.messages[0].content)) ? JSON.stringify({ ...JSON.parse(out), work: { at: [200, 120], lines: ['3 groups = 72', '1 group = 72 ÷ 3', '1 group = ?'] } }) : out; };
  await askHint(lab, P); await g.held(); await playSolution(lab, P); const top = await P.evaluate(() => document.getElementById('viewerArea').scrollTop); g.free(); await hintDone(lab, P); lab.ok('(the hint has landed)', await lab.until(P, () => mthPad.open)); await lab.wait(300);
  lab.ok('no box over the video', !await seen(P, '#mthPad') && !await seen(P, '#workStep')); lab.ok('and it did not move the page', await P.evaluate(() => document.getElementById('viewerArea').scrollTop) === top);
  await P.locator('#lessonPlayerClose').click(); lab.ok('both are there when it is closed', await lab.until(P, () => document.getElementById('mthPad').checkVisibility() && document.getElementById('workStep').checkVisibility())); const s = await free(P, '#workStep .btnPrimary'); lab.ok('and can be pressed', s.free, s); clean(lab, P);
}
/* She has called and watches while she waits, as the card tells her to. */
export async function callingWithTheVideoOpen(lab) {
  const { P, T } = await evening(lab, { seconds: 60 }); await ask(lab, P); await playSolution(lab, P); const c = await free(P, '#lessonPlayerClose'); lab.ok('the player’s Close can be pressed while she waits', c.free, c);
  await P.locator('#consultPanel .consultMinBtn').click(); lab.ok('the waiting card works over the video', await pb(P, 'Cancel').isVisible());
  await join(T, 'Caius'); lab.ok('(the call connects)', await linked(lab, P)); const a = await air(P); lab.ok('the video stops when he joins', !a.solution && !await P.evaluate(() => lessonPlayback), a);
  await P.evaluate(() => { lessonPlay(lessonVisibleVideos()[0]); }); lab.ok('and is not begun again in the call', await lab.until(P, () => /You can watch this after your call/.test(window.__said.join())) && !await P.evaluate(() => lessonPlayback || lessonOpening));
  await P.locator('#consultPanel .consultMute').click(); lab.ok('she can mute', await lab.until(P, () => /Unmute/.test(document.getElementById('consultPanel').innerText))); await pb(P, 'End').click(); lab.ok('and end the call', await lab.until(P, () => TutorConsult.state().student.status !== 'live')); clean(lab, P, T);
}
/* His own video is open when a pupil rings. */
export async function hisOwnVideoIsOpen(lab) {
  const { P, T } = await evening(lab, { seconds: 60 }); await T.evaluate(() => openWorksheet(worksheets.find(w => w.name === 'Beads paper').id)); await lab.wsReady(T); lab.ok('(his video plays)', await playSolution(lab, T)); await ask(lab, P); await join(T, 'Caius'); lab.ok('Join works', await linked(lab, P));
  lab.ok('and his video has stopped', !await T.evaluate(() => lessonPlayback)); clean(lab, P, T);
}
for (const f of [anAnswersCardWaitsBehindTheVideo, theBoxesWaitBehindTheVideo, callingWithTheVideoOpen, hisOwnVideoIsOpen]) f.limit = 90000;
