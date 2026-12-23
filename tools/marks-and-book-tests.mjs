/* 📕 THE MARKS, AND THE BOOK THAT FOLLOWS THEM: one question is one question,
   however the marker writes it, and nothing already in a book is filed twice,
   written over or un-sorted. The functions are taken out of index.html as they
   are and run on made-up papers.
   Run: node --test tools/marks-and-book-tests.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const html = readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
createRequire(import.meta.url)('../question-band.js');
const Q = globalThis.QBand;
function part(from, to) {
  const a = html.indexOf(from), b = html.indexOf(to, a + 1);
  assert.ok(a >= 0 && b > a, 'could not find ' + from);
  return html.slice(a, b);
}
const fn = name => { const at = html.search(new RegExp('\\n(async )?function ' + name + '\\(')); assert.ok(at >= 0, name); return html.slice(at, html.indexOf('\n}\n', at) + 3); };
const store = {};
const S = { console, wsMeta: { subject: 'math' }, mistakes: [], localStorage: {
  get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i], getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
vm.createContext(S);
vm.runInContext([fn('_mkStr'), part('var MARK_VERDICTS = {', '/* "Q7" for a question'), fn('markQNo'), 'var MARK_TOTAL_MAX = 100;', fn('_markPair'), fn('markCarriesOn'),
  fn('markQText'), fn('markSameQuestion'), fn('markSameWords'), fn('markAlike'), fn('markTwin'), fn('markDedupe'), fn('markPairs'), fn('markItemCopy'), fn('markKeepMarked'), fn('markSheetIs'), fn('markSheetMoved'), fn('markNewlyMarked'),
  fn('textHash'), fn('mistakeKey'), fn('mistakeKeys'), fn('markOptLabel'), fn('mistOption'), fn('mistakeFacts'), fn('mistSameAnswer'), fn('mistakePatch'), fn('mistakeCopies'), fn('mistakeIsFor'),
  part('var MIST_OWED_KEY', 'function mistOwedSoon')].join('\n'), S);
const plain = v => JSON.parse(JSON.stringify(v));
const it = (number, question, x = {}) => ({ number, question, page: 1, endPage: 1, marked: true, verdict: 'wrong', studentAnswer: 'x', answer: '', ...x });
const pairs = (a, b) => plain(S.markPairs(a, b));

test('one number, however it is written; two numbers stay two', () => {
  for (const [a, b] of [['Q1', '1'], ['1.', '1'], ['Question 3(a)', '3a'], ['3 (a) (ii)', 'Q3a(ii)'], ['Qn 12', '12'], ['第3题', '3'], ['１２', '12'], ['01', '1']]) assert.equal(S.markNumKey(a), S.markNumKey(b), a + ' and ' + b);
  for (const [a, b] of [['1', '11'], ['1.1', '11'], ['3a', '3b'], ['A1', 'B1'], ['二(1)', '二(2)']]) assert.notEqual(S.markNumKey(a), S.markNumKey(b), a + ' and ' + b);
  assert.deepEqual(['Q7', '7', '', null].map(S.markQNo), ['Q7', 'Q7', '', '']);
});

test('a verdict in other words, a blank in words, and marks in other forms', () => {
  assert.deepEqual(['Correct', 'incorrect', 'partially correct', 'almost', '错', '', 'Correct.', 'wrong!', '**partial**', 'see feedback'].map(S._markVerdict), ['correct', 'wrong', 'partial', 'partial', 'wrong', '', 'correct', 'wrong', 'partial', '']);
  for (const t of ['(blank)', 'left blank', 'Not attempted', 'no answer given', '未作答']) assert.ok(S.MARK_BLANK_ANSWER.test(t), t);
  for (const t of ['none', 'nil', '0', 'blank cheque', 'empty']) assert.ok(!S.MARK_BLANK_ANSWER.test(t), t);
  const p = (v, verdict) => { const m = S._markPair(v, verdict, true); return m && m.awarded + '/' + m.total; };
  assert.equal(p('2/2 marks', 'correct'), '2/2'); assert.equal(p('1½/3', 'partial'), '1.5/3'); assert.equal(p('2 out of 3', 'partial'), '2/3');
  assert.equal(p('1/1', 'partial'), '0.5/1', 'nearly is never full marks'); assert.equal(p('see feedback', 'correct'), null);
});

test('5(b) is not the rest of 5(a), and a row with no number is', () => {
  assert.equal(S.markCarriesOn({ number: '5(a)' }, { number: '5(b)' }), false);
  assert.equal(S.markCarriesOn({ number: '5(a)' }, { number: 'Q5a' }), true);
  assert.equal(S.markCarriesOn({ number: '5(a)' }, { number: '' }), true);
  // "5 (cont'd)" is 5; the rest of a 5(a) not answered yet may be called 5, and 5's opening words go on into 5(a).
  for (const n of ["5 (cont'd)", '5 (continued)', 'Q5 cont’d', '5 cont.']) assert.equal(S.markCarriesOn({ number: '5', marked: true }, { number: n }), true, n);
  assert.equal(S.markNumClean("16 (cont'd)"), '16');
  assert.equal(S.markCarriesOn({ number: '5(a)', marked: false }, { number: '5' }), true);
  assert.equal(S.markCarriesOn({ number: '5', marked: false }, { number: '5(a)' }), true);
  assert.equal(S.markCarriesOn({ number: '5(a)', marked: true }, { number: '5' }), false, 'its mark is not written over');
  assert.equal(S.markCarriesOn({ number: '5(a)', marked: false }, { number: '5(b)' }), false);
  assert.equal(S.markCarriesOn({ number: '1', marked: false }, { number: '11' }), false);
});

test('five boxes with one instruction are five questions; one question listed on two pages is one', () => {
  const same = 'Fill in the missing number in the box.';
  assert.equal(S.markDedupe([1, 2, 3, 4, 5].map(n => it('', same, { answer: String(n), at: { y: n * 100, x: 500 } }))).length, 5);
  assert.equal(S.markDedupe([it('4', 'Find the area of the square shown.', { page: 1, endPage: 2, answer: '16' }), it('4', 'Find the area of the square shown.', { page: 2, endPage: 2, answer: '16' })]).length, 1);
});

const A1 = it('1', 'Which of these is the largest number?', { at: { y: 100, x: 500 } }), B1 = it('1', 'A baker packs 72 tarts into boxes of 3.', { at: { y: 600, x: 500 }, verdict: 'correct' });
test('Section A and Section B both start at 1', () => {
  assert.deepEqual(pairs([A1, B1], [A1, B1]), [0, 1]);
  assert.deepEqual(pairs([B1], [A1, B1]), [-1, 0], 'a new question 1 is not taken for the old one');
  const blank = { ...A1, marked: false, verdict: '', studentAnswer: '' }, kept = S.markKeepMarked([A1, { ...B1, verdict: 'wrong' }], [blank, B1]);
  assert.deepEqual(plain(kept.map(x => x.verdict)), ['wrong', 'correct'], 'the new mark goes to A1 and B1 keeps its own');
  assert.equal(S.markNewlyMarked([A1, B1], [blank, B1]).length, 1);
  const keys = plain(S.mistakeKeys('w', [A1, B1])); assert.equal(new Set(keys).size, 2); assert.deepEqual(plain(S.mistakeKeys('w', [A1, B1])), keys, 'and the same ones every time');
});
test('one question, its wording and number read differently, is still itself', () => {
  assert.deepEqual(pairs([it('3(a)', 'Find the value of 3/4 of 24.')], [it('Q3a', 'What is three quarters of 24?')]), [0]);
  assert.deepEqual(pairs([it('3', 'Find the value of 3/4 of 24.')], [it('3', 'Find the value of 3/4 of 24.', { page: 5, endPage: 5 })]), [-1], 'never from four pages away');
});
test('an entry filed by an older version keeps the key it has', () => {
  assert.equal(S.mistakeKey('w', { page: 2, number: '7', question: 'x' }), 'w|2|7', 'a plain number gives the same key as before, so the same document');
  const old = { ...A1, id: 'm1', key: 'w|1|Q1', number: 'Q1' };
  assert.deepEqual(pairs([old], [A1]), [0], 'and one filed as "Q1" is found again');
});

const had = (x = {}) => ({ verdict: 'wrong', studentAnswer: '72 / 3 = 23', feedback: 'f', marks: '0/2', tag: '', tagWhy: '', keyed: false, answer: '24', explanation: 'e', attempt: 1, cleared: false, skipped: false, ...x });
const patch = (a, b) => plain(S.mistakePatch(a, b));
test('marking the same answers again changes nothing, sorted or not', () => {
  assert.equal(patch(had(), had()), null);
  assert.equal(patch(had({ cleared: true }), had({ feedback: 'said another way' })), null);
  assert.equal(patch(had({ cleared: true, sortedBy: 'pupil' }), had({ studentAnswer: '72 ÷ 3 = 23' })), null, 'the same answer read a little differently');
});
test('sorted, and wrong again: another answer, a new go, or sorted by the marks', () => {
  for (const [a, b] of [[had({ cleared: true }), had({ studentAnswer: '72 / 3 = 26' })], [had({ cleared: true }), had({ attempt: 2 })], [had({ cleared: true, sortedBy: 'marks' }), had()]]) assert.equal(patch(a, b).cleared, false);
});
test('skipped then answered says what was written; answered then blank keeps it', () => {
  const p = patch(had({ skipped: true, verdict: '', studentAnswer: '', answer: '' }), had()); assert.equal(p.skipped, false); assert.equal(p.studentAnswer, '72 / 3 = 23'); assert.equal(p.answer, '24');
  assert.equal(patch(had(), had({ skipped: true, verdict: '', studentAnswer: '' })), null);
  assert.equal(patch(had(), had({ studentAnswer: '(left blank)' })), null);
  assert.ok(!('answer' in patch(had(), had({ answer: '', studentAnswer: '5' }))), 'an answer it had is never written over with nothing');
});
const opts = [['1', 'iron nail'], ['2', 'steel spoon'], ['3', 'cobalt bar']].map(([label, text]) => ({ label, text })), mcq = (option, answer, x = {}) => had({ type: 'mcq', options: opts, option, answer, studentAnswer: '(1)', ...x });
test('the right option, the options and the topic follow the marks, sorted or not', () => {
  assert.deepEqual(patch(mcq('2', '(2) steel spoon'), mcq('3', '(3) cobalt bar')), { answer: '(3) cobalt bar', option: '3' });
  assert.deepEqual(patch(mcq('2', '(3) cobalt bar'), mcq('', '(3) cobalt bar')), { option: '3' }, 'one that was left behind is put right');
  assert.deepEqual(patch(mcq('2', '(2) steel spoon', { cleared: true, sortedBy: 'pupil' }), mcq('3', '(3) cobalt bar')), { answer: '(3) cobalt bar', option: '3' }, 'and stays sorted');
  assert.deepEqual(patch(had({ type: 'open', options: [] }), mcq('3', '(3) cobalt bar', { studentAnswer: had().studentAnswer })), { answer: '(3) cobalt bar', options: opts, type: 'mcq', option: '3' });
  assert.deepEqual(patch(had({ topic: 'Vocabulary', lo: 'x', sylTopic: 'y' }), had({ topic: 'Synonyms' })), { topic: 'Synonyms', lo: '', sylTopic: '' });
  assert.equal(patch(had({ topic: 'Vocabulary' }), had()), null, 'a reading with no topic leaves the one it had');
  assert.deepEqual(patch(had({ topic: 'A' }), had({ topic: 'B', studentAnswer: '(left blank)', explanation: 'Look first at…' })), { topic: 'B' }, 'a blank says nothing of the answer');
  for (const [option, answer, right] of [['2', '(3) cobalt bar', '3'], ['(3)', '(3) cobalt bar', '(3)'], ['2', 'cobalt bar', '2'], ['2', '(7) none', '2'], ['', '（1）', '1']]) assert.equal(S.mistOption(mcq(option, answer)), right, option + ' ' + answer);
  assert.equal(S.mistOption({ type: 'open', option: '', answer: '(3) x', options: [] }), '');
});
test('taken out by the child, it stays out until a new go at the paper gets it wrong', () => {
  const out = had({ removed: true, cleared: true, sortedBy: 'pupil', key: 'k1' });
  assert.equal(patch(out, had()), null); assert.equal(patch(out, had({ studentAnswer: '9', answer: '25' })), null, 'however it is read');
  assert.equal(patch(out, had({ attempt: 2, skipped: true, verdict: '', studentAnswer: '' })), null, 'a blank is not wrong');
  const back = patch(out, had({ attempt: 2, blocks: [], createdAt: 'now', key: 'k2' })); assert.deepEqual([back.removed, back.cleared, back.attempt, back.createdAt, back.key, back.sortedBy], [false, false, 2, 'now', 'k1', '']);
  assert.equal(patch(had({ removed: true, cleared: true, skipped: true, studentAnswer: '' }), had()).removed, false, 'one that was only skipped, and is now answered wrongly');
  assert.deepEqual(patch(had(), had({ attempt: 2 })), { attempt: 2 }, 'the go it was last wrong on is kept, so removing it now means this one');
});
test('a book that holds a question twice has both sorted, and never another section’s', () => {
  const rows = [A1, { ...A1, id: 'copy' }]; assert.equal(S.mistakeCopies(rows, [0], [A1], 0).length, 1);
  assert.equal(S.mistakeCopies([A1, B1], [0, -1], [A1, B1], 0).length, 0);
});

test('whose mistake it is', () => {
  const caius = { name: 'Caius', level: 'P5' }, mei = { name: 'Mei', level: 'P3' }, names = ['Caius', 'Mei'], own = { big: true, small: true };
  const mine = (m, st) => S.mistakeIsFor(m, st, ['math', 'science'], st === caius ? { big: true } : { small: true }, own, names);
  assert.deepEqual([mine({ docId: 'big', child: 'Mei', level: 'P5' }, caius), mine({ docId: 'big', child: 'Mei', level: 'P5' }, mei)], [false, true], 'its own word first');
  assert.deepEqual([mine({ docId: 'small', level: 'P3' }, caius), mine({ docId: 'small', level: 'P3' }, mei)], [false, true], 'then the paper');
  assert.deepEqual([mine({ docId: 'gone', level: 'P5', subject: 'math' }, caius), mine({ docId: 'gone', level: 'P5', subject: 'math' }, mei)], [true, false], 'then the level');
  // It went by the level (true for Caius), and in January the level is the sibling's: nobody's now, so the book shows it to all of them, as the shelf does the paper.
  assert.deepEqual([mine({ docId: 'gone', child: 'Renamed', level: 'P5' }, caius), mine({ docId: 'gone', child: 'Renamed', level: 'P5' }, mei)], [false, false], 'a name nobody has now is nobody’s alone');
  assert.equal(mine({ docId: 'big', child: 'Renamed', level: 'P5' }, caius), true, '…while its paper is there the paper says');
  assert.deepEqual([mine({ docId: 'big', children: ['Caius', 'Mei'], level: 'P5' }, caius), mine({ docId: 'big', children: ['Caius', 'Mei'], level: 'P5' }, mei)], [true, true], 'kept for both');
  assert.deepEqual([mine({ children: ['Mei', 'Left'], level: 'P5' }, caius), mine({ children: ['Mei', 'Left'], level: 'P5' }, mei)], [false, false], 'one of them is gone: everybody’s');
});

test('what the book is owed: one per go at a paper, oldest first, crossed off by itself', () => {
  const sheet = (docId, attempt, runAt) => ({ uid: 'u1', docId, attempt, runAt, items: [A1] });
  S.mistOwe(sheet('w', 2, 20)); S.mistOwe(sheet('w', 1, 10)); S.mistOwe({ ...sheet('w', 1, 5), uid: 'u2' });
  assert.deepEqual(plain(S.mistOwedList('u1').map(s => s.runAt)), [10, 20], 'a second go does not write over a first that was never filed');
  vm.runInContext('_mistOwed = {};', S); assert.equal(S.mistOwedList('u1').length, 2, 'a closed tab loses nothing');
  S.mistOwe(sheet('w', 2, 30)); S.mistOweDone(sheet('w', 2, 20)); assert.deepEqual(plain(S.mistOwedList('u1').map(s => s.runAt)), [10, 30], 'a newer marking is still owed when the older one lands');
  S.mistOweDone(sheet('w', 2, 30)); S.mistOweDone(sheet('w', 1, 10)); assert.equal(S.mistOwedList('u1').length, 0); assert.equal(S.mistOwedList('u2').length, 1);
});

test('the picture is cut round the question whose words these are', () => {
  const line = (y, s) => [{ x: 0.08, y, w: 0.02, h: 0.012, s: s.split(' ')[0] }, { x: 0.12, y, w: 0.5, h: 0.012, s: s.split(' ').slice(1).join(' ') }];
  const page = [...line(0.1, '1. Which of these is the largest number?'), ...line(0.3, '2. Round this to the nearest hundred.'), ...line(0.5, '1. A baker packs 72 tarts into boxes of 3.'), ...line(0.7, '2. A square has sides of 4 cm.')];
  const a = Q.locate(page, 1, { words: A1.question }), b = Q.locate(page, 1, { words: B1.question });
  assert.ok(a.top < 0.1 && a.bot < 0.31, JSON.stringify(a)); assert.ok(b.top > 0.4 && b.bot > 0.5 && b.bot < 0.71, JSON.stringify(b));
});
