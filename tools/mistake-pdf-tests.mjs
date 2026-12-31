/* 📄 MISTAKES AS A PDF (v1.122.0): mistake-pdf.js on its own, and how index.html feeds it.
   Where everything goes is worked out here with a ruler made of numbers; the file is read
   back byte by byte, as a PDF reader would. What the pages LOOK like is
   tools/mistake-pdf-browser-check.mjs, in a real Chromium.
   Run: node --test tools/mistake-pdf-tests.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('index.html'), src = read('mistake-pdf.js');
const ctx = vm.createContext({ console, setTimeout, atob, Uint8Array });
vm.runInContext(src, ctx);
const M = ctx.MistakePdf;
/* A Chinese character is a square, a letter about half of one. */
const measure = (text, size) => Array.from(text).reduce((n, c) => n + (c.charCodeAt(0) > 0x2e7f ? 1 : c === ' ' ? 0.28 : 0.52) * size, 0);
const sum = (n, more = {}) => ({ was: 'Was question ' + n + ', Paper worksheet, 31 Dec', marks: 2, subject: 'math', answer: String(284 + n), parts: [{ t: 'text', text: 'The sum of two numbers is 918. One of the numbers is ' + (634 - n) + '. What is the other number?' }], ...more });
const pic = (width, height) => ({ width, height });
const all = pages => pages.flatMap((p, i) => p.map(t => ({ ...t, page: i })));

test('words are broken into lines that fit, and a line break in the question is kept', () => {
  const long = 'Wendy has 30 stickers. She gives 6 stickers to each of her friends. How many friends can she give stickers to? '.repeat(4).trim();
  const lines = M.wrap(long, 300, 11.5, false, measure);
  assert.ok(lines.length > 5); lines.forEach(l => { assert.ok(measure(l, 11.5) <= 300, l); assert.equal(l, l.trim()); });
  assert.equal(lines.join(' '), long, 'and not a word is lost');
  assert.deepEqual([...M.wrap('Which is true?\nA: It melts.\nB: It boils.', 300, 11.5, false, measure)], ['Which is true?', 'A: It melts.', 'B: It boils.']);
  assert.deepEqual([...M.wrap('', 300, 11.5, false, measure)], ['']);
  const web = M.wrap('x' + 'y'.repeat(300), 200, 11.5, false, measure);
  assert.ok(web.length > 5 && web.every(l => measure(l, 11.5) <= 200), 'one word wider than the page is broken'); assert.equal(web.join(''), 'x' + 'y'.repeat(300));
});

test('Chinese is broken between characters, and no line begins with a full stop or a closing bracket', () => {
  const text = '小明有二十四个苹果，他把其中的八分之三送给了小华（他的同学），剩下的平均分给三个弟弟。每个弟弟得到几个苹果？'.repeat(3), lines = M.wrap(text, 220, 11.5, false, measure);
  assert.ok(lines.length > 6); assert.equal(lines.join(''), text);
  lines.forEach(l => { assert.ok(measure(l, 11.5) <= 220 + 2 * 11.5, 'a stop may hang, nothing else: ' + l); assert.doesNotMatch(l, /^[，。）？！、]/); });
});

test('room to write follows what the question is worth, and what kind of answer it wants', () => {
  assert.ok(M.roomFor({ subject: 'math', marks: 4 }).h > M.roomFor({ subject: 'math', marks: 1 }).h + 100);
  assert.equal(M.roomFor({ subject: 'math', marks: 2 }).kind, 'work'); assert.equal(M.roomFor({ subject: 'science', marks: 2 }).kind, 'lines');
  assert.equal(M.roomFor({ subject: 'science', mcq: true }).kind, 'bracket'); assert.ok(M.roomFor({ subject: 'math', mcq: true }).h > M.roomFor({ subject: 'science', mcq: true }).h, 'a maths one is worked out first');
  for (const marks of [0, undefined, NaN, -3, 99]) { const h = M.roomFor({ subject: 'math', marks }).h; assert.ok(h >= 100 && h <= 340, marks + ': ' + h); }
});

test('a figure is never blown up, never wider than the page, and keeps its shape', () => {
  for (const [w, h, wide] of [[120, 80, false], [1600, 900, false], [900, 1600, false], [1600, 2200, true], [400, 300, true]]) {
    const s = M.picSize(pic(w, h), wide, 477); assert.ok(Math.abs(s.w / s.h - w / h) < 0.01); assert.ok(s.w <= 477.01 && s.h <= 460); if (!wide) assert.ok(s.w <= w);
  }
  assert.equal(M.picSize(null, true, 400), null); assert.equal(M.picSize(pic(0, 10), true, 400), null);
});

test('every question is on the sheet, in order, inside the page, with its room to write beside it', () => {
  const questions = Array.from({ length: 14 }, (_, i) => sum(i + 1, i % 3 === 0 ? { parts: [{ t: 'text', text: 'Look at the figure.' }, { t: 'pic', pic: pic(1600, 700) }, { t: 'text', text: 'What is the area of the shaded part?' }] } : i % 3 === 1 ? { mcq: true, subject: 'science', parts: [{ t: 'text', text: 'Which of these conducts heat best?' }, { t: 'opts', rows: ['(1)  wood', '(2)  copper', '(3)  plastic', '(4)  wool'] }] } : {}));
  const pages = M.plan({ title: 'Try these again', sub: 'x', questions }, measure), things = all(pages);
  assert.deepEqual([...things.filter(t => t.n).map(t => t.n)], questions.map((_, i) => i + 1));
  assert.equal(things.filter(t => t.k === 'room').length, 14); assert.equal(things.filter(t => t.k === 'pic').length, 5);
  things.forEach(t => { assert.ok(t.y >= 40 && t.y + (t.k === 'gap' ? 0 : t.h) <= M.LAST + 0.5, JSON.stringify({ k: t.k, y: t.y, h: t.h })); if (t.k === 'pic') assert.ok(t.x + t.w <= M.PAGE.w - 40); });
  pages.forEach(p => { let y = 0; p.forEach(t => { assert.ok(t.y >= y - 0.01, 'nothing over anything else'); y = t.y + t.h; }); });
  // Its number, its words, its picture and its room are all on the one page, for every one of them.
  let at = null; things.forEach(t => { if (t.n) at = t.page; else if (at !== null) assert.equal(t.page, at, 'question parted'); });
  assert.ok(pages.length <= 7, pages.length + ' pages');
});

test('a page is not left half empty for want of a little room to write, and never less than half of it is given up', () => {
  for (let marks = 1; marks <= 6; marks++) { const questions = Array.from({ length: 10 }, (_, i) => sum(i + 1, { marks })), rooms = all(M.plan({ questions }, measure)).filter(t => t.k === 'room'), full = M.roomFor(questions[0]).h; assert.equal(rooms.length, 10); rooms.forEach(r => assert.ok(r.h >= full * 0.59, marks + ': ' + r.h + ' of ' + full)); }
});

test('a question longer than a page runs on, and loses nothing', () => {
  const text = Array.from({ length: 90 }, (_, i) => 'Line ' + (i + 1) + ' of the passage.').join('\n'), things = all(M.plan({ questions: [sum(1), sum(2, { parts: [{ t: 'text', text }, { t: 'pic', pic: pic(1200, 1200) }] }), sum(3)] }, measure));
  assert.equal(things.filter(t => /^Line \d+ of/.test(t.text || '')).length, 90); assert.equal(things.filter(t => t.k === 'room').length, 3); things.forEach(t => assert.ok(t.y + (t.k === 'gap' ? 0 : t.h) <= M.LAST + 0.5));
});

test('the answers are on pages of their own, only when asked for', () => {
  const q = { questions: [sum(1), sum(2, { answer: '' })] }, without = M.plan(q, measure), key = M.plan({ ...q, key: true }, measure);
  assert.ok(!all(without).some(t => t.text === 'Answers' || t.text === '285')); assert.equal(key.length, without.length + 1);
  const last = key[key.length - 1].map(t => t.text); assert.equal(last[0], 'Answers'); assert.ok(last.includes('285')); assert.ok(last.includes('(no answer was kept)'));
  assert.ok(!all(key.slice(0, -1)).some(t => t.text === '285'), 'and not beside the question');
});

test('a question with nothing left of it says so, and is not a bare number', () => {
  const things = all(M.plan({ questions: [{ parts: [] }, { was: 'Was question 4', parts: [{ t: 'text', text: '  ' }, { t: 'pic', pic: null }, null] }] }, measure)); assert.equal(things.filter(t => /words were not kept/.test(t.text || '')).length, 2); assert.equal(things.filter(t => t.n).length, 2);
});

/* ---- v1.124.0: a code over each question, and a sheet to look back on ---- */
test('the code stands over its question, black and big enough for a camera, with where it is from beside it', () => {
  const pages = M.plan({ questions: [sum(1, { code: '#K7M2P' }), sum(2, { code: '#9XWQ4', was: 'Was question 12, ' + 'A very long name of a paper from a school '.repeat(6) })] }, measure), codes = all(pages).filter(t => /^#/.test(t.text || ''));
  assert.deepEqual([...codes.map(t => t.text)], ['#K7M2P', '#9XWQ4']); codes.forEach(t => { assert.ok(t.size >= 10 && t.bold && !t.grey); assert.ok(t.x + 58 + measure(t.note, 8.5) <= M.PAGE.w - 40, 'never off the page'); }); assert.equal(codes[0].note, 'Was question 1, Paper worksheet, 31 Dec'); assert.match(codes[1].note, /^Was question 12, .*…$/); assert.equal(codes[0].n, 1);
  assert.equal(all(M.plan({ questions: [{ code: '#K7M2P', parts: [] }] }, measure)).filter(t => /words were not kept/.test(t.text || '')).length, 1, 'a code alone is no question');
  const said = [], ctx2 = new Proxy({}, { get: (o, k) => k === 'fillText' ? (t, x, y) => said.push([t, x, y]) : () => {}, set: () => true }); M.draw(ctx2, pages[0], {}); const c = said.find(x => x[0] === '#K7M2P'), n = said.find(x => /^Was question 1,/.test(x[0])); assert.ok(n[1] > c[1] + measure('#K7M2P', 10.5) && n[2] === c[2], 'on one line, side by side');
});
const look = (n, more = {}) => sum(n, { code: '', look: [{ label: 'What I wrote', text: '12' }, { label: 'Right answer', text: '14' }, { label: 'How to get there', text: 'Three units are 12, so one unit is 4. '.repeat(4) }, { label: 'My remark', text: n % 2 ? 'I forgot the unit.' : '', lines: 3 }], ...more });
test('a sheet to look back on: what was written, the answer and the remark, lines only where there is no remark, and no name or score to fill in', () => {
  const things = all(M.plan({ title: 'Looking back at my mistakes', look: true, questions: Array.from({ length: 9 }, (_, i) => look(i + 1)) }, measure)), words = things.map(t => t.text || '');
  assert.equal(things.filter(t => t.k === 'fields').length, 0); assert.deepEqual([...things.filter(t => t.n).map(t => t.n)], [1, 2, 3, 4, 5, 6, 7, 8, 9]); for (const l of ['What I wrote', 'Right answer', 'How to get there', 'My remark']) assert.equal(words.filter(w => w === l).length, 9);
  const rooms = things.filter(t => t.k === 'room'); assert.equal(rooms.length, 4); rooms.forEach(r => assert.equal(r.kind, 'lines')); assert.equal(words.filter(w => w === 'I forgot the unit.').length, 5); assert.ok(!words.some(w => /^#/.test(w))); things.forEach(t => assert.ok(t.y + (t.k === 'gap' ? 0 : t.h) <= M.LAST + 0.5));
});
test('…long explanations run over the page whole, and a heading is never left alone at the foot of one', () => {
  for (let lines = 20; lines < 60; lines++) { const text = Array.from({ length: lines }, (_, i) => 'Step ' + (i + 1) + '.').join('\n'), pages = M.plan({ look: true, questions: [look(1, { look: [{ label: 'How to get there', text }, { label: 'My remark', text: 'Slow down.' }, { label: 'Right answer', text: '' }] })] }, measure);
    assert.equal(all(pages).filter(t => /^Step \d+\.$/.test(t.text || '')).length, lines); pages.forEach(p => { const last = p.filter(t => t.k !== 'gap').at(-1); assert.ok(!(last && last.keep), lines + ': ' + (last && last.text)); }); assert.equal(all(pages).filter(t => t.text === 'Not kept').length, 1); }
});

/* A reader of PDFs: every address in the table at the end has to be where its object is. */
function readPdf(bytes) {
  const text = Buffer.from(bytes).toString('latin1'); assert.ok(text.startsWith('%PDF-1.4\n')); assert.ok(text.endsWith('%%EOF\n'));
  const start = Number(/startxref\n(\d+)\n/.exec(text)[1]); assert.equal(text.slice(start, start + 5), 'xref\n'); const count = Number(/^xref\n0 (\d+)\n/.exec(text.slice(start))[1]);
  const rows = text.slice(start).split('\n').slice(2, 2 + count); rows.forEach(r => assert.equal(r.length, 19, 'twenty bytes a row with its line end')); const at = rows.map(r => Number(r.slice(0, 10)));
  const object = n => { const s = text.slice(at[n]); assert.ok(s.startsWith(n + ' 0 obj\n'), 'object ' + n + ' is where the table says'); return s.slice(0, s.indexOf('\nendobj\n')); };
  for (let n = 1; n < count; n++) object(n);
  return { text, count, object };
}
test('the file is a PDF: A4 pages, each with its picture whole, and every address right', () => {
  const jpeg = n => Uint8Array.from({ length: 500 + n }, (_, i) => (i * 7 + n) & 255), pages = [jpeg(1), jpeg(2), jpeg(3)].map(j => ({ jpeg: j, w: 1488, h: 2105 }));
  const pdf = readPdf(M.file(pages, 'Try (these) again \\ 再试')); assert.match(pdf.object(2), /\/Count 3 \/Kids \[4 0 R 7 0 R 10 0 R\]/); assert.match(pdf.object(3), /\/Title \(Try \\\(these\\\) again \\\\ \)/);
  pages.forEach((p, i) => { const page = pdf.object(4 + i * 3), image = pdf.object(6 + i * 3); assert.match(page, /\/MediaBox \[0 0 595 842\]/); assert.match(page, new RegExp('/Contents ' + (5 + i * 3) + ' 0 R')); assert.match(image, new RegExp('/Width 1488 /Height 2105 .*/DCTDecode /Length ' + p.jpeg.length));
    const body = image.slice(image.indexOf('stream\n') + 7, image.lastIndexOf('\nendstream')); assert.equal(body, Buffer.from(p.jpeg).toString('latin1')); });
});

test('made from beginning to end on one canvas, which is emptied; stopped half way, there is no file', async () => {
  const made = [], drawn = [], document = { createElement() { const c = { width: 0, height: 0, getContext: () => new Proxy({ measureText: t => ({ width: t.length * 5 }), fillText: t => drawn.push(t) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true }), toDataURL: () => 'data:image/jpeg;base64,' + Buffer.from('page ' + made.length).toString('base64') }; made.push(c); return c; } };
  const sheet = { title: 'Try these again', foot: 'Polymath Learning Centre', key: true, questions: Array.from({ length: 9 }, (_, i) => sum(i + 1)) }, seen = []; const out = await M.make(document, sheet, { each: (n, of) => seen.push(n + '/' + of) });
  assert.equal(made.length, 1, 'one canvas, whatever the pages'); assert.equal(made[0].width + made[0].height, 0); assert.equal(seen.at(-1), out.pages + '/' + out.pages); assert.equal(readPdf(out.bytes).count, 4 + out.pages * 3); assert.ok(drawn.some(t => t.includes('Page 1 of ' + out.pages)));
  let n = 0; assert.equal(await M.make(document, sheet, { stop: () => ++n > 1 }), null); assert.equal(made[1].width, 0);
});

test('it knows nothing of the app, and index.html loads it, offers it in both apps, and lets go of the file', () => {
  assert.doesNotMatch(src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''), /askGemini|fetch\(|firebase|firestore|localStorage|storage\.|currentUser/i);
  const v = html.match(/var APP_VERSION = 'v([0-9.]+)';/)[1]; assert.ok(html.includes('<script src="mistake-pdf.js?v=' + v + '"></script>')); assert.ok(read('papers.html').includes('<script src="mistake-pdf.js?v=' + v + '"></script>'));
  assert.match(html, /pdf\.id = 'mistPdfBtn';/); assert.match(read('papers-home.js'), /'PDF to print', function \(\) \{ asPdf\(t\.key\); \}/);
  assert.match(html, /function mcReset\(\) \{[^\n]*if \(mpdf\) mpdfShut\(\); \}/, 'another account never finds the last one’s file'); assert.match(html, /else if \(m\.id === 'mpdfModal'\) mpdfShut\(\);/);
  const block = html.slice(html.indexOf('📄 MISTAKES AS A PDF (v1.122.0)\n   ---'), html.indexOf('/* THE ONE PLACE ANYTHING IN THIS APP IS COPIED.')); assert.ok(block.length > 3000);
  assert.equal(block.match(/handleUpload\(/g).length, 1, 'one way in, and only from its button'); assert.doesNotMatch(block, /askGemini|putString|\.set\(|\.update\(/); assert.match(block, /write\.id = 'mpdfWriteBtn'/); assert.doesNotMatch(block.replace(/\/\*[\s\S]*?\*\//g, '').match(/'[^'\n]*'/g).join(' '), /—/, 'plain words');
});
