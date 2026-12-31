/* 📄 Scan worksheet, Papers' fourth button (scan-sheet.js): what goes into the tray, in which order, and what is said. No browser, no network.
   How a photo becomes a page is davinci-suite.mjs's. Run: node --test tools/scan-sheet-tests.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../scan-sheet.js');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let made = 0;
const f = (name, type = '', size = 1000) => ({ name, type, size, lastModified: ++made });

test('photos and PDFs are known by their type, or by their name when the computer gives none', () => {
  for (const [x, want] of [[f('a.jpg', 'image/jpeg'), 'photo'], [f('IMG_1.HEIC'), 'photo'], [f('b.HEIF', 'image/heif'), 'photo'], [f('scan.PDF'), 'pdf'], [f('scan', 'application/pdf'), 'pdf'], [f('scan.pdf', 'application/octet-stream'), 'pdf'],
    [f('photo.pdf', 'image/png'), 'photo'], [f('logo.svg', 'image/svg+xml'), ''], [f('work.docx', 'application/msword'), ''], [f('notes.txt', 'text/plain'), ''], [f('noname'), ''], [null, '']]) assert.equal(S.kindOf(x), want, x && x.name);
});
test('the tray takes what can be scanned, in the order it was picked, and says why the rest is not there', () => {
  const a = f('1.jpg', 'image/jpeg'), b = f('2.pdf', 'application/pdf'), got = S.sift([], [a, f('x.docx', 'application/msword'), b, f('empty.jpg', 'image/jpeg', 0), f('huge.pdf', 'application/pdf', S.BIGGEST + 1)]);
  assert.deepEqual(got.take.map(t => [t.file.name, t.kind]), [['1.jpg', 'photo'], ['2.pdf', 'pdf']]);
  assert.match(got.why[0], /^2 files are not photos or PDFs/); assert.match(got.why[1], /too big/); assert.equal(got.why.length, 2);
  assert.deepEqual(S.sift([], []), { take: [], why: [] }); assert.deepEqual(S.sift([], null), { take: [], why: [] });
});
test('the same photo is not scanned twice, but two photos with one name are two: an iPad calls every one image.jpg', () => {
  const a = f('image.jpg', 'image/jpeg'), b = f('image.jpg', 'image/jpeg'), one = S.sift([], [a, b]); assert.equal(one.take.length, 2);
  const again = S.sift(one.take, [a]); assert.equal(again.take.length, 0); assert.match(again.why[0], /in the list already/); assert.equal(S.sift([], [a, a]).take.length, 1);
});
test('no more than one scan holds, and it says how many were left out', () => {
  const lots = Array.from({ length: 15 }, (_, i) => f(i + '.jpg', 'image/jpeg')), got = S.sift([], lots); assert.equal(got.take.length, S.PAGES); assert.match(got.why.join(' '), /holds 12 pages, so 3 were left out/);
  assert.match(S.sift(got.take, [f('one.jpg', 'image/jpeg')]).why.join(' '), /so 1 was left out/);
});
test('every page in order: photos where they stand, a PDF’s own pages one after another, a PDF that cannot be opened as none', () => {
  const p = S.sift([], [f('a.jpg', 'image/jpeg'), f('b.pdf'), f('c.pdf'), f('d.jpg', 'image/jpeg')]).take, n = new Map([[p[1], 3], [p[2], 0]]);
  assert.deepEqual(S.pagesOf(p, t => n.get(t)).map(x => [x.item.file.name, x.page]), [['a.jpg', 0], ['b.pdf', 1], ['b.pdf', 2], ['b.pdf', 3], ['d.jpg', 0]]); assert.deepEqual(S.pagesOf([p[1]], () => undefined), []);
});
test('what is said is plain, and right for one and for many', () => {
  const t = (...k) => k.map(kind => ({ kind })); assert.equal(S.nameWords(t('photo')), '1 photo'); assert.equal(S.nameWords(t('photo', 'photo', 'pdf')), '2 photos and 1 PDF'); assert.equal(S.nameWords([]), '');
  assert.equal(S.endWords({ bad: [], left: [], over: 0 }), ''); assert.match(S.endWords({ bad: [2], left: [], over: 0 }), /^Page 3 could not be opened/); assert.match(S.endWords({ bad: [], left: [0, 1, 4], over: 0 }), /^Pages 1, 2 and 5 did not show a worksheet, so they were left out/); assert.match(S.endWords({ bad: [], left: [], over: 4 }), /The other 4 are waiting in Scan worksheet/);
  const pdf = { kind: 'pdf', pages: 20 }, pic = { kind: 'photo' }, all = S.pagesOf([pic, pdf], x => x.pages); assert.equal(all.length, 21); assert.deepEqual(S.rest([pic, pdf], all, 12), [pdf]); assert.equal(pdf.from, 12); assert.equal(S.pagesOf([pdf], x => x.pages).length, 9); assert.deepEqual(S.rest([pdf], S.pagesOf([pdf], x => x.pages), 9), []);
});
test('its limits are Da Vinci’s own, it saves and uploads nothing, and the page is told what is sent', () => {
  const code = read('scan-sheet.js'), core = createRequire(import.meta.url)('../davinci-core.js'), bare = code.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(S.PAGES, core.LIMITS.maxPages); assert.ok(!/localStorage|storage\.ref|firebase|askGemini|fetch\(/.test(bare)); assert.match(code, /When its edges cannot be made out, all of the photo goes/); assert.match(bare, /D\.feed\(/);
});
