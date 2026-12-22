import { start, press, choose, ended, said, marks, until, paper, ink, KEY } from '../help-marking.mjs';
import { book, openBook, btn } from '../practice-help.mjs';
const quiet = (lab, page) => lab.ok('no script errors', !page.errors.filter(e => !/dropbox/.test(e)).length, page.errors);
/* one row of a reply */
const Q = (number, verdict, mk, x = {}) => ({ continuation: false, number, page: 1, type: 'open', question: 'Question ' + number + ' asks something of its own about shape ' + number + '.', options: [], option: '', answer: '24 beads', explanation: 'Because 72 divided by 3 is 24.', studentAnswer: verdict ? 'my answer to ' + number : '', verdict, marks: mk, at: [200 + 100 * (x.y || 0), 600], feedback: verdict ? 'A word about ' + number + '.' : '', tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: 'Divide', ...x });
const R = rows => JSON.stringify({ questions: rows });
const table = (lab, t) => marks(lab, p => typeof t[p] === 'function' ? t[p]() : typeof t[p] === 'string' ? t[p] : R(t[p] || []));
const shown = page => page.evaluate(() => marking.items.map(i => [i.number, i.page, i.endPage, i.marked ? i.verdict : 'blank', i.marks]));
const line = page => page.evaluate(() => ({ score: document.querySelector('.scoreLine')?.innerText, tally: [...document.querySelectorAll('.tallyBox')].map(b => b.innerText.replace(/\s+/g, ' ')).join(' | '), nudge: document.querySelector('#markSummary .buddyNudge')?.innerText }));
const usage = async (lab, uid) => (await lab.db.collection('studentProfiles').doc(uid).get()).data()?.tutorUsage || {};

/* the whole paper, awkward shapes, added up by hand */
export async function addUpByHand(lab) {
  table(lab, {
    1: () => 'Here is the marking:\n```json\n' + R([Q('1', 'correct', '2/2'), Q('2', 'wrong', '1/2', { y: 1 }), Q('3', 'partial', '1.5/3', { y: 2 }), Q('4', 'correct', '0/1', { y: 3 })]) + '\n```\nHope this helps!',
    2: [Q('5(a)(i)', 'correct', '1/1', { topic: 'Fractions' }), Q('5(a)(ii)', 'partial', '2/2', { y: 1, topic: 'Fractions' }), Q('5(b)', '', '0/2', { y: 2, topic: 'Fractions', studentAnswer: '' })],
    3: [Q('6', 'wrong', '0/4', { topic: 'fractions.' }), Q('7', '', '0/3', { y: 1, topic: 'Angles' }), Q('8', '', '0/2', { y: 2, topic: 'Angles' })] });
  const { kid, id, page } = await start(lab, { pages: 3 }); await press(page); await ended(lab, page);
  // by hand: 1:2/2 2:0/2 3:1.5/3 4:1/1 5ai:1/1 5aii:1/2 5b:-/2 6:0/4 7:-/3 8:-/2 → got 6.5, attempted 15, blank 7, total 22; right 3, partial 2, wrong 2, blank 3
  lab.note('items', await shown(page)); const l = await line(page); lab.note(l);
  lab.ok('score line 6.5 / 15, 7 more', /6\.5 \/ 15/.test(l.score) && /\b7 more/.test(l.score), l);
  lab.ok('tally 3 2 2 3', l.tally === '3 ✅ right | 2 🟡 nearly | 2 ❌ to redo | 3 ○ blank', l.tally); await lab.shot(page, 'marked');
  await page.click('.markTools .btnPrimary'); await lab.until(page, () => document.querySelector('#reportModal.open .repRow'));
  const rep = await page.evaluate(() => ({ big: document.querySelector('.repBig').innerText, sub: document.querySelector('.repBigSub').innerText, counts: document.querySelector('.repCounts').innerText.replace(/\s+/g, ' '), diag: [...document.querySelectorAll('.diagTable tbody tr')].map(r => [...r.cells].map(c => c.innerText.replace(/\s+/g, ' ')).join(' | ')), rows: [...document.querySelectorAll('.repTable:not(.diagTable) tbody tr')].map(r => [r.cells[0].innerText, r.cells[4].innerText, r.cells[5].innerText].join(' ')), revise: [...document.querySelectorAll('.repTopicCard')].map(c => c.innerText.replace(/\s+/g, ' ')) , text: reportAsText() }));
  lab.note(rep.big, rep.sub, rep.counts); rep.diag.forEach(d => lab.note('diag', d)); rep.rows.forEach(d => lab.note('row', d)); rep.revise.forEach(d => lab.note('rev', d)); lab.note(rep.text);
  lab.ok('report big', rep.big === '6.5 / 15', rep.big); lab.ok('43%', /43%/.test(rep.sub), rep.sub); lab.ok('table foot is 6.5/22', rep.rows.at(-1).includes('6.5/22'), rep.rows.at(-1));
  await lab.shot(page, 'report'); await page.evaluate(() => { const b = document.querySelector('#reportModal .modalCard, #reportModal .modal'); (b || document.getElementById('reportBody')).scrollTop = 700; document.getElementById('reportBody').scrollTop = 700; }); await lab.shot(page, 'report2'); await page.evaluate(() => closeReport());
  const d = await until(async () => { const s = await lab.saved(id); return s.score?.attempted === 7 && s; });
  lab.ok('saved score 3 of 7', d && d.score.correct === 3, d && d.score);
  const sum = k => (d.diagnostic?.rows || []).reduce((n, r) => n + r[k], 0);
  lab.ok('saved diagnostic adds up', sum('got') === 6.5 && sum('att') === 15 && sum('tot') === 22 && sum('q') === 10 && sum('blank') === 3, d.diagnostic);
  const b = await until(async () => { const x = await book(lab, kid.uid); return x.length >= 5 && x; }, 20000) || await book(lab, kid.uid); await lab.wait(1000);
  lab.note('book', b.map(m => m.number + ':' + (m.skipped ? 'skipped' : m.verdict) + ' p' + m.page + ' ' + m.marks).sort());
  lab.ok('book = 2,3,5aii,6 and the one gone past (5b)', (await book(lab, kid.uid)).map(m => m.number).sort().join() === ['2', '3', '5(a)(ii)', '5(b)', '6'].sort().join());
  await lab.wait(6500); const u = await usage(lab, kid.uid); lab.note('usage', u);
  lab.ok('usage agrees', u.questions === 10 && u.correct === 3 && u.partial === 2 && u.wrong === 2 && u.blank === 3 && u.awarded === 6.5 && u.total === 15 && u.marked === 1, u);
  await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(600); lab.note('card', await page.evaluate(() => document.querySelector('.wsCard')?.innerText.replace(/\s+/g, ' ')));
  await lab.shot(page, 'home'); quiet(lab, page);
}
/* A question answered on page 1; the rest of it, with nothing written, is the top of page 2. */
export async function theBlankHalfOverThePage(lab) {
  table(lab, { 1: [Q('1', 'wrong', '0/1'), Q('2', 'correct', '2/2', { y: 5 })],
    2: [{ ...Q('', '', '0/2', { studentAnswer: '', question: 'Show your working in the space below.' }), continuation: true }, Q('3', 'correct', '1/1', { y: 2 })] });
  const { page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page);
  const s = await shown(page), l = await line(page); lab.note(s, l);
  lab.ok('question 2 is still 2/2', s[1][4] === '2/2', s); lab.ok('3 out of 4 marks', /^3 \/ 4/.test(l.score), l.score);
  lab.note('pin of Q2', await page.evaluate(() => marking.items[1].atPage + ' ' + JSON.stringify(marking.items[1].at))); lab.ok('its tick stands on page 1, where the answer is', await page.evaluate(() => marking.items[1].atPage === 1)); await lab.shot(page, 'blank-half'); quiet(lab, page);
}
/* 5(a) ends page 1; the top of page 2 is 5(b), which the marker calls a continuation of question 5. */
export async function partBCalledAContinuation(lab) {
  table(lab, { 1: [Q('4', 'correct', '1/1'), Q('5(a)', 'correct', '2/2', { y: 5 })],
    2: [{ ...Q('5(b)', 'wrong', '0/3', { question: 'Hence find the number of red beads.' }), continuation: true }, Q('6', 'correct', '1/1', { y: 2 })] });
  const { kid, page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page);
  const s = await shown(page), l = await line(page); lab.note(s, l);
  lab.ok('four questions', s.length === 4, s); lab.ok('4 out of 7 marks', /^4 \/ 7/.test(l.score), l.score); lab.note((await book(lab, kid.uid)).map(m => m.number + ' ' + m.question)); await lab.shot(page, 'part-b'); quiet(lab, page);
}
/* Mark what is left: the second reading writes the numbers another way. */
export async function markRemainingOtherNumbers(lab) {
  let turn = 1;
  marks(lab, () => turn === 1 ? R([Q('1', 'correct', '2/2'), Q('2', 'wrong', '0/2', { y: 1 }), Q('3(a)', 'partial', '1/2', { y: 2 }), Q('4', '', '0/2', { y: 3 })])
    : R([Q('Q1', 'correct', '2/2', { question: 'Question 1 asks something of its own about shape 1.' }), Q('Q2', 'wrong', '0/2', { y: 1, question: 'Question 2 asks something of its own about shape 2.' }), Q('Q3a', 'partial', '1/2', { y: 2, question: 'Question 3(a) asks something of its own about shape 3(a).' }), Q('Q4', 'correct', '2/2', { y: 3, question: 'Question 4 asks something of its own about shape 4.' })]));
  const { kid, id, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); lab.note('first', await shown(page));
  await until(async () => (await book(lab, kid.uid)).length === 2);
  turn = 2; await lab.write(page, 1, [[60, 600], [200, 605], [300, 600]]); await choose(page, 'Mark remaining'); await lab.until(page, () => marking.running); await ended(lab, page);
  const s = await shown(page), l = await line(page); lab.note('second', s, l); await lab.shot(page, 'remaining'); 
  lab.ok('still four questions', s.length === 4, s.map(x => x[0])); lab.ok('5 out of 8', /^5 \/ 8/.test(l.score), l.score);
  // …and a full remark: is the book filed twice?
  await choose(page, 'Remark all'); await lab.until(page, () => marking.running); await ended(lab, page); lab.note('remark all', await shown(page)); await lab.wait(1500);
  const b = await book(lab, kid.uid); lab.ok('two mistakes in the book, not four', b.length === 2, b.map(m => m.number)); quiet(lab, page);
}
/* Gone past, then answered wrongly / rightly: what does the book say? */
export async function skippedThenAnswered(lab) {
  let turn = 1;
  marks(lab, () => turn === 1 ? R([Q('1', '', '0/2', { answer: '', explanation: 'Think about sharing equally.' }), Q('2', '', '0/2', { y: 1, answer: '', explanation: 'Start with the total.' }), Q('3', 'correct', '2/2', { y: 2 })])
    : R([Q('1', 'wrong', '0/2', { studentAnswer: '72 / 3 = 23' }), Q('2', 'correct', '2/2', { y: 1 }), Q('3', 'correct', '2/2', { y: 2 })]));
  const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page);
  await until(async () => (await book(lab, kid.uid)).length === 2); lab.note((await book(lab, kid.uid)).map(m => [m.number, m.skipped, m.answer, m.explanation]));
  turn = 2; await lab.write(page, 1, [[60, 600], [200, 605], [300, 600]]); await choose(page, 'Mark remaining'); await lab.until(page, () => marking.running); await ended(lab, page); await lab.wait(1200);
  lab.note('marked', await shown(page)); const b = await book(lab, kid.uid), one = b.find(m => m.number === '1'), two = b.find(m => m.number === '2');
  lab.ok('question 1 now says what was written, not "skipped"', !one.skipped && one.studentAnswer === '72 / 3 = 23' && one.verdict === 'wrong', [one.skipped, one.studentAnswer, one.verdict, one.answer, one.explanation]);
  lab.ok('question 2, done and right, is not left to redo', !two || two.cleared, two && [two.skipped, two.cleared]);
  await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await openBook(lab, page, 1); await lab.wait(500); await lab.shot(page, 'book-skipped', { full: true }); quiet(lab, page);
}
/* The page is marked wrongly, the child taps it to be read again and it comes back right. */
export async function reReadPutsItRight(lab) {
  let turn = 1; marks(lab, () => R([Q('1', turn === 1 ? 'wrong' : 'correct', turn === 1 ? '0/2' : '2/2'), Q('2', turn === 1 ? 'correct' : 'partial', turn === 1 ? '2/2' : '1/2', { y: 1 })]));
  const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid)).length === 1);
  turn = 2; await page.click('.markPage'); await lab.until(page, () => marking.running); await ended(lab, page); await lab.wait(1200); lab.note(await shown(page));
  const b = await book(lab, kid.uid); lab.note(b.map(m => [m.number, m.verdict, m.cleared])); lab.ok('question 1, right after all, is not in the book to redo', !b.find(m => m.number === '1' && !m.cleared)); quiet(lab, page);
}
/* Section A and Section B on one page, both numbered from 1. */
export async function twoQuestionOnesOnAPage(lab) {
  table(lab, { 1: [Q('1', 'wrong', '0/1', { question: 'Section A. Which number is the largest of these four?' }), Q('2', 'correct', '1/1', { y: 1 }), Q('1', 'wrong', '0/2', { y: 4, question: 'Section B. A baker had 72 tarts and packed them into boxes of 3.' }), Q('2', 'correct', '2/2', { y: 5, question: 'Section B. Find the area of the square whose side is 4 cm.' })] });
  const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); await lab.wait(1500);
  const s = await shown(page); lab.note(s, await line(page)); const b = await book(lab, kid.uid); lab.ok('both are in the mistake book', b.length === 2, b.map(m => m.question)); quiet(lab, page);
}
