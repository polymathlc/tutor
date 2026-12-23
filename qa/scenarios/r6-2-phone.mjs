/* The paper while the tutor talks: does it stay under her pen, can she see the question she is asked about, and is the page she writes on the page he sees? */
import * as K from '../r6-kit.mjs';
import { seen } from '../talk-help.mjs';
const open = async (lab, { release, size, subject = 'math', shut }) => { lab.release = release; K.brains(lab, subject); const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }); await K.sheet(lab, kid, subject); const P = await lab.page({ user: kid, size, touch: size !== 'laptop' }); await K.openCard(lab, P, subject === 'math' ? 'Review paper' : 'Water and materials'); await K.lookAt(lab, P, 1); await K.live(lab, P); if (shut && await P.evaluate(() => buddyCoversPage())) await P.click('#buddyClose'); return P; };
const done = async (lab, P) => { lab.ok('no script errors', !P.errors.length, P.errors); lab.hush(); await P.context().close(); };
/* "✏️ My turn": the box opens and asks for the next step of question 1. */
export async function myTurnKeepsTheQuestion(lab) {
  for (const [release, size] of [['classic', 'ipadWide'], ['published', 'ipadWide'], ['classic', 'laptop'], ['classic', 'ipad']]) {
    const P = await open(lab, { release, size }), tag = release + ' ' + size; const r = await K.speak(lab, P, 'Hello, how do I start question one'); lab.note(r.out.slice(0, 60)); await K.heardOut(lab, P); const before = await seen(P);
    for (let i = 0; i < 3; i++) { await P.locator('#workStep .btnPrimary').first().click(); await lab.wait(400); } lab.ok('(the box is open)', await P.evaluate(() => mthPad.open)); const s = await seen(P); lab.ok(tag + ': question 1 can be read while the box asks for its next step', s.ok, { before, now: s }); await lab.wait(7500); const later = await seen(P); lab.ok(tag + ': …and once the subtitles have gone', later.ok, later); await lab.shot(P, 'myturn-' + release + '-' + size); await done(lab, P);
  }
}
/* She has just written question 3, the last on page 1, and page 2 fills most of what is left of the screen. */
export async function theLastQuestionOfThePage(lab) {
  for (const [release, size, gap] of [['classic', 'phone', 24], ['classic', 'phone', 90], ['published', 'phone', 60], ['classic', 'ipad', 24]]) {
    const P = await open(lab, { release, size, shut: true }), tag = release + ' ' + size + ', question 3 ' + gap + ' px down'; await K.lookAt(lab, P, 3); await P.evaluate(g => { document.getElementById('viewerArea').scrollTop -= g - 24; }, gap); await lab.wait(300); await K.answer(lab, P, 3); await lab.shot(P, 'last-' + release + '-' + size + '-' + gap); const r = await K.speak(lab, P, 'Is my working right'); lab.ok(tag + ': he is shown the page she has just written on', r.given?.pages.includes(1), r.given?.pages); await done(lab, P);
  }
}
/* The lesson has ended and the paper is marked: the keyword check the voice put up stands over the marks on a phone. */
export async function theBoxAfterTheLesson(lab) {
  for (const release of ['classic', 'published']) {
    const P = await open(lab, { release, size: 'phone', subject: 'science', shut: true }), tag = release; await K.answer(lab, P, 1); await K.speak(lab, P, 'Hello, how do I start question one'); await lab.until(P, () => kwQuiz.open, null, 6000); await K.heardOut(lab, P); await K.mark(lab, P); await K.marked(lab, P); await lab.wait(6500);
    const s = await P.evaluate(() => { const n = document.querySelector('#markSummary .scoreLine'), r = n?.getBoundingClientRect(), h = r && document.elementFromPoint(r.left + 20, (r.top + r.bottom) / 2); return { quiz: kwQuiz.open, lesson: liveTutor.phase, scoreSeen: !!h && n.contains(h), at: r && [r.top, r.bottom].map(Math.round), panel: ['buddy', 'kwQuiz'].map(i => { const b = document.getElementById(i).getBoundingClientRect(); return i + ' ' + Math.round(b.top) + '-' + Math.round(b.bottom); }) }; });
    lab.ok(tag + ': the box went with the lesson it belonged to', !s.quiz, s); lab.ok(tag + ': her score can be seen', s.scoreSeen, s); await lab.shot(P, 'after-' + release); await done(lab, P);
  }
}
myTurnKeepsTheQuestion.limit = theLastQuestionOfThePage.limit = theBoxAfterTheLesson.limit = 220000;
