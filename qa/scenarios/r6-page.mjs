/* The paper while the tutor talks: does it stay under her pen, can she see the question she is asked about, and is the page she writes on the page he sees? */
import * as K from '../r6-kit.mjs';
import { seen } from '../talk-help.mjs';
const open = async (lab, { release, size, subject = 'math', shut }) => { lab.release = release; K.brains(lab, subject); const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }); await K.sheet(lab, kid, subject); const P = await lab.page({ user: kid, size, touch: size !== 'laptop' }); await K.openCard(lab, P, subject === 'math' ? 'Review paper' : 'Water and materials'); await K.lookAt(lab, P, 1); await K.live(lab, P); if (shut && await P.evaluate(() => buddyCoversPage())) await P.click('#buddyClose'); return P; };
const done = async (lab, P) => { lab.ok('no script errors', !P.errors.length, P.errors); lab.hush(); await P.context().close(); };
/* She asks, and goes on writing in short strokes while he thinks and answers. */
export async function writingWhileHeAnswers(lab) {
  for (const [release, size] of [['classic', 'ipad'], ['published', 'ipadWide'], ['classic', 'laptop']]) {
    const P = await open(lab, { release, size, shut: true }), tag = release + ' ' + size;
    for (const [q, name] of [[1, 'the question at the top of the screen'], [2, 'the next one']]) {
      await K.lookAt(lab, P, q); const at = await P.evaluate(([n, y]) => { setTool('pen'); const r = pages[n - 1].svg.getBoundingClientRect(), k = r.width / pages[n - 1].baseW; window.__tops = []; return { x: r.left + 90 * k, y: r.top + y * k }; }, [K.pageOf(q), K.yOf(q, 120)]);
      const from = Date.now(), n0 = await P.evaluate(() => annotations.length); lab.voice.ask(' I am writing it now, is this question a division one'); const tops = [];
      for (let i = 0; Date.now() - from < 5200; i++) { const x = at.x + (i % 12) * 16; await P.mouse.move(x, at.y); await P.mouse.down(); tops.push(await P.evaluate(n => Math.round(pages[n - 1].svg.getBoundingClientRect().top), K.pageOf(q))); await P.mouse.move(x + 6, at.y + 14, { steps: 3 }); await P.mouse.up(); await lab.wait(110); }
      const jumps = tops.slice(1).map((t, i) => t - tops[i]).filter(Boolean), ys = await P.evaluate(n => annotations.slice(n).map(a => Math.round(a.points[0].y)), n0);
      lab.ok(tag + ', ' + name + ': the paper stays still between her strokes', !jumps.length, { jumps, startOfEachStroke: [...new Set(ys)] }); await lab.shot(P, 'writing-' + size + '-' + q); await K.heardOut(lab, P); if (await P.evaluate(() => mthPad.open)) await P.click('#mthPad .mthClose');
    }
    await done(lab, P);
  }
}
/* "✏️ My turn": the box opens and asks for the next step of question 1. */
export async function myTurnKeepsTheQuestion(lab) {
  for (const [release, size] of [['classic', 'ipadWide'], ['published', 'ipadWide'], ['classic', 'laptop'], ['classic', 'ipad']]) {
    const P = await open(lab, { release, size }), tag = release + ' ' + size; const r = await K.speak(lab, P, 'Hello, how do I start question one'); lab.note(r.out.slice(0, 60)); await K.heardOut(lab, P); const before = await seen(P);
    for (let i = 0; i < 3; i++) { await P.locator('#workStep .btnPrimary').first().click(); await lab.wait(400); } lab.ok('(the box is open)', await P.evaluate(() => mthPad.open)); const s = await seen(P); lab.ok(tag + ': question 1 can be read while the box asks for its next step', s.ok, { before, now: s }); await lab.wait(7500); const later = await seen(P); lab.ok(tag + ': …and once the subtitles have gone', later.ok, later); await lab.shot(P, 'myturn-' + release + '-' + size); await done(lab, P);
  }
}
/* A phone, straight after Start: he says "look here". */
export async function lookHereOnAPhone(lab) {
  for (const release of ['classic', 'published']) for (const subject of ['science', 'math']) {
    const P = await open(lab, { release, size: 'phone', subject }), tag = release + ' ' + subject; await K.speak(lab, P, 'Hello, how do I start question two'); await lab.wait(2200); const s = await seen(P);
    const card = await P.evaluate(() => { const c = document.querySelector('.tutorFocusCard q')?.getBoundingClientRect(), b = document.getElementById('liveSubs').getBoundingClientRect(); return c && { words: [c.top, c.bottom].map(Math.round), subtitles: [b.top, b.bottom].map(Math.round), over: Math.round(Math.min(c.bottom, b.bottom) - Math.max(c.top, b.top)) }; });
    lab.ok(tag + ': the words he points at can be seen, on the paper or on the card', s.ok || (card && card.over <= 2), { s, card }); const orb = await P.evaluate(() => { const o = document.getElementById('liveFloat') || document.querySelector('.liveFloat, #liveOrbFloat'), r = o?.getBoundingClientRect(); return r && [...document.querySelectorAll('#pane-live button')].filter(b => { const x = b.getBoundingClientRect(); return b.checkVisibility() && Math.min(x.right, r.right) - Math.max(x.left, r.left) > 8 && Math.min(x.bottom, r.bottom) - Math.max(x.top, r.top) > 8; }).map(b => b.innerText); }); lab.note('the floating orb lies on: ', orb); await lab.shot(P, 'phone-look-' + release + '-' + subject); await done(lab, P);
  }
}
/* She has just written question 3, the last on page 1, and page 2 fills most of what is left of the screen. */
export async function theLastQuestionOfThePage(lab) {
  for (const [release, size, gap] of [['classic', 'phone', 24], ['classic', 'phone', 90], ['published', 'phone', 60], ['classic', 'ipad', 24]]) {
    const P = await open(lab, { release, size, shut: true }), tag = release + ' ' + size + ', question 3 ' + gap + ' px down'; await K.lookAt(lab, P, 3); await P.evaluate(g => { document.getElementById('viewerArea').scrollTop -= g - 24; }, gap); await lab.wait(300); await K.answer(lab, P, 3); await lab.shot(P, 'last-' + release + '-' + size + '-' + gap); const r = await K.speak(lab, P, 'Is my working right'); lab.ok(tag + ': he is shown the page she has just written on', r.given?.pages.includes(1), r.given?.pages); await done(lab, P);
  }
}
writingWhileHeAnswers.limit = myTurnKeepsTheQuestion.limit = lookHereOnAPhone.limit = theLastQuestionOfThePage.limit = 220000;
