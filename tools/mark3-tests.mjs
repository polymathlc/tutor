/* ✅ ROUND 3 OF TESTING: the answer sheet, the passage on the page before, verdicts
   that were lost, and topics in Chinese. The functions are taken out of index.html
   as they are and run on made-up papers.
   Run: node --test tools/mark3-tests.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const LP = createRequire(import.meta.url)('../lo-practice.js');
const fn = name => { const at = html.search(new RegExp('\\n(async )?function ' + name + '\\(')); assert.ok(at >= 0, name); return html.slice(at, html.indexOf('\n}\n', at) + 3); };
const part = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const S = { console, MistakeRule: createRequire(import.meta.url)('../mistake-rule.js'), wsMeta: { subject: 'math' }, wsEpoch: 1, wsKey: null, order: [1, 2, 3, 4], studentPages: () => S.order.map(num => ({ num })) };
vm.createContext(S);
vm.runInContext([fn('_mkStr'), part('var MARK_VERDICTS = {', 'function _markNewItem('), fn('_markNewItem'), fn('markGapOf'), fn('markKeyedOf'), fn('markCarriesOn'), fn('_markFoldRows'),
  fn('markQText'), fn('markSameQuestion'), fn('markSameWords'), fn('markTwin'), fn('markDedupe'), fn('markItemCopy'), fn('markAssemble'), part('var MARK_SHEET_WORDS', 'function markSheetAnswer('), fn('markSheetAnswer'),
  part('var MARK_REF_CHARS', 'async function markRefsReady'), fn('markRefFor'), fn('markRefBlock'), fn('markDropReferred'), fn('markRemainingPages'), fn('markWidenPages'), part('function markPairs(', 'var _markBlanksWrong'), fn('markApplyBlanks'), fn('markBlankWrongText'), fn('markAlike'), fn('owedNews'), fn('sameData')].join('\n'), S);
const plain = v => JSON.parse(JSON.stringify(v));
const opts = n => [1, 2, 3, 4].map(i => ({ label: String(i), text: 'thing ' + n + i }));
const mcq = (n, x = {}) => ({ number: String(n), type: 'mcq', question: 'Which of these is right for number ' + n + '?', options: opts(n), option: '2', answer: '(2) thing ' + n + '2', explanation: 'Because.', studentAnswer: '', verdict: '', marks: '0/2', at: [100 * n, 900], ...x });
const oas = (n, said, x = {}) => ({ number: String(n), type: 'mcq', question: 'Answer sheet', options: [], option: '', answer: '', explanation: '', studentAnswer: said ? '(' + said + ')' : '', verdict: '', marks: '0/1', at: [50 * n, 300], feedback: '', ...x });
const put = (pages, how = { final: true }) => plain(S.markAssemble(Object.keys(pages).map(Number), Object.fromEntries(Object.entries(pages).map(([k, rows]) => [k, { rows, complete: true }])), {}, null, how));
const say = items => items.map(i => i.number + ':' + (i.marked ? i.verdict || 'unsure' : 'blank') + ' ' + i.marks).join(' | ');

test('answers shaded on an answer sheet go to their questions, and are marked against them', () => {
  const out = put({ 1: [mcq(1), mcq(2), mcq(3)], 2: [oas(1, 2), oas(2, 4), oas(3)] });
  assert.equal(say(out), '1:correct 2/2 | 2:wrong 0/2 | 3:blank 0/2');
  assert.deepEqual(out.map(i => [i.page, i.sheet]), [[1, 2], [1, 2], [1, 2]]);
  assert.equal(out[1].studentAnswer, '(4)'); assert.match(out[1].feedback, /shaded \(4\)/); assert.equal(out[0].at.y, 100, 'the tick stays beside the question');
});
test('…in the marker’s own words too, when the whole page is an answer sheet', () => {
  const loose = [1, 2, 3].map(n => oas(n, 2, { question: 'Question ' + n, verdict: 'correct', marks: '1/1' }));
  assert.equal(say(put({ 1: [mcq(1), mcq(2), mcq(3)], 2: loose })), '1:correct 2/2 | 2:correct 2/2 | 3:correct 2/2');
  assert.equal(say(put({ 1: [mcq(1)], 2: [oas(1, 2, { question: 'Question 1 on the Optical Answer Sheet', verdict: 'correct', marks: '1/1' })] })), '1:correct 2/2');
});
test('the paper’s key decides where the marker had it, and without either nothing is guessed', () => {
  S.wsKey = { rows: [{ number: '1' }] };
  const bare = { option: '', answer: '', explanation: 'Look at the ones.' };
  const out = put({ 1: [mcq(1, bare), mcq(2, bare)], 2: [oas(1, 3, { keyed: true, option: '3', verdict: 'correct', marks: '1/1' }), oas(2, 1)] }); S.wsKey = null;
  assert.equal(say(out), '1:correct 2/2 | 2:unsure 0/2'); assert.equal(out[0].answer, '(3) thing 13');
});
test('two real questions are never made into one', () => {
  // Section A and Section B both have a 1: whose is it?
  assert.equal(put({ 1: [mcq(1)], 2: [mcq(1, { question: 'Another section asks something else altogether here.' })], 3: [oas(1, 2)] }).length, 3);
  // A written question 1, and an MCQ on a page of others that merely lost its options.
  assert.equal(put({ 1: [{ ...mcq(1), type: 'open', options: [] }], 2: [oas(1, 2)] }).length, 2);
  assert.equal(put({ 1: [mcq(1), mcq(2), mcq(3)], 2: [1, 2, 3].map(n => mcq(n, { options: [], question: 'A baker packs ' + n * 24 + ' tarts into boxes. How many boxes?', studentAnswer: '(2)', verdict: 'correct', marks: '1/1' })) }).length, 6);
  // Two short rows are no answer sheet.
  assert.equal(put({ 1: [mcq(1), mcq(2)], 2: [oas(1, 2, { question: 'Question 1' }), oas(2, 2, { question: 'Question 2' })] }).length, 4);
  // Answered where it is printed: that stands, and it is there once.
  assert.equal(say(put({ 1: [mcq(1, { studentAnswer: '(2)', verdict: 'correct', marks: '2/2' })], 2: [oas(1, 4)] })), '1:correct 2/2');
});
test('an answer sheet read before its questions is held, not filed', () => {
  assert.equal(put({ 1: [oas(1, 2)] }, {}).length, 0); assert.equal(say(put({ 1: [oas(1, 2)] })), '1:unsure 0/1');
  assert.equal(say(put({ 1: [oas(1, 2)], 2: [mcq(1)] })), '1:correct 2/2', 'the sheet may come first');
});
test('the question and its answer sheet are read together again', () => {
  const items = put({ 1: [mcq(1)], 2: [mcq(5, { studentAnswer: '(2)', verdict: 'correct', marks: '2/2' })], 3: [oas(1, 2)] });
  assert.deepEqual(plain(S.markRemainingPages(items, [], [1, 2, 3])), [], 'nothing is left to mark');
  assert.deepEqual(plain(S.markWidenPages([1], items, [1, 2, 3])), [1, 3]); assert.deepEqual(plain(S.markWidenPages([3], items, [1, 2, 3])), [1, 3]); assert.deepEqual(plain(S.markWidenPages([2], items, [1, 2, 3])), [2]);
  assert.deepEqual(plain(S.markRemainingPages(put({ 1: [mcq(1)], 2: [oas(1)] }), [], [1, 2])), [1, 2]);
});

test('the question’s page is read after its answer sheet was marked by the key: one question, once', () => {
  S.wsKey = { rows: [{ number: '1' }] };
  const bare = { option: '', answer: '', explanation: 'Look at the ones.' }, row = (n, said, verdict) => oas(n, said, { keyed: true, option: '3', verdict, marks: verdict === 'correct' ? '1/1' : '0/1' });
  const first = put({ 2: [row(1, 3, 'correct'), row(2, 1, 'wrong'), oas(3), oas(4)] }), page = { 1: { rows: [mcq(1, bare), mcq(2, bare), mcq(3, bare), mcq(4, bare)], complete: true } };
  const joined = plain(S.markAssemble([1, 2], page, { 2: first }, null, { final: true })), kept = plain(S.markKeepMarked(joined, first));
  assert.equal(say(kept), '1:correct 2/2 | 2:wrong 0/2 | 3:blank 0/2 | 4:blank 0/2');
  assert.deepEqual(plain(S.markNewlyMarked(kept, first)), [], 'marked and counted before'); assert.deepEqual(plain(S.markSheetMoved(first, kept)).map(x => x.number), ['1', '2', '3', '4']);
  const later = plain(S.markAssemble([1, 2], { ...page, 2: { rows: [row(1, 3, 'correct'), row(2, 1, 'wrong'), row(3, 3, 'correct'), oas(4)], complete: true } }, {}, null, { final: true }));
  assert.deepEqual(plain(S.markNewlyMarked(plain(S.markKeepMarked(later, first)), first)).map(x => x.number), ['3']);
  // Exam conditions: a blank oval is a blank at its question too, and comes off with the box.
  const exam = plain(S.markApplyBlanks(S.markAssemble([1, 2], page, { 2: S.markApplyBlanks(first, true) }, null, { final: true }), true)); S.wsKey = null;
  assert.equal(exam[2].blankWrong, true); assert.equal(say(plain(S.markApplyBlanks(exam, false))), '1:correct 2/2 | 2:wrong 0/2 | 3:blank 0/2 | 4:blank 0/2');
  assert.deepEqual(plain(S.markNewlyMarked(exam, exam)), [], 'a blank that is still blank is not newly marked');
});
test('an answer sheet in the marker’s own words waits for its questions too', () => {
  const loose = [1, 2, 3].map(n => oas(n, 2, { question: 'Question ' + n, verdict: 'wrong', marks: '0/1' }));
  assert.equal(put({ 2: loose }, {}).length, 0); assert.equal(put({ 2: loose }).length, 3);
});
test('two ovals shaded are not the first of them', () => {
  for (const two of ['(1) and (2)', '(2), (4)', '2 & 3', '(2)(3)']) assert.equal(say(put({ 1: [mcq(1)], 2: [oas(1, 0, { studentAnswer: two })] })), '1:unsure 0/2', two);
  for (const one of ['(2)', '2', '2.', '(2) 4', '(2) 2/3']) assert.equal(say(put({ 1: [mcq(1)], 2: [oas(1, 0, { studentAnswer: one })] })), '1:correct 2/2', one);
});

test('a mark says the verdict when the verdict cannot be read; unclear is neither', () => {
  const f = (studentAnswer, verdict, marks) => { const x = S._markFields({ studentAnswer, verdict, marks }); return x.verdict + ' ' + x.marks; };
  assert.equal(f('24', '', '2/2'), 'correct 2/2'); assert.equal(f('24', 'see feedback', '0/2'), 'wrong 0/2'); assert.equal(f('24', '', '1/2'), 'partial 1/2'); assert.equal(f('24', 'Correct.', '1/1'), 'correct 1/1');
  assert.equal(f('unclear', '', '0/2'), ' 0/2'); assert.equal(f('(illegible)', '', '2/2'), ' 0/2'); assert.equal(f('unclear', 'wrong', '0/2'), 'wrong 0/2'); assert.equal(f('unclear water', '', '0/2'), 'wrong 0/2'); assert.equal(f('24', '', ''), ' ');
  assert.equal(S.markUnsure({ marked: true, verdict: '', marks: '0/2' }), true); assert.equal(S.markUnsure({ marked: true, verdict: '', marks: '2/2' }), false, 'an old paper keeps what it had'); assert.equal(S.markUnsure({ marked: false, verdict: '' }), false);
});

test('which page’s words go with a page', () => {
  const r = (num, words, order = [1, 2, 3, 4]) => plain(S.markRefPages(num, order, words));
  const story = 'Read the passage below. Mei Ling kept a zebrafish in a jar by the window.', sums = '12. Find the area of the square. 13. What is 3/4 of 24?';
  assert.deepEqual(r(2, { 1: story, 2: '1. What did Mei Ling keep in the jar?' }), [1]);
  assert.deepEqual(r(3, { 1: story, 2: '1. What did she keep there, do you think?', 3: '5. In line 4 of the passage, what does it mean?' }), [1, 2]);
  assert.deepEqual(r(2, { 1: sums, 2: sums }), [], 'sums go alone'); assert.deepEqual(r(1, { 1: story }), []);
  assert.deepEqual(r(2, { 1: 'Study the graph below and answer questions 5 and 6. It shows sales.', 2: '5. In which month were most sold?' }), [1]);
  assert.deepEqual(r(4, { 1: 'Notice: the swimming complex opens at 8 a.m.', 3: sums, 4: 'Refer to the notice on page 1.' }), [1, 3]);
  assert.deepEqual(r(2, { 1: '阅读短文，然后回答问题。小明每天早上六点起床，然后跑步去学校。', 2: '1. 小明几点起床？' }), [1]);
  assert.deepEqual(r(2, { 1: '阅 读 短 文 ， 然 后 回 答 问 题 。 小 明 每 天 早 上 跑 步 去 学 校 。', 2: '1. 小明几点起床？' }), [1]); assert.deepEqual(r(2, { 1: 'Read  the\nstory. Mei Ling kept a zebrafish.', 2: '1. What was it?' }), [1]);
  assert.deepEqual(r(2, { 1: '', 2: 'In the passage, why did she cry?' }), [], 'a scan has no words'); assert.deepEqual(r(3, { 1: sums, 2: story, 3: 'the passage' }, [1, 3]), [1], 'a page that is not the student’s is not named');
});
test('the words are for reference: a question listed from them is dropped, and no other', () => {
  S._markWords = { epoch: 1, by: { 1: 'Read the passage. 1. Why did the zebrafish swim away from Mei Ling? Fill in each blank with one word.', 2: '2. What did Mei Ling keep in the jar? Fill in each blank with one word.' } };
  const block = S.markRefBlock(2); assert.match(block, /zebrafish swim/); assert.match(block, /REFERENCE ONLY/); assert.match(block, /NEVER list/); assert.equal(S.markRefBlock(1), '');
  const row = question => ({ question });
  assert.deepEqual(plain(S.markDropReferred([row('Why did the zebrafish swim away from Mei Ling?'), row('What did Mei Ling keep in the jar?'), row('Fill in each blank with one word.'), row('Say what you think.'), row('')], 2)).map(x => x.question),
    ['What did Mei Ling keep in the jar?', 'Fill in each blank with one word.', 'Say what you think.', '']);
  // The rest of a question that began there, and an answer written here to one, are the student's work.
  const told = { number: '1', question: 'Why did the zebrafish swim away from Mei Ling?' };
  assert.equal(S.markDropReferred([{ ...told, continuation: true }], 2).length, 1); assert.equal(S.markDropReferred([{ ...told, studentAnswer: 'It was scared.', verdict: 'correct' }], 2).length, 1);
  const both = say(put({ 1: [{ ...told, type: 'open', marks: '0/2' }], 2: S.markDropReferred([{ ...told, studentAnswer: 'It was scared.', verdict: 'correct', marks: '2/2' }], 2) })); assert.equal(both, '1:correct 2/2');
  S._markWords.by[1] = 'Read the passage. ' + 'word '.repeat(5000); assert.ok(S.markRefBlock(2).length < 6700); S._markWords = { epoch: 0, by: {} }; assert.equal(S.markRefBlock(2), '', 'another paper’s words are never used');
});

test('a Chinese topic is a topic', () => {
  const m = topic => LP.fromMistake({ key: topic, docId: 'd', subject: 'chinese', question: '题目 ' + topic, topic, verdict: 'wrong' });
  assert.equal(LP.matches(m('语文应用'), { topics: ['语文应用'] }), true); assert.equal(LP.matches(m('语文应用'), { topics: ['阅读理解'] }), false);
  assert.equal(LP.matches(m('语文应用'), { topics: ['…'] }), false, 'a name with no letters matches nothing, not everything'); assert.equal(LP.matches(m('语文应用'), {}), true);
  assert.equal(LP.matches(m('Grammar: tenses'), { topics: ['grammar  Tenses'] }), true);
});
test('the same entry, whatever order its fields come back in', () => {
  assert.equal(S.sameData({ a: 1, r: [{ x: 1, y: 2 }] }, { r: [{ y: 2, x: 1 }], a: 1 }), true);
  for (const b of [{ a: 1, r: [{ x: 1, y: 3 }] }, { a: 1 }, { a: 1, r: [], z: 1 }, null]) assert.equal(S.sameData({ a: 1, r: [{ x: 1, y: 2 }] }, b), false);
});
test('what the check behind the page writes back is only what it found', () => {
  assert.deepEqual(plain(S.owedNews({ name: 'P', level: 'P5', subject: 'math', topic: 'Division', school: '', updatedAt: 7 }, { name: 'P', level: 'P5', subject: '' })), { subject: 'math', topic: 'Division', updatedAt: 7 });
});
