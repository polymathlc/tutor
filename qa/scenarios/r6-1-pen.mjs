/* Second look at what moved: each cause by itself, with a control beside it. */
import * as K from '../r6-kit.mjs';
import { free } from '../look-kit.mjs';
const open = async (lab, { release, size, shut = true, q = 1 }) => { lab.release = release; K.brains(lab, 'math'); const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }); await K.sheet(lab, kid, 'math'); const P = await lab.page({ user: kid, size, touch: size !== 'laptop' }); await K.openCard(lab, P, 'Review paper'); await K.lookAt(lab, P, q); await K.live(lab, P); if (shut && await P.evaluate(() => buddyCoversPage())) await P.click('#buddyClose'); return P; };
const done = async (lab, P) => { lab.ok('no script errors', !P.errors.length, P.errors); lab.hush(); await P.context().close(); };
const top = (P, n) => P.evaluate(i => Math.round(pages[i - 1].svg.getBoundingClientRect().top), n);
const plain = lab => { const old = lab.ai.responses; lab.ai.responses = b => { const t = old(b); return typeof t === 'string' ? t.replace(/\[\[work[^\]]*\]\] /, '') : t; }; };      // he points, and writes nothing
/* Question 1 is worked through; its note stays up. She scrolls to question 2: "How about this one?" */
export async function theNextQuestionStaysWhereShePutIt(lab) {
  for (const [release, size] of [['classic', 'ipad'], ['published', 'ipadWide'], ['classic', 'laptop']]) for (const say of ['How about this one', 'How about question two']) {
    const P = await open(lab, { release, size }), tag = release + ' ' + size + ', "' + say + '"'; await K.speak(lab, P, 'Hello, how do I start question one'); await K.heardOut(lab, P); for (let i = 0; i < 2; i++) { await P.locator('#workStep .btnPrimary').first().click(); await lab.wait(300); }
    await K.answer(lab, P, 1); await K.lookAt(lab, P, 2); const a = await top(P, 1), r = await K.speak(lab, P, say); await lab.wait(1200); const b = await top(P, 1), n = await P.evaluate(() => ({ note: !!tutorWork, chip: document.getElementById('workStep').innerText.replace(/\s+/g, ' '), about: liveTutor.about }));
    lab.ok(tag + ': the working for question 1 has gone', !n.note, n); lab.ok(tag + ': question 2 stays where she put it (a card’s height at most)', Math.abs(b - a) <= 130, { moved: b - a, answered: r.out.slice(0, 40) }); if (/this/.test(say)) await lab.shot(P, 'next-' + size); await done(lab, P);
  }
}
/* She asks and goes on writing. He only points. The question is near the top, or in the middle of the screen. */
export async function herWritingWhileHePoints(lab) {
  for (const [release, size] of [['classic', 'ipad'], ['published', 'ipadWide'], ['published', 'ipad'], ['classic', 'ipadWide']]) for (const down of [0, 170]) {
    const P = await open(lab, { release, size }), tag = release + ' ' + size + ', question 1 ' + (24 + down) + ' px down'; plain(lab); await P.evaluate(d => { document.getElementById('viewerArea').scrollTop -= d; }, down); await lab.wait(300);
    const real = await P.evaluate(() => Math.round(document.querySelector('#viewerArea').getBoundingClientRect().top)), at = await P.evaluate(y => { setTool('pen'); const r = pages[0].svg.getBoundingClientRect(), k = r.width / pages[0].baseW; return { x: r.left + 70 * k, y: r.top + y * k }; }, K.yOf(1, 110)), n0 = await P.evaluate(() => annotations.length), from = Date.now(), tops = [];
    // Digits: two short strokes each, a fifth of a second apart.
    lab.voice.ask(' So I divide by three, is that a good first step'); for (let i = 0; Date.now() - from < 4800; i++) { const x = at.x + i * 13; await P.mouse.move(x, at.y); await P.mouse.down(); tops.push(await top(P, 1)); await P.mouse.move(x - 4, at.y + 9, { steps: 2 }); await P.mouse.move(x + 5, at.y + 18, { steps: 2 }); await P.mouse.up(); await lab.wait(200); }
    const jumps = tops.slice(1).map((t, i) => t - tops[i]).filter(Boolean), ys = await P.evaluate(n => annotations.slice(n).map(a => Math.round(a.points[0].y)), n0); lab.ok(tag + ': her line of working is one line (to 4 points)', Math.max(...ys) - Math.min(...ys) <= 4, { jumps, startsAt: [...new Set(ys)], pageArea: real }); if (!down) await lab.shot(P, 'line-' + release + '-' + size); await done(lab, P);
  }
}
/* A phone in a maths lesson: the card says "Show page". */
export async function showPageCanBePressed(lab) {
  for (const release of ['classic', 'published']) { const P = await open(lab, { release, size: 'phone', shut: false }); await K.speak(lab, P, 'Hello, how do I start question one'); await K.heardOut(lab, P); const f = await free(P, '.focusShow'), paper = await P.evaluate(() => { const v = document.getElementById('viewerArea'); let k = 0; for (let y = 2; y < innerHeight; y += 6) for (let x = 6; x < innerWidth; x += 12) if (v.contains(document.elementFromPoint(x, y))) k++; return Math.round(100 * k / (Math.ceil(innerHeight / 6) * Math.ceil(innerWidth / 12))); }); lab.ok(release + ': "Show page" is not under the chip', f.free, f); lab.note(release + ': paper left on the screen, %', paper); await lab.shot(P, 'showpage-' + release); await done(lab, P); }
}
/* New look, Mark as I go on. The paper is marked; she puts question 3 right and goes on to page 2. */
export async function twoMarksOnOneQuestion(lab) {
  const P = await open(lab, { release: 'published', size: 'ipadWide' }); await K.tab(P, 'marking'); await P.click('label[for="cmToggle"]'); for (const q of [1, 2, 3, 4, 5, 6, 7, 9]) { await K.lookAt(lab, P, q); await K.answer(lab, P, q); }
  await K.mark(lab, P); await K.marked(lab, P); await lab.wait(500); await K.lookAt(lab, P, 3); await K.answer(lab, P, 3, 170); lab.plan[3] = ['correct', 2]; await K.lookAt(lab, P, 5); await lab.until(P, () => document.querySelectorAll('.cmPin').length, null, 20000); await lab.wait(500); await K.lookAt(lab, P, 3); await lab.shot(P, 'twomarks');
  const m = await P.evaluate(() => ({ asIGo: [...pages[0].wrap.querySelectorAll('.cmPin')].filter(x => x.checkVisibility()).map(x => x.title), marks: [...pages[0].wrap.querySelectorAll('.markPin')].filter(x => x.checkVisibility()).map(x => x.title || x.innerText), panel: document.getElementById('markSummary').innerText.replace(/\s+/g, ' ').slice(0, 120), cm: document.getElementById('cmStatus').textContent })); lab.note('on page 1', m); lab.ok('question 3 has one mark on the page', !(m.asIGo.some(t => /Q3 · Correct/.test(t)) && m.marks.some(t => /Q3 — not right/.test(t))), m); lab.ok('…and the panel does not say 8 / 16 beside it without a word', !/8 \/ 16/.test(m.panel) || /mark it again/i.test(m.cm), [m.panel, m.cm]); await done(lab, P);
}
theNextQuestionStaysWhereShePutIt.limit = herWritingWhileHePoints.limit = 280000; twoMarksOnOneQuestion.limit = 160000;
