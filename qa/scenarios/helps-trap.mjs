/* While a video solution is open every press outside its player is swallowed (index.html, "Playback is an inert view"). These are the boxes that stand on the player. */
import { evening, answered, air, playSolution, watch, startLive, wav } from '../mixed-help.mjs';
import { clean, ask, join, linked, pb, alertOf } from '../class-help.mjs';
import { free } from '../look-kit.mjs';
import { said } from '../help-teacher.mjs';
const mid = (page, sel, text) => page.evaluate(([s, t]) => { const n = [...document.querySelectorAll(s)].find(x => x.checkVisibility() && (!t || x.textContent.includes(t))); if (!n) return null; const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [sel, text]);
const tapAt = async (P, sel, text) => { const m = await mid(P, sel, text); if (m) await P.mouse.click(...m); await P.waitForTimeout(400); return !!m; };
/* A phone, one answer not watched yet (the card comes up by itself and waits there), and ▶ on the page. */
async function phoneCard(lab, engine) {
  const { P, kid } = await evening(lab, { size: 'phone', seconds: 5, engine }); await answered(lab, kid); await P.locator('.consultReply').waitFor(); await P.evaluate(() => closeBuddy()); await lab.shot(P, engine + '-card-up'); await playSolution(lab, P); lab.ok('(the solution is open)', await P.evaluate(() => !!lessonPlayback)); await lab.shot(P, engine + '-card-over-player');
  const c = await free(P, '#lessonPlayerClose'); lab.ok(engine + ': the player’s Close can be pressed', c.free, c); await tapAt(P, '#lessonPlayerClose'); await tapAt(P, '.consultReply button', 'Later'); lab.ok(engine + ': or the card can be put away', !await P.locator('.consultReply').count(), await lab.text(P, '.consultReplies'));
  for (const [s, t] of [['.consultReply button', 'Done'], ['.consultReply button', 'Watch'], ['#backBtn'], ['#buddyFab']]) await tapAt(P, s, t); await lab.until(P, () => lessonPlayback && lessonMedia().ended, null, 9000); await lab.wait(500); await tapAt(P, '#backBtn'); await tapAt(P, '.consultReply button', 'Later');
  const s = await P.evaluate(() => ({ playing: !!lessonPlayback, ended: lessonPlayback && lessonMedia().ended, view, cards: document.querySelectorAll('.consultReply').length, says: window.__said.slice(-3) })); lab.ok(engine + ': after the video is over the page works again', !s.playing || s.view === 'home', s); await lab.shot(P, engine + '-stuck'); clean(lab, P);
}
export const aCardOnThePlayer = lab => phoneCard(lab, 'chromium'); export const aCardOnThePlayerInSafari = lab => phoneCard(lab, 'webkit');
/* An iPad: she has called, and watches the solution while she waits, as the box tells her to keep working. */
async function calling(lab, size) {
  const { P, T } = await evening(lab, { size, seconds: 60 }); await ask(lab, P); lab.ok('(the solution plays)', await playSolution(lab, P)); await lab.shot(P, size + '-waiting-over-player'); const c = await free(P, '#lessonPlayerClose'); lab.ok(size + ': the player’s Close can be pressed while she waits', c.free, c);
  await tapAt(P, '#lessonPlayerClose'); await tapAt(P, '#consultPanel button', 'Cancel'); const s = () => P.evaluate(() => [TutorConsult.state().student.status, !!lessonPlayback]); const w = await s(); lab.ok(size + ': …or the call cancelled', w[0] !== 'waiting' || !w[1], w); if (w[0] !== 'waiting') return clean(lab, P);
  await join(T, 'Caius'); await linked(lab, P); await lab.wait(600); await tapAt(P, '#consultPanel .consultMute'); const mic = await P.evaluate(() => document.querySelector('#consultPanel .consultMute')?.textContent); lab.ok(size + ': in the call she can mute', /Unmute/.test(mic || ''), mic); await tapAt(P, '#lessonPlayerClose'); await tapAt(P, '#consultPanel button', 'End'); await lab.wait(800); const l = await s(); lab.ok(size + ': …and end it', l[0] !== 'live', l); await lab.shot(P, size + '-cannot-end');
  // Mr Chung writes on her page: does she see it?
  const b = await T.evaluate(() => { const r = document.querySelector('#consultRoom .cStage').getBoundingClientRect(); return [r.x + r.width * .3, r.y + r.height * .3]; }); await T.mouse.move(...b); await T.mouse.down(); await T.mouse.move(b[0] + 90, b[1] + 30, { steps: 8 }); await T.mouse.up(); await lab.wait(1500); lab.note('his writing on her page', await P.evaluate(() => { const n = document.querySelector('svg.consultInk'); return n && [n.childElementCount, getComputedStyle(n).visibility]; })); await lab.shot(P, size + '-he-writes'); await lab.shot(T, size + '-he-writes-teacher'); clean(lab, P, T);
}
export const callingOnAnIpad = lab => calling(lab, 'ipad'); export const callingOnAnIpadSideways = lab => calling(lab, 'ipadWide'); export const callingOnAPhone = lab => calling(lab, 'phone');
/* The teacher watches his own solution, and a pupil calls. */
export async function heIsWatchingHisOwn(lab) {
  const { P, T } = await evening(lab, { seconds: 60 }); await T.evaluate(() => { const w = worksheets.find(x => x.name === 'Beads paper'); return openWorksheet(w.id); }); await lab.wsReady(T); lab.ok('(his video plays)', await playSolution(lab, T)); await ask(lab, P); await alertOf(T, 'Caius').waitFor(); await lab.shot(T, 'alert-over-his-video'); await tapAt(T, '.consultAlert button', 'Join'); await lab.wait(1500); lab.ok('Join on the call works', await T.locator('#consultRoom').count() === 1, await said(T)); clean(lab, P, T);
}
/* 🎤 in the question form, pressed twice. */
export async function saidTwiceTapped(lab) {
  const { P } = await evening(lab); await P.evaluate(() => { window.__camMs = 900; window.transcribeAudio = async () => 'Why do we divide'; }); await ask(lab, P); await lab.until(P, () => TutorConsult.state().student.status === 'waiting'); await pb(P, 'Leave a question').click(); const r = await P.evaluate(() => { const b = pages[0].wrap.getBoundingClientRect(); return [b.x + 200, Math.max(b.y, 120) + 150]; }); await P.mouse.click(...r); const m = P.locator('#consultPanel button', { hasText: '🎤' }); await m.click(); await lab.wait(250); await m.click().catch(() => {}); await lab.wait(1800); await P.locator('#consultPanel button', { hasText: 'Done speaking' }).click(); await lab.wait(900); lab.note('form', await lab.text(P, '#consultPanel'));
  await pb(P, 'Send to').click(); await lab.until(P, () => !TutorConsult.state().student.id); await lab.wait(1500); const a = await air(P); lab.ok('after it is sent no microphone is on', a.mics === 0, a); clean(lab, P);
}
/* The help level moves while the live tutor talks; and what the subtitles stand on. */
for (const f of [aCardOnThePlayer, aCardOnThePlayerInSafari, callingOnAnIpad, callingOnAnIpadSideways, callingOnAPhone, heIsWatchingHisOwn, saidTwiceTapped]) f.limit = 100000;
