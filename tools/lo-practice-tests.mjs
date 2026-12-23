/* ✏️ lo-practice.js — the mistakes behind an objective, written again as
   practice questions with an answer key and working. This file is the SAME
   in Study Buddy (polymathlc/tutor) and Ans Key (polymathlc/anskey), and so
   is the module it tests: when both repositories are checked out side by
   side, the last test compares the two copies byte for byte.

   Run: node --test tools/lo-practice-tests.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const LP = require('../lo-practice.js');
const SRC = fs.readFileSync(new URL('../lo-practice.js', import.meta.url), 'utf8');
const CSS = fs.readFileSync(new URL('../lo-practice.css', import.meta.url), 'utf8');

/* A mistake as Study Buddy's book files it. */
function book(over) {
  return Object.assign({
    key: 'doc1_q3', docId: 'doc1', docName: 'WA2 Maths', subject: 'math', number: '3',
    question: 'Ali had 3/5 of his stickers left after giving away 24. How many had he at first?',
    answer: '60', studentAnswer: '40', verdict: 'wrong', marks: '0/2',
    lo: 'P5.FR.2.6', sylTopic: 'P5.FR Fractions: Four Operations', topic: 'Fractions',
    type: 'open', options: [], createdAt: 1700000000000
  }, over || {});
}

test('a mistake from either app comes out in one shape', () => {
  const a = LP.fromMistake(book());
  assert.equal(a.q.slice(0, 7), 'Ali had');
  assert.equal(a.n, '3');
  assert.equal(a.ws, 'WA2 Maths');
  assert.equal(a.lo, 'P5.FR.2.6');
  assert.equal(a.tkey, 'P5.FR Fractions: Four Operations');
  assert.equal(a.sub, 'math');
  assert.equal(a.at, 1700000000000);
  const b = LP.fromMirror({ q: 'What is 3/4 of 20?', n: '5', doc: 'Quiz', sub: 'math', lo: 'P4.FR.1.2', v: 'skipped', ans: '15', mine: '', id: 'm9', at: 5 });
  assert.equal(b.key, 'm9');
  assert.equal(b.v, 'skipped');
  assert.equal(b.ws, 'Quiz');
  assert.equal(LP.fromMistake(null), null);
  assert.equal(LP.fromMirror('nope'), null);
  const skipped = LP.fromMistake(book({ skipped: true, verdict: '' }));
  assert.equal(skipped.v, 'skipped', 'a blank gone past says so');
  const fromBlocks = LP.fromMistake(book({ question: '', blocks: [{ type: 'text', text: 'Find the area.' }, { type: 'image' }] }));
  assert.equal(fromBlocks.q, 'Find the area.', 'a rebuilt question with no read wording uses its text blocks');
});

test('one subject at a time: another subject never reaches the window', () => {
  const list = [book(), book({ key: 's1', subject: 'science', number: '9', question: 'Why does ice melt?' }), book({ key: 'k2', number: '4', question: 'Another' })];
  const maths = LP.norm(list, 'math');
  assert.deepEqual(maths.map(m => m.n), ['3', '4']);
  assert.deepEqual(LP.norm(list, 'science').map(m => m.n), ['9']);
  assert.equal(LP.norm(list, 'maths').length, 2, '"maths" and "math" are one subject');
});

test('the same question filed twice shows once', () => {
  const list = [book(), book({ key: 'again' })];
  assert.equal(LP.norm(list, 'math').length, 1);
});

test('a mistake belongs to its objective, and to its topic only when it has no objective', () => {
  const m = LP.fromMistake(book());
  assert.ok(LP.matches(m, { los: ['p5.fr.2.6'] }), 'ids match whatever their case');
  assert.ok(!LP.matches(m, { los: ['P5.FR.2.5'] }));
  assert.ok(!LP.matches(m, { tkeys: ['P5.FR Fractions: Four Operations'] }), 'an objective mistake is not ALSO a topic-only mistake');
  const t = LP.fromMistake(book({ lo: '' }));
  assert.ok(LP.matches(t, { tkeys: ['P5.FR Fractions: Four Operations'] }));
  const named = LP.fromMirror({ q: 'x', n: '1', top: 'Whole Numbers', sub: 'math' });
  assert.ok(LP.matches(named, { topics: ['whole numbers'] }), 'a topic name matches without its case');
  assert.ok(!LP.matches(m, { los: ['P5.FR.2.6'], sub: 'science' }), 'never across subjects');
  assert.ok(LP.matches(m, { los: ['P5.FR.2.6'], docId: 'doc1' }));
  assert.ok(!LP.matches(m, { los: ['P5.FR.2.6'], docId: 'doc2' }), 'a worksheet report keeps to its worksheet');
  assert.ok(LP.matches(LP.fromMirror({ q: 'x', n: '1', doc: 'WA2', lo: 'A', sub: 'math' }), { los: ['A'], docId: 'd', ws: 'WA2' }),
    'a row with no worksheet id is matched by the worksheet name');
});

test('the groups are put weakest first, most lost, most mistakes, newest or in syllabus order', () => {
  const m = (at) => ({ at });
  const groups = [
    { key: 'a', title: 'A', order: 1, got: 9, att: 10, tot: 10, pct: 90, mistakes: [m(1)] },
    { key: 'b', title: 'B', order: 2, got: 1, att: 4, tot: 4, pct: 25, mistakes: [m(5), m(2)] },
    { key: 'c', title: 'C', order: 3, got: 5, att: 10, tot: 20, pct: 50, mistakes: [m(9), m(1), m(1)] },
    { key: 'd', title: 'D', order: 0, got: 0, att: 0, tot: 0, pct: null, mistakes: [] }
  ];
  const ids = (how) => LP.sortGroups(groups, how).map(g => g.key).join('');
  assert.equal(ids('weak'), 'bcad', 'untried last');
  assert.equal(ids('lost'), 'cbad', 'a blank counts as marks lost');
  assert.equal(ids('count'), 'cbad');
  assert.equal(ids('recent'), 'cbad');
  assert.equal(ids('syllabus'), 'dabc');
  assert.equal(groups.map(g => g.key).join(''), 'abcd', 'the list handed in is not reordered');
  assert.deepEqual(LP.SORTS.map(s => s[0]), ['weak', 'lost', 'count', 'recent', 'syllabus']);
});

test('algebra is spotted, Singapore working is not', () => {
  for (const s of ['Let x be the number of sweets', 'Let n = the number', '3x = 12', 'x = 12 ÷ 3', 'n + 5 = 9',
                   'Solve for the unknown', 'by substitution', '2y + 4 = 10']) {
    assert.ok(LP.looksAlgebraic(s), s);
  }
  for (const s of ['5 units = 40', '1 unit = 40 ÷ 5 = 8', '1 u = 8', '3 x 4 = 12', '5 m = 500 cm',
                   'Ali had 3 units = 3 × 8 = 24 stickers', 'Working backwards: 60 − 24 = 36', '2 parts = 18 kg', '']) {
    assert.ok(!LP.looksAlgebraic(s), s);
  }
});

test('the ask names the skill, the original and the no-algebra rule', () => {
  const m = LP.fromMistake(book());
  const p = LP.practicePrompt(m, { sub: 'math', level: 'P5', objective: 'P5.FR.2.6 solving word problems', topic: 'Fractions' });
  assert.match(p, /ONE NEW practice question/);
  assert.match(p, /Level: P5/);
  assert.match(p, /P5\.FR\.2\.6 solving word problems/);
  assert.match(p, /Ali had 3\/5/);
  assert.match(p, /Correct answer: 60/);
  assert.match(p, /What the pupil wrote: 40/);
  assert.match(p, /NEVER use algebra/);
  assert.match(p, /model drawing/);
  assert.match(p, /NO picture/);
  assert.match(p, /"working":\[/);
  assert.doesNotMatch(p, /YOUR LAST REPLY USED ALGEBRA/);
  assert.match(LP.practicePrompt(m, { sub: 'math' }, true), /YOUR LAST REPLY USED ALGEBRA/);
  const sci = LP.practicePrompt(LP.fromMistake(book({ subject: 'science' })), { sub: 'science' });
  assert.doesNotMatch(sci, /NEVER use algebra/, 'science is not told about algebra');
  assert.match(sci, /key points/);
});

test('a reply becomes a clean practice question, or nothing', () => {
  const p = LP.cleanPractice({
    question: 'Mei had some beads. She gave away 18 and had 2/5 left. How many at first?',
    options: [], correctOption: -1, answer: '30',
    working: ['Step 1: 3 units = 18', '1 unit = 18 ÷ 3 = 6', '5 units = 30'], method: 'Model drawing'
  });
  assert.equal(p.answer, '30');
  assert.deepEqual(p.working, ['3 units = 18', '1 unit = 18 ÷ 3 = 6', '5 units = 30'], 'step labels are taken off');
  assert.equal(p.algebra, false);
  assert.equal(p.correct, -1);
  const mcq = LP.cleanPractice({ questionText: 'Which is largest?', options: ['1/2', '2/3', '3/4', '3/5'], correctOption: 2, expected: '' });
  assert.equal(mcq.answer, '3/4', 'a multiple-choice reply with no answer takes its correct option');
  assert.equal(mcq.correct, 2);
  assert.equal(LP.cleanPractice({ question: 'Q', answer: '' }), null);
  assert.equal(LP.cleanPractice({ answer: '5' }), null);
  assert.equal(LP.cleanPractice(null), null);
  assert.equal(LP.cleanPractice({ questions: [{ question: 'Q', answer: '1' }] }).question, 'Q', 'the Rapid add list shape is read too');
  assert.equal(LP.cleanPractice({ question: 'Q', answer: '4', working: 'Let x be it\nx = 4' }).algebra, true);
  const one = LP.cleanPractice({ question: 'Q', answer: '1', options: ['only one'], correctOption: 0 });
  assert.deepEqual(one.options, [], 'one option is not a choice');
});

test('an algebraic working is asked for again, once, with the rule said louder', async () => {
  const asks = [];
  const replies = [
    JSON.stringify({ question: 'Q', answer: '30', working: ['Let x be the beads', '3x = 18'] }),
    JSON.stringify({ question: 'Q', answer: '30', working: ['3 units = 18', '1 unit = 6', '5 units = 30'] })
  ];
  const ask = async (prompt, opts) => { asks.push({ prompt, opts }); return replies[asks.length - 1]; };
  const p = await LP.makePractice(LP.fromMistake(book()), { sub: 'math' }, ask, JSON.parse);
  assert.equal(asks.length, 2);
  assert.match(asks[1].prompt, /YOUR LAST REPLY USED ALGEBRA/);
  assert.equal(asks[0].opts.json, true);
  assert.equal(p.algebra, false);
  assert.equal(p.working[0], '3 units = 18');
});

test('a reply that never parses says so, and science is never re-asked for algebra', async () => {
  await assert.rejects(LP.makePractice(LP.fromMistake(book()), { sub: 'math' }, async () => 'not json', JSON.parse), /could not be read|did not come back/);
  let n = 0;
  const p = await LP.makePractice(LP.fromMistake(book({ subject: 'science' })), { sub: 'science' },
    async () => { n++; return JSON.stringify({ question: 'Q', answer: 'A', working: ['x = 2'] }); }, JSON.parse);
  assert.equal(n, 1);
  assert.equal(p.answer, 'A');
  await assert.rejects(LP.makePractice(LP.fromMistake(book()), {}, null), /No AI/);
});

test('the printed sheet: questions first, then the key and working on a page of its own, all escaped', () => {
  const m = LP.fromMistake(book({ question: 'Is 3 < 5? <script>' }));
  const p = LP.cleanPractice({ question: 'Tom had <b>40</b> marbles…', options: ['10', '20', '30', '40'], correctOption: 1,
                               answer: '20', working: ['4 units = 40', '1 unit = 10', '2 units = 20'], method: 'Model drawing' });
  const html = LP.sheetHtml({
    title: 'Practice', name: 'Ann', sub: 'math', when: '3 Nov', withKey: true, withMistakes: true,
    summary: [{ code: 'P5.FR.2.6', title: 'word problems', got: 1, att: 4, tot: 4, pct: 25, q: 2, mistakes: [m] }],
    groups: [{ title: 'word problems', code: 'P5.FR.2.6', pct: 25, items: [{ m, p }, { m, p: null }] }]
  });
  assert.ok(!/<b>40<\/b>|<script>/.test(html), 'model and student text is escaped');
  assert.match(html, /&lt;b&gt;40/);
  assert.match(html, /Practice questions/);
  assert.match(html, /\(B\) 20/);
  assert.match(html, /lpSheetH lpBreak">Answer key and working/);
  assert.match(html, /<li>4 units = 40<\/li>/);
  assert.match(html, /a fresh one was not written yet/, 'a question not written yet prints the original');
  assert.match(html, /My mistakes/);
  assert.match(html, /P5\.FR\.2\.6/);
  assert.ok(html.indexOf('Practice questions') < html.indexOf('Answer key and working'));
  const noKey = LP.sheetHtml({ title: 'P', groups: [{ title: 't', items: [{ m, p }] }], withKey: false });
  assert.doesNotMatch(noKey, /Answer key and working/);
  const empty = LP.sheetHtml({ title: 'P', groups: [{ title: 't', items: [] }], withKey: true });
  assert.match(empty, /nothing to practise/);
  // An MCQ is answered in a bracket, as on a printed paper — no ruled line, no working box.
  assert.match(noKey, /lpSheetBracket">\(/);
  assert.doesNotMatch(noKey, /lpSheetWork|Answer: ____/);
  const open = LP.cleanPractice({ question: 'How many marbles had Tom?', answer: '20', working: ['4 units = 40'] });
  const written = LP.sheetHtml({ title: 'P', groups: [{ title: 't', items: [{ m, p: open }] }] });
  assert.match(written, /lpSheetWork/);
  assert.match(written, /Answer: ____/);
  assert.doesNotMatch(written, /lpSheetBracket/);
});

test('a practice question is remembered per mistake', () => {
  const a = LP.fromMistake(book());
  const b = LP.fromMistake(book({ question: 'Something else entirely' }));
  assert.notEqual(LP.cacheKey(a), LP.cacheKey(b));
  assert.equal(LP.cacheKey(a), LP.cacheKey(LP.fromMistake(book())));
  assert.match(LP.cacheKey(a), /^lp2:/, 'v2 keys: a question written for NO picture is never shown beside one');
  const withFig = LP.fromMistake(book({ blocks: [{ type: 'text', text: 'Look.' }, { type: 'image', path: 'tutor-mistakes/u/f0.png' }] }));
  assert.notEqual(LP.cacheKey(withFig), LP.cacheKey(a), 'a mistake that gains its figure is written again');
});

/* ---- 🖼 v2: the question as Rapid add stores it ---- */
const BAR = 'The bar graph shows the different ways the Primary 3 students travel to school daily. How many more students walk than take ' +
  'the train to school daily? [The bar graph is titled \'Number of students in Primary 3\'. The vertical axis is labelled \'Number of students\', ' +
  'from 0 to 120, with each small interval representing 4 students. The bars show Walk: 80, By car: 72, By bus: 100, By train: 48.]';

test('🖼 a mistake keeps its pictures: blocks in order, figures, the whole-question crop, the page', () => {
  const m = LP.fromMistake(book({
    question: BAR,
    blocks: [{ type: 'text', text: 'The bar graph shows how pupils travel.' }, { type: 'image', path: 'tutor-mistakes/u/a_f0.png' },
             { type: 'text', text: 'How many more walk than take the train?' }, { type: 'image', path: 'tutor-mistakes/u/a_f1.png', role: 'options' }],
    figUrls: ['https://firebasestorage.googleapis.com/f0', 'https://firebasestorage.googleapis.com/f1'],
    imagePath: 'tutor-mistakes/u/a.jpg', shot: 'question'
  }));
  assert.deepEqual(m.blocks.map(b => b.t), ['text', 'img', 'text', 'img']);
  assert.equal(m.blocks[1].pic.src, 'tutor-mistakes/u/a_f0.png');
  assert.equal(m.blocks[1].pic.alt, 'https://firebasestorage.googleapis.com/f0', 'the minted link is the second source, in order');
  assert.equal(m.figs.length, 1, 'a picture of the OPTIONS is not a figure to ask a new question about');
  assert.equal(m.popts, true);
  assert.equal(m.qimg.src, 'tutor-mistakes/u/a.jpg');
  assert.equal(m.pimg, null);
  assert.equal(LP.tierOf(m), 'blocks');
  const page = LP.fromMistake(book({ question: BAR, imagePath: 'tutor-mistakes/u/b.jpg', shot: 'page' }));
  assert.equal(LP.tierOf(page), 'page');
  assert.equal(LP.tierOf(LP.fromMistake(book())), 'text');
  const mir = LP.fromMirror({ q: BAR, n: '30', doc: 'P3 EOY', sub: 'math', figs: ['https://x.test/f.png', 'javascript:alert(1)'], img: 'https://x.test/q.jpg', sh: 'question' });
  assert.equal(mir.figs.length, 1, 'the mirror keeps only https links');
  assert.equal(mir.qimg.src, 'https://x.test/q.jpg');
  assert.equal(LP.tierOf(mir), 'question');
});

test('🖼 only safe picture sources are ever drawn', () => {
  assert.equal(LP.picSrc('javascript:alert(1)'), '');
  assert.equal(LP.picSrc('http://plain.test/x.png'), '', 'never plain http');
  assert.equal(LP.picSrc('data:text/html;base64,AAAA'), '');
  assert.equal(LP.picSrc('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(LP.picSrc('https://ok.test/a.png'), 'https://ok.test/a.png');
  assert.equal(LP.picSrc('tutor-mistakes/u1/abc_f0.png'), 'tutor-mistakes/u1/abc_f0.png');
  assert.equal(LP.picSrc('../../etc/passwd'), '', 'a path never climbs');
  assert.equal(LP.picSrc('<img onerror=x>'), '');
});

test('🖼 a figure written out in square brackets comes off the wording once the figure is drawn', () => {
  const t = LP.stripFigureNotes(BAR);
  assert.doesNotMatch(t, /\[|Walk: 80/);
  assert.match(t, /How many more students walk than take the train to school daily\?$/);
  assert.equal(LP.stripFigureNotes('Find the total. [2 marks]'), 'Find the total. [2 marks]', 'the paper\'s own marks stay');
  assert.ok(LP.needsFigure(LP.fromMistake(book({ question: BAR }))));
  assert.ok(LP.needsFigure(LP.fromMistake(book({ question: 'The figure below is made of 4 squares. Find its perimeter.' }))));
  assert.ok(!LP.needsFigure(LP.fromMistake(book())), 'a word problem needs no picture');
  assert.ok(LP.wantsRebuild(LP.fromMistake(book({ question: BAR }))), 'text that leans on a figure is set out again');
  assert.ok(!LP.wantsRebuild(LP.fromMistake(book({ question: BAR, blocks: [{ type: 'text', text: 'x' }, { type: 'image', path: 'p/f.png' }] }))),
    'one with its figure cut already is not');
  assert.ok(!LP.wantsRebuild(LP.fromMistake(book({ question: BAR, imagePath: 'p/q.jpg', shot: 'question' }))));
});

test('🖼 the practice prompt keeps the figure and forbids describing it', () => {
  const m = LP.fromMistake(book({ question: BAR, blocks: [{ type: 'text', text: 'x' }, { type: 'image', path: 'p/f.png' }] }));
  const withFig = LP.practicePrompt(m, { sub: 'math', figs: 1, seen: true });
  assert.match(withFig, /\[\[FIG 1\]\]/);
  assert.match(withFig, /NEVER describe the figure/);
  assert.match(withFig, /attached/);
  assert.doesNotMatch(withFig, /make complete sense with NO picture/);
  const none = LP.practicePrompt(LP.fromMistake(book()), { sub: 'math' });
  assert.match(none, /NO picture/);
  assert.match(none, /Never put a description of a figure in square brackets/);
});

test('🖼 a reply comes back as blocks: text, the figure where it was marked, the ask', () => {
  const p = LP.cleanPractice({ question: 'The bar graph shows how pupils travel.\n[[FIG 1]]\nHow many more go by bus than by car?', answer: '28', working: ['100 − 72 = 28'] }, 1);
  assert.deepEqual(p.blocks.map(b => b.t), ['text', 'fig', 'text']);
  assert.equal(p.blocks[1].i, 0);
  assert.doesNotMatch(p.question, /FIG/);
  assert.equal(p.figs, 1);
  const unmarked = LP.cleanPractice({ question: 'The bar graph shows how pupils travel. How many go by bus or by car altogether? [The bars show Bus: 100, Car: 72.]', answer: '172', working: ['100 + 72 = 172'] }, 1);
  assert.deepEqual(unmarked.blocks.map(b => b.t), ['text', 'fig', 'text'], 'no marker: the figure goes before the ask');
  assert.doesNotMatch(unmarked.blocks.map(b => b.text || '').join(' '), /\[The bars/, 'and the bracketed description goes');
  const refused = LP.cleanPractice({ question: 'Ali has 5 apples. How many?', figure: false, answer: '5', working: ['5'] }, 1);
  assert.equal(refused.blocks.length, 0, 'a reply that said it needs no figure is printed without one');
  const noFigs = LP.cleanPractice({ question: 'A [[FIG 1]] B?', answer: '1', working: ['1'] }, 0);
  assert.equal(noFigs.blocks.length, 0);
  assert.equal(noFigs.question, 'A  B?'.replace('  ', '  '));
});

test('🖼 the figure rides along to the model as a picture', async () => {
  let seen = null;
  const m = LP.fromMistake(book({ question: BAR, blocks: [{ type: 'image', path: 'p/f.png' }, { type: 'text', text: 'How many more walk?' }] }));
  const p = await LP.makePractice(m, { sub: 'math', figs: 1, seen: true, images: [{ mimeType: 'image/jpeg', data: 'AAA' }] },
    async (prompt, opts) => { seen = opts; return JSON.stringify({ question: '[[FIG 1]]\nHow many more go by bus than by train?', answer: '52', working: ['100 − 48 = 52'] }); }, JSON.parse);
  assert.equal(seen.images.length, 1);
  assert.deepEqual(p.blocks.map(b => b.t), ['fig', 'text']);
});

test('🖼 the printed sheet prints the figures, and never a link it was not given', () => {
  const m = LP.fromMistake(book({ question: BAR, blocks: [{ type: 'text', text: 'The bar graph.' }, { type: 'image', path: 'p/f.png' }, { type: 'text', text: 'How many?' }] }));
  const p = LP.cleanPractice({ question: 'Graph:\n[[FIG 1]]\nHow many by bus?', answer: '100', working: ['Read the bar: 100'] }, 1);
  const pic = pc => (pc && pc.src === 'p/f.png' ? 'https://cdn.test/f.png?a=1&b="2"' : '');
  const html = LP.sheetHtml({ title: 'P', groups: [{ title: 't', items: [{ m, p }, { m, p: null }] }], withKey: true, withMistakes: true, pic });
  assert.equal((html.match(/<img src="https:\/\/cdn\.test\/f\.png\?a=1&amp;b=&quot;2&quot;"/g) || []).length, 4,
    'the practice question, the not-yet-written one and both entries under My mistakes each print the figure, escaped');
  assert.doesNotMatch(html, /Walk: 80/, 'with the figure printed the bracketed description is gone');
  const nolinks = LP.sheetHtml({ title: 'P', groups: [{ title: 't', items: [{ m, p }] }], withKey: false, pic: () => 'javascript:x' });
  assert.doesNotMatch(nolinks, /<img/);
  assert.match(nolinks, /How many by bus/, 'a figure that cannot be named leaves its wording standing');
  assert.match(LP.questionHtml(LP.fromMistake(book({ question: BAR })), pic), /Walk: 80/, 'text only: the description is all there is, so it stays');
});

test('✍️ an answer is checked the way a pupil writes it', () => {
  assert.equal(LP.answerMatches('32', '32'), true);
  assert.equal(LP.answerMatches('32 students', ' 32 '), true);
  assert.equal(LP.answerMatches('(1) 32', '32'), true, 'the key\'s last number is its answer');
  assert.equal(LP.answerMatches('1200', '1,200'), true);
  assert.equal(LP.answerMatches('3/4', '0.75'), true);
  assert.equal(LP.answerMatches('2 1/2', '2½'), true);
  assert.equal(LP.answerMatches('2 h 30 min', '2 h 30 min'), true);
  assert.equal(LP.answerMatches('32', '36'), false);
  assert.equal(LP.answerMatches('32', ''), false);
  assert.equal(LP.answerMatches('', '32'), null, 'no key: nothing to check against');
  assert.equal(LP.optionIsKey('(1) 32', { label: '1', text: '32' }, 0), true);
  assert.equal(LP.optionIsKey('(1) 32', { label: '2', text: '36' }, 1), false);
  assert.equal(LP.optionIsKey('2', { label: '2', text: '36' }, 1), true);
  assert.equal(LP.optionIsKey('B', { label: '', text: '36' }, 1), true);
  assert.equal(LP.optionIsKey('36', { label: '2', text: '36' }, 1), true, 'a key that names the option by its text');
});

/* key, what the pupil wrote, and what they are told: right, not right, or
   null = "compare yours". A ✓ on a wrong answer and a ✗ on a right one are
   both worse than null. */
const SAID = [
['32','32',true],['32 students',' 32 ',true],['(1) 32','32',true],['1200','1,200',true],['1200','1 200',true],['1 200','1200',true],['3/4','0.75',true],['2 1/2','2½',true],['2½','2.5',true],['2 h 30 min','2 h 30 min',true],['32','36',false],['32','',false],['','32',null],
['24 beads','72 ÷ 3 = 24',true],['24 beads','72 / 3 = 24 beads',true],['24 beads','24 = 72 ÷ 3',true],['24 beads','72 ÷ 3 = 23',false],['24 beads','23',false],['24 beads','72 ÷ 3',null],['18 litres','24 x 3/4 = 18',true],['18 litres','18',true],['18 litres','= 18 l',true],['72 ÷ 3 = 24 beads','24',true],['72 ÷ 3 = 24','72',false],
['The water gains heat and evaporates to become water vapour.','heat',null],['The water gains heat and evaporates to become water vapour.','the',null],['The water gains heat and evaporates to become water vapour.','become',null],['The water gains heat and evaporates to become water vapour.','It freezes',null],['The water gains heat and evaporates to become water vapour.','the water gains heat and evaporates to become water vapour',true],
['Evaporation','evaporation.',true],['Evaporation','It is evaporation',true],['evaporation','condensation',null],['evaporation','evaporation and condensation',null],['heat','the heat',true],
['The water boils at 100 °C so it becomes steam','100',null],['H2O','2',null],['Insect with 6 legs','6',null],['P5','5',null],
['-5','5',false],['-5','-5',true],['5','-5',false],['5 < 7','5 > 7',null],['3 - 2','3 + 2',null],
['24 cm','24 m',false],['24 cm','24',true],['24','24 cm',true],['2 m','200 cm',null],['24 cm²','24 cm2',true],['24 cm²','24 cm^2',true],['24 cm²','24',true],['24 cm²','24 cm',false],['24 cm','24 centimetres',true],['$4.50','4.5',true],['$4.50','$4.50',true],['$4.50','450 cents',null],['25%','25',true],['25%','0.25',null],
['24 girls','24 boys',null],['24 girls','24 girl',true],['There are 24 beads in each group.','24',true],['1 : 3','1:3',true],['1 : 3','3:1',false],['1 : 3','1 3',null],['a) 24 b) 36','36',null],['a) 24 b) 36','24',null],['a) 24 b) 36','24, 36',null],['24 beads','24 cm',null],['24 cm','24 beads',null],['24 cm','24 cm long',true],
['36 (2 marks)','36',true],['36 [2]','36',true],['(2) 36','2',null],['(2) 36','(2)',true],['(2) 36','(3)',null],['(2) 36','35',false],['5 tens','5',null],['2x','2',null],['2x + 3','2x+3',true],['x = 5','5',true],['x = 5','x=6',false],
['9:30 a.m.','9.30 am',null],['true','false',false],['True','true',true],['yes','no',false],['3 5/8 m','3 5/8',true],['1/2 h = 30 min','30',true],['1/2 h = 30 min','1/2 h',null],['24 beads','not 24',null],['24 beads','twenty-four',null],['24 beads','24 or 25',null],['2 h 30 min','150 min',null],['2 h 30 min','2 h',null],['2 h 30 min','2 h 40 min',false],['100','72',false],['0.5','.5',true],['3 million','3',null],['12 : 5','12/5',null],['10 cm','10cm',true],['1.5 kg','1500 g',null],['5 days','5',true],['24','24.0',true],['24 apples and 3 pears','24',null],['John has 24 beads','24',null],['Ali','ali',true],['24 more','24',true],['Q5: 36 students','36',true],['4 + 5','9',null],['Answer: 24','24',true],['8 and 9','8, 9',true],['3 r 2','3 R 2',true],['3 R 2','3',null],['15 – 20','15',null],['1/4','2/8',true],['40°','40',true],['40°','40 degrees',true],['240 000','240000',true],['120','1 20',false],['24 x 3 = 72','72',true],
];
test('✍️ never a false ✓ and never a false ✗: the number after the last "=", and a sentence is never marked by one word', () => {
  for (const [key, given, want] of SAID) assert.equal(LP.answerMatches(key, given), want, JSON.stringify([key, given]));
});
/* The second round of testing: ~480 pairs were tried. A worded key is read in its order, a letter that stands for a number
   is the key's exactly or nothing, and in doubt the pupil is asked to compare. */
const TYPED = [
// what the second round of testing found
['36 cm²','36cm2',true],['36 cm²','36 cm2',true],['36 cm²','36cm^2',true],['36 cm²','36 sq cm',true],['36 cm²','36 square centimetres',true],['100 cm³','100cm3',true],['5 m³','5m3',true],['100 cm³','100 cubic cm',true],['36 cm','36 sq cm',false],['36 cm²','36cm3',false],['36 cm²','35cm2',false],
['4000','4 thousands',true],['4 thousands','4000',true],['6 tenths','0.6',true],['0.6','6 tenths',true],['3 million','3000000',true],['3 million','3,000,000',true],['3000000','3 million',true],['3 million','3 000 000',true],['4000','4 hundreds',null],['4 thousands','4',null],['4 thousands','4 hundreds',null],['5 tens','4 tens',false],['5 tens','50',true],['5 tens 3 ones','53',true],['53','5 tens 3 ones',true],['53','5 tens and 3 ones',true],['53','5 ones 3 tens',null],['7 hundredths','0.07',true],['7 hundredths','0.7',null],['3 quarters','3/4',true],['2 thirds','2/3',true],['3 dozen','36',true],['2 pairs','2',null],['2.5 million','2 500 000',true],['20 ten thousands','200 000',true],
['3 and 5','5 and 3',null],['3 and 5','3 and 5',true],['3 and 5','3, 5',true],['3 and 5','3 5',true],['3 and 5','3 and 6',false],['3, 5 and 7','7, 5, 3',null],['3 and 5','5',null],['3 and 5','35',false],['24, 36','36, 24',null],['24, 36','24, 63',false],
['12 1/4','12 and 1/4',true],['12 1/4','12¼',true],['12 1/4','12.25',true],['12 1/4','49/4',true],['12 1/4','12 1/2',false],['12 1/4','12',false],['12.25','12 and 1/4',true],['2 and 1/2','2 1/2',null],
['Heat travels from A to B.','Heat travels from B to A.',null],['from A to B','from B to A',null],['from A to B','from A to B.',true],['from A to B','From a to b',true],['Heat travels from A to B.','heat travels from a to b',true],['from A to B','to B from A',null],['Tube A','Tube',null],['Tube A','tube a',true],['Tube A','Tube B',null],['Tube A','The tube A',true],['Tube A','a tube',null],['A tube','tube',true],['Set-up A','Set-up B',null],['A and C','A and B',null],['A and C','a and c',true],['A, C','A',null],['A is heavier than B.','B is heavier than A.',null],['A is heavier than B.','is heavier than B',null],['A magnet','magnet',true],['magnet','a magnet',true],['A magnet','the magnet',null],['an apple','the apple',null],['an apple','a apple',null],['an hour','hour',true],
['has gone','have gone',null],['has gone','has gone',true],['has gone','had gone',null],['has gone','gone',null],['is running','was running',null],['is running','running',null],['running','is running',null],['in the box','on the box',null],['in the box','in box',true],['in the box','the box',null],['on the table','under the table',null],['at the bus stop','by the bus stop',null],['were','was',null],['were','were',true],['walks to school','walked to school',null],['quick','quickly',null],['He is taller than her.','She is taller than him.',null],['It gains heat.','It loses heat.',null],['It gains heat.','gains heat',true],['It gains heat.','heat gains it',null],['there are more plants','there are fewer plants',null],['The plant makes food.','The food makes plant',null],['dog bites man','man bites dog',null],["boy's","boys",null],["boy's","boy’s",true],["it's","its",null],["don't","dont",null],["'heat'","heat",true],['“heat”','heat',true],['the','a',null],['an','a',null],['a','an',null],['an','an',true],['the','the',true],['it','there',null],['well-known','well known',null],['to be or not to be','to be',null],['not magnetic','magnetic',null],['magnetic','not magnetic',null],['Yes','yes.',true],['No','yes',false],['Yes','Yes, because it is hot',null],['Photosynthesis','photosynthesis',true],['Photosynthesis','respiration',null],['condensation','It is condensation.',true],['condensation','it was condensation',null],['light energy → heat energy','heat energy → light energy',null],
['12 - x','x - 12',null],['12 - x','12 / x',null],['12 - x','12',null],['12 - x','12 - x',true],['12 - x','12-x',true],['12 - x','12 − x',true],['12 - x','12 - y',null],['x + 5','5 + x',null],['x + 5','5',null],['2a cm','2 cm',null],['2a cm','2a',null],['2a cm','2a cm',true],['2a cm','2acm',null],['3y','3',null],['3y','3x',null],['3y','3y',true],['3y','3 y',null],['n ÷ 4','4 ÷ n',null],['n/4','n/4',true],['n/4','4/n',null],['4','4n',null],['5m + 2','5m+2',true],['2(a + 3)','2a + 6',null],['12','12 - x',null],['12','12x',null],['x = 5','x = 5',true],['x = 5','y = 5',null],['x = 5','5x',null],['x = 5','x = 5 cm',true],['p','q',null],
['24个男孩','24个女孩',null],['24个男孩','24个男孩',true],['24个男孩','24',null],['24','24个',null],['高兴','难过',null],['高兴','高兴。',true],['因为她很感动。','因为 她很感动',true],['因为她很感动。','因为他很感动。',null],['（2）','(2)',true],['２４','24',true],['24','２４',true],['24','２5',false],['café','cafe',null],['kucing','kuching',null],['இலை','இலை',true],['இலை','இல',null],
// numbers
['7','7',true],['7','7.',true],['7','7.0',true],['7','07',true],['7','-7',false],['7','- 7',null],['7','70',false],['7','0.7',false],['0','0',true],['0','1',false],['105','1.05',false],['1005','1 005',true],['12 345','12,345',true],['12 345','12 354',false],['100, 200, 300','100,200,300',null],['0.25','1/4',true],['0.25','.25',true],['0.25','0.205',false],['1/3','0.33',null],['1/3','0.333',null],['1/3','0.3',null],['1/3','0.4',false],['1/3','2/6',true],['0.33','1/3',null],['0.67','2/3',null],['3 1/3','3.33',null],['3 1/3','3.5',false],['3/4','4/3',false],['3/4','3/5',false],['3/4','34',false],['5 out of 8','5/8',null],['5/8','5 out of 8',null],['7/2','3 1/2',true],['3 1/2','3.5',true],['3 1/2','31/2',false],['2 5/6','2 6/5',false],
['3 R 2','3R2',true],['3 R 2','3 remainder 2',true],['3 R 2','3 rem 2',true],['3 R 2','2 R 3',null],['3 R 2','3 R 1',false],['3 R 2','3 2/5',null],['3 R 2','3.4',null],['17 r 3','17r3',true],
['12 : 5','5 : 12',false],['12 : 5','24 : 10',null],['12 : 5','12:5',true],['12 : 5','12 to 5',null],['12 : 5','12/5',null],['12 : 5','12 : 7',false],['1 : 2 : 3','1:2:3',true],['1 : 2 : 3','3:2:1',false],['1 : 2 : 3','2:4:6',null],['boys : girls = 3 : 4','3:4',true],
// units
['5 kg','5kg',true],['5 kg','5 g',false],['5 kg','5000 g',null],['5 kg','5',true],['5 kg','6 kg',false],['5 kg','5 kilograms',true],['5 kg','5 kilos',null],['5 kg 20 g','5 kg 200 g',false],['5 kg 20 g','5020 g',null],['5 kg 20 g','5.02 kg',null],['5 kg 20 g','5kg20g',true],['5 m 3 cm','5m 3cm',true],['5 m 3 cm','503 cm',null],['5 m 3 cm','5m3cm',true],['2 h 30 min','2h30min',true],['2 h 30 min','2 hours 30 minutes',true],['2 h 30 min','2.5 h',null],['2 h 30 min','2 h 3 min',false],['90 min','1 h 30 min',null],['90 min','1 1/2 h',null],['90 min','90 mins',true],['90 min','90 s',false],['1 min 5 s','65 s',null],['60 km/h','60km/h',true],['60 km/h','60 km per hour',true],['60 km/h','60',true],['60 km/h','60 m/s',false],['60 km/h','1 km/min',null],['60 km/h','60 km',false],['60 km/h','50 km/h',false],['2 m/s','2 metres per second',true],['1.5 l','1500 ml',null],['1.5 l','1.5 litres',true],['250 ml','250 l',false],['37 °C','37',true],['37 °C','37°C',true],['37 °C','37 degrees',true],['37 °C','37 °F',false],['37 °C','37 ℃',true],['37 °C','73 °C',false],['90°','90º',true],['90°','90',true],['24 cm','24 inches',null],['36 cm','36 cm²',false],
['$4.50','$4.5',true],['$4.50','$45.0',false],['$4.50','4.50 dollars',true],['$4.50','$4 50 cents',null],['$1200','$1,200.00',true],['80 cents','$0.80',null],['80 cents','80¢',true],['80 cents','$80',false],['20%','20 percent',true],['20%','1/5',null],['20%','0.2',null],['20%','20 cm',false],['20%','2%',false],['1/4','25%',null],
// words round a number
['24 girls','24 boys',null],['24 red beads','24 blue beads',null],['24 red beads','24 beads',true],['24 beads','24 red beads',true],['24 boxes','24 box',true],['24 more','24 less',null],['24 more','24',true],['24','about 24',null],['about 24','24',null],['24','less than 24',null],['less than 24','24',null],['5 or more','5',null],['5 or more','5 or more',true],['at least 5','5',null],['5 March','5 April',null],['5 March','5',null],['5 March','5 March',true],['5 km north','5 km south',null],['5 km north','5 km',null],['5 for Ali and 3 for Ben','5 for Ben and 3 for Ali',null],['5 for Ali and 3 for Ben','5 for Ali and 3 for Ben',true],['5 for Ali and 3 for Ben','5 and 3',true],['6 girls and 4 boys','6 boys and 4 girls',null],['6 girls and 4 boys','6 girls, 4 boys',true],['6 girls and 4 boys','4 boys and 6 girls',null],['Ali 5, Ben 3','Ben 5, Ali 3',null],['Ali has 24','Ben has 24',null],['3 units','3',null],['3 parts','3',null],['3 units','3 units',true],['3','3 units',null],['1st','1',true],['1st','2nd',false],['24','24 not 25',null],['24','24 or 42',null],['24','without 24',null],
['24','8 + 16 = 24',true],['24','8 + 16 = 25',false],['24','8 + 16',null],['24 boys','8 + 16 = 24 girls',null],['24','24 = 8 + 16',true],['Area = 24 cm²','24 cm2',true],['Area = 24 cm²','Area = 24cm2',true],['Area = 24 cm²','24 cm',false],['AB = 5 cm','BC = 5 cm',null],['AB = 5 cm','5 cm',true],
['5','> 5',null],['5','< 5',null],['2','2%',null],['30','30%',null],['12 and 1/4','12.25',null],['1 min 5 s','1 005',null],['20%','20',true],['8 right angles','8 right angle',true],['24 cm','24 cms',true],['4 kg','4kgs',true],['The mass is 5 kg','5 kg',null],['5 cm by 3 cm','3 cm by 5 cm',null],['5 cm by 3 cm','5 by 3',true],['5 cm by 3 cm','5 cm x 3 cm',true],['80 plants','80 plants',true],['24 different shapes','24',true],['a plant','plant',true],['24 plants','24 plant',true],['different','indifferent',null],
// times of day
['7 p.m.','7 pm',true],['7 p.m.','7pm',true],['7 p.m.','7 a.m.',false],['7 p.m.','7',null],['7 p.m.','8 p.m.',null],['9:30 a.m.','9:30 a.m.',true],['9:30 a.m.','9:30 p.m.',false],['9:30 a.m.','0930',null],['9.30 p.m.','9.30pm',true],['12:40','12:50',null],
// labels and marks
['(3) 45°','45°',true],['(3) 45°','(3)',true],['(3) 45°','3',null],['B','b',true],['B','C',null],['(B)','B',true],['Q3. 45','45',true],['45 [1m]','45',true],['a) 5','5',true],
// powers, roots, signs
['3π','3',null],['√16','4',null],['10²','100',null],['5!','5',true],['x²','x',null],['> 5','5',null],['> 5','> 5',true],['> 5','< 5',null],['-3 °C','3 °C',false],['-3 °C','-3',true],['-3 °C','−3°C',true]
];
test('✍️ typed answers, round two: units, place value, words in their order, letters, other languages', () => {
  assert.ok(TYPED.length > 350);
  for (const [key, given, want] of TYPED) assert.equal(LP.answerMatches(key, given), want, JSON.stringify([key, given]));
  // Every key is right against itself, and nobody is told right one way round and wrong the other.
  const all = [...new Set(TYPED.flatMap(p => p.slice(0, 2)))].filter(Boolean);
  for (const x of all) assert.equal(LP.answerMatches(x, x), true, x);
  for (const x of all) for (const y of all) { const one = LP.answerMatches(x, y); if (one !== null) assert.notEqual(LP.answerMatches(y, x), !one, JSON.stringify([x, y])); }
});
test('🔘 which option of a new question is right is settled by its ANSWER, whatever number came with it', () => {
  const o = ['12', '24', '36', '48'], at = (correctOption, answer, options = o) => LP.cleanPractice({ question: 'How many pens?', options, correctOption, answer, working: ['x'] }).correct;
  for (const c of [1, 2, 0, null, undefined, '', 'B', '1', 7, -1, 1.5]) assert.equal(at(c, '24'), 1, 'said ' + JSON.stringify(c));
  assert.equal(at(1, '24 pens'), 1); assert.equal(at(null, '(B) 24'), 1); assert.equal(at(null, 'B'), 1); assert.equal(at('B', ''), 1);
  assert.equal(at(null, 'It gains heat.', ['It loses heat', 'It gains heat']), 1);
  assert.equal(at(0, '99'), -1, 'the answer is none of them: nobody can say'); assert.equal(at(1, '24', ['24', '24', '36']), -1, 'two that say it');
  assert.equal(at(1, '24', ['', '24', '36']), 0, 'an empty option is dropped, and the place moves with it');
  assert.equal(at(0, 'B'), -1, 'the number and the letter disagree');
  assert.equal(LP.cleanPractice({ question: 'Q', options: o, correctOption: null, answer: '' }), null, 'no answer at all is no question');
  // One kept on the device by an older version, with its wrong number.
  const kept = new Map(), st = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k), key: i => [...kept.keys()][i], get length() { return kept.size; } }, m = LP.fromMistake({ id: 'a', question: 'How many pens?', answer: '24' });
  LP.cachePut(st, m, { question: 'q', options: o, correct: 0, answer: '24' }); assert.equal(LP.cacheGet(st, m).correct, 1);
});
test('🔘 the option tapped: a key that begins with "A" or a number is not a label, and a key that names no option marks nobody wrong', () => {
  const opts = (...t) => t.map((text, i) => ({ label: String(i + 1), text }));
  const abc = (...t) => t.map((text, i) => ({ label: 'ABCD'[i], text }));
  assert.equal(LP.optionVerdict('3 cm', opts('3 cm', '5 cm', '7 cm'), 2), false);
  assert.equal(LP.optionVerdict('3 cm', opts('3 cm', '5 cm', '7 cm'), 0), true);
  assert.equal(LP.optionVerdict('A magnet attracts iron', abc('A mirror', 'A magnet attracts iron'), 0), false);
  assert.equal(LP.optionVerdict('A magnet attracts iron', abc('A mirror', 'A magnet attracts iron'), 1), true);
  assert.equal(LP.optionVerdict('(2) 21', opts('12', '21'), 1), true);
  assert.equal(LP.optionVerdict('2', opts('2', '4'), 1), null, 'option 2, or the option that says 2?');
  assert.equal(LP.optionVerdict('It gains heat', opts('It gains heat from the air', 'It loses heat'), 0), null);
});

test('the file never reaches a model or the network by itself', () => {
  assert.doesNotMatch(SRC, /fetch\(|XMLHttpRequest|askGemini|firebase/);
  const rhs = [...SRC.matchAll(/\.innerHTML\s*=\s*([^;]+);/g)].map(x => x[1].trim());
  assert.ok(rhs.length > 0);
  for (const r of rhs) assert.ok(r === "''" || r === 'html', 'innerHTML only ever clears, or takes the escaped sheet: ' + r);
  assert.match(CSS, /\.lpBack\.open \{ display: flex; \}/);
  assert.match(CSS, /\.lpBreak \{ break-before: page;/);
});

test('lo-practice.js, its CSS and this test are the same files in Study Buddy and Ans Key, wherever both are checked out', () => {
  const parent = new URL('../../', import.meta.url);
  for (const f of ['lo-practice.js', 'lo-practice.css', 'tools/lo-practice-tests.mjs']) {
    const here = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    for (const repo of ['tutor', 'anskey']) {
      let other;
      try { other = fs.readFileSync(new URL(repo + '/' + f, parent), 'utf8'); } catch (e) { continue; }
      assert.equal(other, here, repo + '/' + f + ' differs');
    }
  }
});

test('✍️ two parts of a key are both looked at, and a power, a root or π is part of the answer', () => {
  for (const [key, given] of [['p = 3, q = 4', 'p = 9, q = 4'], ['x = 50°, y = 60°', 'x = 10°, y = 60°'], ['Length = 6 cm, Breadth = 4 cm', 'Length = 9 cm, Breadth = 4 cm'],
    ['A = 5, B = 6', 'A = 6, B = 6'], ['p = 3, q = 4', '4'], ['6 girls and 4 boys', '6 boys and 4 girls'], ['5 m left', '5 m right'], ['3π', '3'], ['10²', '10'], ['√16', '16']]) {
    assert.notEqual(LP.answerMatches(key, given), true, given + ' for ' + key);
  }
  for (const [key, given] of [['p = 3, q = 4', 'p=3, q=4'], ['6 girls and 4 boys', '6 girls, 4 boys'], ['72 ÷ 3 = 24', '24'], ['12 cm²', '12 cm^2'], ['5 m left', '5 m'], ['7 r 2', '7 R 2']]) {
    assert.equal(LP.answerMatches(key, given), true, given + ' for ' + key);
  }
});

test('an algebra mistake is practised with algebra, and is not asked for twice', async () => {
  const m = LP.fromMistake(book({ question: 'Expand 4(2x − 3).', answer: '8x − 12', topic: 'Expansion' }));
  assert.ok(LP.algebraFits(m, { sub: 'math', level: 'P6' }));
  assert.ok(LP.algebraFits(LP.fromMistake(book()), { sub: 'math', level: 'S1' }));
  assert.ok(LP.algebraFits(LP.fromMistake(book()), { sub: 'math', level: 'P6', topic: 'Algebra' }));
  assert.ok(!LP.algebraFits(LP.fromMistake(book()), { sub: 'math', level: 'P6', topic: 'Fractions' }));
  assert.ok(!LP.algebraFits(m, { sub: 'science' }));
  const prompt = LP.practicePrompt(m, { sub: 'math', level: 'S1' });
  assert.doesNotMatch(prompt, /NEVER use algebra|model drawing|units and parts/i);
  const asks = [];
  const p = await LP.makePractice(m, { sub: 'math', level: 'S1' }, async (q, o) => { asks.push(o.system);
    return JSON.stringify({ question: 'Expand 5(3x − 2).', answer: '15x − 10', working: ['5 × 3x = 15x', '5(3x − 2) = 15x − 10'] }); }, JSON.parse);
  assert.equal(asks.length, 1);
  assert.match(asks[0], /secondary-school/);
  assert.equal(p.algebra, false);
});
