/* ✂️ THE QUESTION'S OWN BAND (v1.98.0) — question-band.js's pure half and
   the wiring in index.html. Run: node --test tools/question-band-tests.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
require('../question-band.js');
const Q = globalThis.QBand;
const src = readFileSync(join(here, '..', 'question-band.js'), 'utf8');
const html = readFileSync(join(here, '..', 'index.html'), 'utf8');

const it = (s, x, y, h = 0.014, w = 0.05) => ({ s, x, y, h, w });

/* The page from Zhi Kai's screenshot: the end of Q9, the section line, Q10
   "Match." with its boxes, and the footer. */
function screenshotPage() {
  return [
    it('Primary 3 Mathematics Paper', 0.30, 0.025),
    it('9.', 0.08, 0.40), it('Wendy has 30 stickers. She gives 6 stickers to each friend.', 0.13, 0.40, 0.014, 0.6),
    it('How many friends can she give stickers to?', 0.13, 0.43, 0.014, 0.5),
    it('Wendy can give 6 stickers to', 0.20, 0.60, 0.014, 0.25), it('friends.', 0.59, 0.60),
    it('Questions 10 to 14 carry 2 marks each.', 0.12, 0.68, 0.014, 0.4),
    it('10.', 0.12, 0.72), it('Match.', 0.17, 0.72),
    it('3 + 3 + 3', 0.62, 0.75),
    it('3 x 10', 0.31, 0.78), it('10 + 10 + 10', 0.61, 0.80),
    it('7 + 7 + 7 + 7 + 7', 0.60, 0.84),
    it('5 x 7', 0.32, 0.87), it('5 + 5 + 5 + 5 + 5', 0.60, 0.89),
    it('4', 0.49, 0.955), it('www.sgexam.com', 0.75, 0.955, 0.012, 0.15)
  ];
}

test('a question number is read off its label, a part by its stem', () => {
  assert.equal(Q.numOf('10'), 10);
  assert.equal(Q.numOf('Q10'), 10);
  assert.equal(Q.numOf('13(a)'), 13);
  assert.equal(Q.numOf('13b'), 13);
  assert.equal(Q.numOf(''), 0);
  assert.equal(Q.numOf('abc'), 0);
});

test('a line starts a question only with the number as a question number', () => {
  assert.ok(Q.startsQ('10. Match.', 10, true));
  assert.ok(Q.startsQ('10) Match.', 10, true));
  assert.ok(Q.startsQ('10 .', 10, true), 'pdf.js often splits the full stop off');
  assert.ok(Q.startsQ('10', 10, false), 'a lone number in the margin');
  assert.ok(Q.startsQ('Q10 Match', 10, false));
  assert.ok(!Q.startsQ('10 + 10 + 10', 10, false), 'working is not a question');
  assert.ok(!Q.startsQ('10 x 3', 10, false));
  assert.ok(!Q.startsQ('10 cm', 10, false), 'a measurement is not a question');
  assert.ok(!Q.startsQ('11. Next', 10, true), 'another number');
  assert.ok(!Q.startsQ('100. ', 10, true));
  assert.ok(!Q.startsQ('Questions 10 to 14 carry 2 marks each.', 10, false));
  assert.equal(Q.qNumOf('11. Find the', true), 11);
  assert.equal(Q.qNumOf('Questions 10 to 14', false), 0);
});

test('section lines and footers are told apart from the question', () => {
  assert.ok(Q.isSection({ s: 'Questions 10 to 14 carry 2 marks each.' }));
  assert.ok(Q.isSection({ s: 'Questions 15 - 18 carry 3 marks each' }));
  assert.ok(Q.isSection({ s: 'Section B' }));
  assert.ok(Q.isSection({ s: 'End of Paper' }));
  assert.ok(!Q.isSection({ s: 'Match.' }));
  assert.ok(Q.isFooter({ s: 'www.sgexam.com', y: 0.95 }));
  assert.ok(Q.isFooter({ s: '4', y: 0.95 }));
  assert.ok(Q.isFooter({ s: 'Go on to the next page', y: 0.85 }));
  assert.ok(!Q.isFooter({ s: '4', y: 0.5 }), 'a number half way down is not a footer');
});

test('Q10 from the screenshot: only Q10 — no Q9 tail, no section line, no footer', () => {
  const b = Q.locate(screenshotPage(), 10);
  assert.ok(b, 'found');
  assert.ok(b.top > 0.69 && b.top < 0.72, 'starts at the "10." line, below the section line: ' + b.top);
  assert.ok(b.bot > 0.9 && b.bot < 0.955, 'stops above the footer: ' + b.bot);
  assert.equal(b.why, 'footer');
});

test('Q9 stops at the section line', () => {
  const b = Q.locate(screenshotPage(), 9);
  assert.ok(b);
  assert.ok(b.top < 0.40 && b.top > 0.37);
  assert.ok(b.bot <= 0.68 && b.bot > 0.65, 'above "Questions 10 to 14…": ' + b.bot);
  assert.equal(b.why, 'section');
});

test('the next question in the same margin ends it; numbers inside the question do not', () => {
  const page = [
    it('3.', 0.08, 0.10), it('Find the total.', 0.13, 0.10),
    it('4', 0.40, 0.15), it('12', 0.09, 0.20, 0.014, 0.02),   // a number in a table at the left, not punctuated
    it('4.', 0.08, 0.40), it('Next one', 0.13, 0.40)
  ];
  const b = Q.locate(page, 3);
  assert.ok(Math.abs(b.bot - 0.394) < 0.01, 'ends above "4.": ' + b.bot);
  assert.equal(b.why, 'next');
});

test('a printed "10." beats a "10" that is something else', () => {
  const page = [
    it('10', 0.05, 0.20), it('cm', 0.08, 0.20),          // "10 cm" in the margin
    it('9.', 0.08, 0.10), it('Q nine', 0.13, 0.10),
    it('10.', 0.08, 0.50), it('Real ten', 0.13, 0.50),
    it('11.', 0.08, 0.70), it('Eleven', 0.13, 0.70)
  ];
  const b = Q.locate(page, 10);
  assert.ok(b.top > 0.47 && b.top < 0.5, 'the real Q10: ' + b.top);
  assert.ok(b.bot < 0.7);
});

test('a page with no such number, or no words at all, finds nothing', () => {
  assert.equal(Q.locate(screenshotPage(), 23), null);
  assert.equal(Q.locate([], 10), null);
  assert.equal(Q.locate(null, 10), null);
  assert.equal(Q.locate(screenshotPage(), 0), null);
});

test('a question continued over the page starts under the running header', () => {
  const page2 = [
    it('Primary 3 Mathematics Paper', 0.30, 0.025),
    it('(b) How many more?', 0.13, 0.12, 0.014, 0.3),
    it('Ans:', 0.6, 0.30),
    it('12.', 0.08, 0.40), it('Twelve', 0.13, 0.40)
  ];
  const b = Q.locate(page2, 11, { cont: true });
  assert.ok(b.top > 0.09 && b.top < 0.12, 'below the header: ' + b.top);
  assert.ok(b.bot < 0.40 && b.bot > 0.38);
  const fresh = [it('12.', 0.08, 0.10), it('Twelve', 0.13, 0.10)];
  assert.equal(Q.locate(fresh, 11, { cont: true }), null, 'a page that starts a new question carried nothing over');
});

test('pdf.js items are turned into page fractions, top down', () => {
  // A 600 × 800 page at scale 1: the viewport flips y.
  const vt = [1, 0, 0, -1, 0, 800];
  const items = Q.fromPdf([{ str: '10.', transform: [12, 0, 0, 12, 60, 200], width: 14, height: 12 },
                           { str: '   ', transform: [12, 0, 0, 12, 0, 0], width: 1 }], vt, 600, 800);
  assert.equal(items.length, 1, 'blank items are dropped');
  assert.ok(Math.abs(items[0].x - 0.1) < 1e-9);
  assert.ok(Math.abs(items[0].y - (800 - 200 - 12) / 800) < 1e-9, 'y is the top of the glyphs');
  assert.ok(Math.abs(items[0].h - 12 / 800) < 1e-9);
  // …and at scale 2 the fractions are the same.
  const two = Q.fromPdf([{ str: '10.', transform: [12, 0, 0, 12, 60, 200], width: 14 }], [2, 0, 0, -2, 0, 1600], 1200, 1600);
  assert.ok(Math.abs(two[0].x - 0.1) < 1e-9 && Math.abs(two[0].y - items[0].y) < 1e-9);
});

test('the ink box finds the drawing and ignores a speck', () => {
  const w = 20, h = 10, data = new Uint8ClampedArray(w * h * 4).fill(255);
  const dark = (x, y) => { const i = (y * w + x) * 4; data[i] = data[i + 1] = data[i + 2] = 0; };
  for (let x = 4; x <= 12; x++) { dark(x, 3); dark(x, 6); }
  dark(18, 9);                                              // one speck
  const b = Q.inkBox(data, w, h);
  assert.deepEqual(b, { x0: 4, y0: 3, x1: 12, y1: 6 });
  assert.equal(Q.inkBox(new Uint8ClampedArray(w * h * 4).fill(255), w, h), null);
});

test('the app uses it: filing, setting out again, and the old pictures', () => {
  assert.ok(html.includes('<script src="question-band.js?v=' + html.match(/var APP_VERSION = 'v([0-9.]+)';/)[1] + '"></script>'));
  assert.match(html, /band = await qbandCrop\(where\.src, m\)/, 'and the clean-up line cuts the same way');
  assert.match(html, /cropV: QB_V,\n\s*\/\/ ✨ Where it stands/, 'a new mistake is never cut again');
  assert.match(html, /if \(typeof qbQueue === 'function'\) qbQueue\(ids, true\);/, 'a practice session queues its own questions first');
  assert.match(html, /if \(view === 'mistake' && typeof qbSweep === 'function'\) qbSweep\(\);/, 'the book cuts a few old ones');
  assert.match(html, /if \(\(Number\(m\.cropV\) \|\| 0\) >= QB_V \|\| m\.imageOrig \|\| \(mcReady\(\) && MistakeClean\.pure\.wants\(m\)\)\) return false;/, 'never under the clean-up line');
  assert.match(html, /if \(tier !== 'question' && tier !== 'page'\) return false;/, 'blocks are left alone');
  // The old picture goes only after the new one is written.
  const recrop = html.slice(html.indexOf('async function qbRecrop('), html.indexOf('var _qbShowTimer'));
  assert.ok(recrop.indexOf('.set(patch, { merge: true })') < recrop.indexOf('storage.ref(oldPath).delete()'));
  // A picture being drawn on is not swapped under the pen.
  assert.match(html, /!\(pracDrawOf\(m\) && pracDrawOf\(m\)\.hasInk\(\)\)/);
});

test('no model, network or Firestore inside question-band.js', () => {
  assert.ok(!/askGemini|fetch\(|firebase|firestore|storage\./i.test(src));
});

test('the build prompt tells the model where a question starts and stops', () => {
  const { READ_SYSTEM } = require('../functions/mistake-clean-service.js');
  assert.match(READ_SYSTEM, /never takes in the end of the previous question/);
  assert.match(READ_SYSTEM, /Questions 10 to 14 carry 2 marks each/);
});

/* v1.110.0: what a question may begin with, and two questions side by side. */
test('a maths question that begins with a figure, a dollar sign, a fraction or Chinese is still a question', () => {
  for (const t of ['2. 345 + 67 = ____', '2. $4.50 is shared by 3 boys.', '2. 3/4 of 24 is', '2. ½ of 24', '2. ____ + 5 = 9', '2.$4.50 is', '2、小明有五个苹果', '2．小明有', '2.小明有', '2）小明', '2.'])
    assert.ok(Q.startsQ(t, 2, true), t);
  for (const t of ['2.12 kg', '2.5', '2:30 p.m.', '2) + 3 = 5', '2 + 3', '2 345', '2.5 m of wire']) assert.ok(!Q.startsQ(t, 2, true), t);
});
const sums = (texts, sep = '.') => texts.flatMap((t, i) => [it(i + 1 + sep, 0.08, 0.1 + i * 0.2, 0.014, 0.02), it(t, 0.13, 0.1 + i * 0.2, 0.014, 0.4)]);
test('…and it ends the one before it, on a page of sums and on a Chinese one', () => {
  const page = sums(['Siti has 45 beads and Ali has 67.', '345 + 67 = ____', '$4.50 is shared by 3 boys.', 'Which number is a factor of 18?']);
  for (const n of [1, 2, 3]) { const b = Q.locate(page, n); assert.ok(b && Math.abs(b.bot - (0.1 + n * 0.2)) < 0.02 && b.top > n * 0.2 - 0.12, n + ': ' + JSON.stringify(b)); }
  const zh = sums(['小明有五个苹果', '小华有八支铅笔', '妈妈买了十个鸡蛋'], '、');
  for (const n of [1, 2]) assert.equal(Q.locate(zh, n).why, 'next');
});
test('a number handed over in pieces is one number: "5.12 kg" is not question 5', () => {
  const page = [it('4.', 0.08, 0.1, 0.014, 0.015), it('A bag weighs', 0.13, 0.1), it('5.', 0.08, 0.2, 0.014, 0.0145), it('12 kg', 0.0945, 0.2), it('5.', 0.08, 0.5, 0.014, 0.015), it('Next', 0.13, 0.5)];
  assert.ok(Math.abs(Q.locate(page, 4).bot - 0.494) < 0.01);
});
test('options and answers close under a question do not end it, and are not questions', () => {
  const options = [it('5.', 0.08, 0.1), it('Which is the largest?', 0.13, 0.1), it('(1)', 0.11, 0.15), it('409', 0.16, 0.15), it('(2)', 0.11, 0.2), it('iron', 0.16, 0.2), it('1) 24', 0.11, 0.25), it('6) 24', 0.11, 0.3), it('6.', 0.08, 0.5), it('Next', 0.13, 0.5)];
  assert.ok(Math.abs(Q.locate(options, 5).bot - 0.494) < 0.01, JSON.stringify(Q.locate(options, 5)));
  const answers = [it('8.', 0.08, 0.1), it('Do these.', 0.13, 0.1), it('1.', 0.08, 0.2), it('5 m', 0.13, 0.2), it('2.', 0.08, 0.25), it('3 m', 0.13, 0.25), it('9.', 0.08, 0.5), it('Next', 0.13, 0.5)];
  assert.ok(Math.abs(Q.locate(answers, 8).bot - 0.494) < 0.01);
  assert.equal(Q.locate(answers, 1, { words: 'How long is the whole rope in metres?' }), null, 'an answer numbered 1 is not question 1');
  assert.equal(Q.locate(options, 2, { words: 'Which is the heaviest?' }), null, 'nor is option (2)');
});

const two = rows => rows.flatMap(([y, a, b]) => [...(a ? [it(a[0] + '.', 0.08, y, 0.014, 0.02), it(a[1], 0.12, y, 0.014, 0.3)] : []), ...(b ? [it(b[0] + '.', 0.54, y, 0.014, 0.02), it(b[1], 0.58, y, 0.014, 0.3)] : [])]);
test('two questions side by side are cut apart, across or down', () => {
  const across = [...two([[0.15, [1, 'A box holds 3 rows.'], [2, 'A tray holds 4 rows.']], [0.5, [3, '12 x 3 ='], [4, '13 x 4 =']]]), it('3', 0.49, 0.955)];
  for (const [n, l, bot] of [[1, 0, 0.494], [2, 0.532, 0.494], [3, 0, 0.949], [4, 0.532, 0.949]]) {
    const b = Q.locate(across, n); assert.ok(b && Math.abs(b.l - l) < 0.001 && Math.abs(b.bot - bot) < 0.01, n + ': ' + JSON.stringify(b)); assert.ok(l ? b.r === 1 : b.r < 0.54);
  }
  const down = two([[0.15, [1, 'One'], [4, 'Four']], [0.35, [2, 'Two'], [5, 'Five']], [0.55, [3, 'Three'], [6, 'Six']]]);
  assert.ok(Q.locate(down, 5).l > 0.5 && Q.locate(down, 2).l === 0);
});
test('the columns end at a section line and at a question the width of the page', () => {
  const page = [...two([[0.15, [1, 'One'], [2, 'Two']]]), it('3.', 0.08, 0.5, 0.014, 0.02), it('A long question that runs from one side of the paper to the other.', 0.12, 0.5, 0.014, 0.75)];
  const b = Q.locate(page, 2), c = Q.locate(page, 3);
  assert.ok(b.l > 0.5 && Math.abs(b.bot - 0.494) < 0.01, JSON.stringify(b)); assert.ok(c && c.l === undefined, 'question 3 is the whole width');
  const sec = Q.locate([...two([[0.15, [1, 'One'], [2, 'Two']]]), it('Section B', 0.08, 0.5)], 2); assert.ok(Math.abs(sec.bot - 0.494) < 0.01);
});
test('options in two columns, a table and a list of answers are not two columns of questions', () => {
  const mcq = sep => [7, 8].flatMap((n, k) => [it(n + '.', 0.08, 0.1 + k * 0.4, 0.014, 0.02), it('Which one is right?', 0.13, 0.1 + k * 0.4, 0.014, 0.3), ...[[1, 3], [2, 4]].flatMap(([a, b], r) => [it(sep(a), 0.13, 0.15 + k * 0.4 + r * 0.05, 0.014, 0.02), it('24', 0.18, 0.15 + k * 0.4 + r * 0.05), it(sep(b), 0.54, 0.15 + k * 0.4 + r * 0.05, 0.014, 0.02), it('36', 0.6, 0.15 + k * 0.4 + r * 0.05)])]);
  for (const sep of [n => '(' + n + ')', n => n + ')', n => n + '.']) for (const n of [7, 8]) { const b = Q.locate(mcq(sep), n); assert.ok(b && b.l === undefined, sep(1) + ' ' + n); if (n === 7) assert.ok(Math.abs(b.bot - 0.494) < 0.01 || sep(1) === '1.', JSON.stringify(b)); }
  const table = [it('9.', 0.08, 0.1, 0.014, 0.02), it('Look at the table.', 0.13, 0.1, 0.014, 0.3), it('12', 0.13, 0.2), it('10', 0.54, 0.2), it('13', 0.13, 0.25), it('11', 0.54, 0.25)];
  assert.equal(Q.locate(table, 9).l, undefined);
});
test('"4(a)", "4a)" and "4 (a)" end question 3 of a paper that prints "3."; a sum or an option does not', () => {
  const page = (...mid) => [it('3.', 0.08, 0.1, 0.014, 0.015), it('Find the sum of the two numbers.', 0.13, 0.1, 0.014, 0.4), ...mid, it('5.', 0.08, 0.8, 0.014, 0.015), it('A box has 3 pens.', 0.13, 0.8)];
  for (const [num, rest] of [['4(a)', 'Find the area.'], ['4a)', 'Find the area.'], ['4', '(a) Find the area.'], ['4 (a)', ''], ['4(i)', 'Find the area.'], ['4（a）', 'Find the area.']]) {
    const b = Q.locate(page(it(num, 0.08, 0.4, 0.014, 0.03), ...(rest ? [it(rest, 0.13, 0.4, 0.014, 0.3)] : [])), 3); assert.ok(Math.abs(b.bot - 0.394) < 0.01, num + ': ' + JSON.stringify(b));
  }
  for (const mid of [it('4 (apples)', 0.08, 0.4), it('7(a) Find', 0.08, 0.4), it('(4) (a) blue', 0.08, 0.4), it('4 cm', 0.08, 0.4), it('4(a) Find', 0.2, 0.4)]) assert.ok(Q.locate(page(mid), 3).bot > 0.7, mid.s);
});
test('a Chinese paper with no stop after the number: "6 小明有", "Q6 小明有", and never "6 个" or "6 元"', () => {
  for (const q of ['', 'Q']) {
    const page = [5, 6, 7].flatMap((n, i) => [it(q + n + ' ' + ['小明有很多铅笔', '小华跑得很快', '妈妈买了鸡蛋'][i], 0.08, 0.1 + i * 0.25, 0.014, 0.4), it('6 个苹果', 0.08, 0.15 + i * 0.25), it('7 小时', 0.08, 0.18 + i * 0.25)]);
    for (const [n, w] of [[5, '小明有很多铅笔'], [6, '小华跑得很快']]) { const b = Q.locate(page, n, { words: w }); assert.ok(b && Math.abs(b.bot - (0.1 + (n - 4) * 0.25 - 0.006)) < 0.01 && b.top < 0.1 + (n - 5) * 0.25, q + n + ': ' + JSON.stringify(b)); }
  }
});
