/* The marks themselves: whatever shape the marker's reply takes, each question keeps its own mark. */
import { start, press, ended, again, table, Q, R, shown, score, filed, book, until, quiet, sheet, openBook } from '../mark2-help.mjs';

/* MARKS-1. Question 2 is answered on page 1; the rest of it, with nothing written there, opens page 2. */
export async function aBlankSecondHalfKeepsTheMarks(lab) {
  table(lab, { 1: [Q('1', 'wrong', '0/1'), Q('2', 'correct', '2/2', { y: 5 })], 2: [Q('', '', '0/2', { continuation: true, question: 'Show your working in the space below.' }), Q('3', 'correct', '1/1', { y: 2 })] });
  const { page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page);
  lab.ok('question 2 keeps its 2 marks', await shown(page) === '1:wrong 0/1 | 2:correct 2/2 | 3:correct 1/1', await shown(page));
  lab.ok('…and its tick stays on the page the answer is on', await page.evaluate(() => marking.items[1].atPage === 1)); quiet(lab, page);
}
/* MARKS-2. 5(a) ends page 1 and page 2 opens with 5(b), which the marker calls a continuation. */
export async function partBIsItsOwnQuestion(lab) {
  table(lab, { 1: [Q('4', 'correct', '1/1'), Q('5(a)', 'correct', '2/2', { y: 5 })], 2: [Q('5(b)', 'wrong', '0/3', { continuation: true, question: 'Hence find the number of red beads.' }), Q('6', 'correct', '1/1', { y: 2 })] });
  const { page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page);
  lab.ok('5(a) and 5(b) each have their mark', await shown(page) === '4:correct 1/1 | 5(a):correct 2/2 | 5(b):wrong 0/3 | 6:correct 1/1', await shown(page)); quiet(lab, page);
}
/* MARKS-3. Marked again, the reading writes the numbers another way. */
export async function numbersWrittenAnotherWay(lab) {
  const w = n => ({ question: 'Question ' + n + ' asks something of its own about shape ' + n + '.' });
  const t = { 1: [Q('1', 'correct', '2/2'), Q('2', 'wrong', '0/2', { y: 1 }), Q('3(a)', 'partial', '1/2', { y: 2 }), Q('4', '', '0/2', { y: 3 })] }; table(lab, t);
  const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); await until(async () => await filed(lab, kid.uid) === '2,3(a)');
  t[1] = [Q('Q1', 'correct', '2/2', w('1')), Q('Q2', 'wrong', '0/2', { y: 1, ...w('2') }), Q('Q3a', 'partial', '1/2', { y: 2, ...w('3(a)') }), Q('Q4', 'correct', '2/2', { y: 3, ...w('4') })];
  await again(lab, page, 'Mark remaining'); lab.ok('what is left is marked, and nothing is there twice', await score(page) === '5/8' && (await shown(page)).split('|').length === 4, await shown(page));
  await again(lab, page); lab.ok('all marked again: still four', (await shown(page)).split('|').length === 4, await shown(page));
  lab.ok('no question reads “QQ1”', !/QQ/.test(await lab.text(page, '#pane-marking')));
  lab.ok('…and the book still holds two', (await book(lab, kid.uid)).length === 2, await filed(lab, kid.uid)); quiet(lab, page);
}
/* MARKS-4. Section A and Section B both start at 1. */
export async function twoSectionsFromOne(lab) {
  const s = (t, words) => '<h2>Section ' + t + '</h2>' + words.map((w, i) => '<p style="margin:18px 0 90px"><b>' + (i + 1) + '.</b> ' + w + '</p>').join('');
  const A = ['AAAA Which of these is the largest number?', 'BBBB Round 4 582 to the nearest hundred.'], B = ['CCCC A baker packs 72 tarts into boxes of 3.', 'DDDD A square has sides of 4 cm.'];
  const rows = first => [Q('1', first, '0/1', { question: A[0] }), Q('2', 'correct', '1/1', { y: 1, question: A[1] }), Q('1', 'wrong', '0/3', { y: 4, question: B[0] }), Q('2', 'correct', '2/2', { y: 5, question: B[1] })], t = { 1: rows('') }; table(lab, t);
  const kid = await lab.student(), { page } = await sheet(lab, kid, { pdf: await lab.pdf([s('A', A) + s('B', B)]) }); await press(page); await ended(lab, page);
  t[1] = rows('wrong'); await again(lab, page, 'Mark remaining');
  lab.ok('all four questions keep their own marks', await shown(page) === '1:wrong 0/1 | 2:correct 1/1 | 1:wrong 0/3 | 2:correct 2/2', await shown(page));
  const b = await until(async () => { const x = await book(lab, kid.uid); return x.length === 2 && x.every(m => m.imagePath) && x; }, 20000) || await book(lab, kid.uid);
  lab.ok('both question 1s are in the book, each once', b.map(m => m.question.slice(0, 4)).sort().join() === 'AAAA,CCCC', b.map(m => m.question));
  const band = await page.evaluate(async () => { const m = mistakes.find(x => /^CCCC/.test(x.question)), src = await qbSourceFor(m), items = await qbItemsOf((await src.src(1)).page), at = QBand.locate(items, 1, { words: m.question }); return items.filter(i => i.y >= at.top && i.y <= at.bot).map(i => i.s).join(' '); });
  lab.ok('Section B’s picture is cut round Section B’s question', /CCCC/.test(band) && !/AAAA/.test(band), band); quiet(lab, page);
}
/* MARKS-10. The reply stops in the middle of question 3. */
export async function aReplyThatWasCutOff(lab) {
  const full = R([Q('1', 'correct', '1/1'), Q('2', 'correct', '1/1', { y: 1 }), Q('3', 'correct', '2/2', { y: 2 })]);
  table(lab, { 1: () => full.slice(0, full.indexOf('"studentAnswer":"my answer to 3"')), 2: [Q('4', 'correct', '1/1')] });
  const { kid, page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page, 90000);
  lab.ok('the questions it did read are marked, and question 3 is not called blank', await shown(page) === '1:correct 1/1 | 2:correct 1/1 | 4:correct 1/1', await shown(page));
  lab.ok('…the page is offered to be read again', await page.evaluate(() => marking.unread.join() === '1'), await page.evaluate(() => marking.unread));
  lab.ok('…and nothing is in the book as skipped', !(await book(lab, kid.uid)).length); quiet(lab, page);
}
aReplyThatWasCutOff.limit = 120000;
/* MARKS-11. Five boxes with one instruction and no numbers. */
export async function rowsWithNoNumber(lab) {
  table(lab, { 1: ['correct', 'wrong', 'correct', 'wrong', 'correct'].map((v, i) => Q('', v, (v === 'correct' ? 1 : 0) + '/1', { y: i, question: 'Fill in the missing number in the box.', answer: String(10 + i), studentAnswer: String(v === 'correct' ? 10 + i : 3) })) });
  const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page);
  lab.ok('five questions, 3 out of 5', await score(page) === '3/5' && (await shown(page)).split('|').length === 5, await shown(page));
  lab.ok('two are in the book', await until(async () => (await book(lab, kid.uid)).length === 2), await filed(lab, kid.uid)); quiet(lab, page);
}
/* MARKS-13. The verdict and the marks written in ways nobody asked for. */
export async function oddWaysOfWritingAMark(lab) {
  table(lab, { 1: [Q('1', 'partial', '1/1'), Q('2', 'Correct', '2 / 2', { y: 1 }), Q('3', 'incorrect', '0/2', { y: 2 }), Q('4', 'wrong', '0/2', { y: 3, studentAnswer: '(blank)' }), Q('5', 'correct', '2/2 marks', { y: 4 }), Q('6', 'partial', '½/1', { y: 5 })] });
  const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); const s = await shown(page);
  lab.ok('“nearly” is never full marks', !/1:partial 1\/1/.test(s), s); lab.ok('“incorrect” is wrong', /3:wrong/.test(s), s); lab.ok('“(blank)” is a blank', /4:blank/.test(s), s); lab.ok('“2/2 marks” and “½/1” are read', /5:correct 2\/2/.test(s) && /6:partial 0\.5\/1/.test(s), s);
  lab.ok('the wrong one is in the book', await until(async () => (await book(lab, kid.uid)).some(m => m.number === '3'))); quiet(lab, page);
}
/* MARKS-12. Zooming moves no tick off its answer. */
const pins = engine => async lab => {
  table(lab, { 1: [Q('1', 'correct', '2/2', { at: [180, 880] }), Q('2', 'wrong', '0/2', { at: [330, 100] }), Q('3', 'partial', '1/2', { at: [480, 995] }), Q('4', 'wrong', '0/1', { at: [998, 500] })] });
  const { page } = await start(lab, { pages: 1, page: { size: 'ipad', engine } }); await press(page); await ended(lab, page); await page.evaluate(() => closeBuddy());
  for (const z of [0.5, 2, 4]) { await page.evaluate(k => zoomBy(k / scale), z);
    const where = () => page.evaluate(() => [...document.querySelectorAll('g[data-mark]')].map(g => { const it = marking.items[+g.dataset.mark], s = pages[0].svg.getBoundingClientRect(), d = g.querySelector('.markPin').getBoundingClientRect(); return { n: it.number, dy: Math.round((d.top + d.bottom) / 2 - s.top - s.height * it.at.y / 1000), out: d.left < s.left - 1 || d.right > s.right + 1 }; }));
    const ok = await until(async () => { const w = await where(); return w.length === 4 && w.every(p => Math.abs(p.dy) <= 4 && !p.out); }, 5000); lab.ok(engine + ' at ' + z + ': every tick is on its answer and on the page', ok, await where()); }
  quiet(lab, page);
};
export const ticksStayPutInChrome = pins('chromium');
export const ticksStayPutInSafari = pins('webkit');
/* MARKS-16, LOOK-11, STORY-9. The report on an iPad, a phone and paper, in words a parent can read. */
export async function theReportFitsAndReadsPlainly(lab) {
  table(lab, { 1: [Q('1', 'wrong', '0/2', { topic: '', lo: 'wat-change' }), Q('2', 'correct', '2/2', { y: 1, lo: 'wat-change' }), Q('3', 'correct', '2/2', { y: 2, lo: 'wat-evap' }), Q('4', '', '0/1', { y: 3, lo: 'wat-evap' })] });
  const kid = await lab.student({ subject: 'science' }), { page } = await sheet(lab, kid, { subject: 'science', name: 'Water', page: { size: 'ipad' } }); await press(page); await ended(lab, page);
  await page.evaluate(() => openReport()); await lab.until(page, () => document.querySelector('#reportModal.open .repRow')); const t = await lab.text(page, '#reportBody');
  lab.ok('no inside name of an objective is shown', !/wat-(change|evap)/.test(t), t.slice(0, 600)); lab.ok('one mark is “1 more mark”', /\b1 more mark\b(?!s)/.test(t), t.slice(0, 300));
  for (const [w, h] of [[820, 1180], [390, 844]]) { await page.setViewportSize({ width: w, height: h }); const wide = await page.evaluate(() => [...document.querySelectorAll('#reportBody table')].map(n => { let p = n.parentElement; while (p && !/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) p = p.parentElement; return n.offsetWidth - p.clientWidth; })); lab.ok(w + ' px: no table runs off the side', wide.length && wide.every(x => x <= 2), wide); }
  const small = await page.evaluate(() => [...document.querySelectorAll('.lpGoMark')].filter(n => n.checkVisibility()).map(n => parseFloat(getComputedStyle(n).fontSize))); lab.ok('“practise” is big enough to read', small.every(x => x >= 12), small);
  await page.setViewportSize({ width: 718, height: 1000 }); await page.emulateMedia({ media: 'print' }); const right = await page.evaluate(() => Math.max(...[...document.querySelectorAll('#reportModal table')].map(n => n.getBoundingClientRect().right))); lab.ok('on A4 it is inside the paper', right <= 720, right); quiet(lab, page);
}
/* STORY-8. ↻ Practise again, then ↶ Undo. */
export async function practiseAgainCanBeUndone(lab) {
  table(lab, { 1: [Q('1', 'correct', '2/2'), Q('2', 'wrong', '0/2', { y: 1 })] }); const { id, page } = await start(lab, { pages: 1 }); let box = ''; page.on('dialog', d => { box += d.message(); d.accept().catch(() => {}); });
  await press(page); await ended(lab, page); const had = await shown(page); await page.click('#buddyFoot .btn:has-text("Practise again")');
  lab.ok('the paper is blank again', await lab.until(page, () => !annotations.length && !marking.items.length)); lab.ok('the question speaks of no keyboard', box && !/Ctrl/i.test(box), box);
  await page.click('#undoBtn'); lab.ok('Undo brings back the ink, the marks and the go it was', await page.evaluate(() => annotations.length === 1 && attempts === 1) && await shown(page) === had, await shown(page));
  await page.click('#redoBtn'); lab.ok('…and Redo clears them again', await page.evaluate(() => !annotations.length && !marking.items.length && attempts === 2)); await page.click('#undoBtn');
  lab.ok('what is saved is what is on screen', await until(async () => { const s = await lab.saved(id); return s.body.marking.items.length === 2 && s.body.annotations.length === 1; }, 15000)); quiet(lab, page);
}
/* MARKS-8, STORY-6. An English topic has no syllabus list, and still has a score: at once, from inside the paper. */
export async function everySubjectHasAScore(lab) {
  table(lab, { 1: [Q('1', 'correct', '1/1', { topic: 'Grammar: tenses' }), Q('2', 'wrong', '0/1', { y: 1, topic: 'Grammar: tenses' }), Q('3', 'correct', '2/2', { y: 2, topic: 'Comprehension' })] });
  const kid = await lab.student({ subject: 'english' }), { page } = await sheet(lab, kid, { subject: 'english', name: 'English paper' }); await press(page); await ended(lab, page); await openBook(lab, page, 1);
  const t = await lab.text(page, '#lotHost'); lab.ok('the tracker shows the paper’s 75%', /75%/.test(t), t.slice(0, 500)); quiet(lab, page);
}
