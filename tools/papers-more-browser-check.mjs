/* 📄 SCAN WORKSHEET and 🔎 MISTAKES ANALYSIS, the fourth and the fifth button of Polymath Papers, in a real browser (v1.124.0):
   a laptop, an iPad standing up and a phone. A made-up family with a book of thirty mistakes; what stands in is the account,
   the database, the AI and Da Vinci's marking: nothing leaves this machine. What they do without a browser is
   tools/mistakes-analysis-tests.mjs and tools/scan-sheet-tests.mjs.
   Run: PW=<playwright index.mjs> node tools/papers-more-browser-check.mjs
   SHOTS=<dir> also saves screenshots. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const modulePath = process.env.PW || '/opt/node22/lib/node_modules/playwright/index.mjs';
const pw = await import(modulePath.startsWith('file:') ? modulePath : pathToFileURL(path.resolve(modulePath)).href);
const chromium = pw.chromium || (pw.default && pw.default.chromium);
const browser = await chromium.launch({ ...(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {}) });
const server = createServer((req, res) => {
  const file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if ((file !== root && !file.startsWith(root + path.sep)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  res.end(fs.readFileSync(file));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const shots = process.env.SHOTS || '', errors = [];
const shot = async (page, name) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, name + '.png') }); } };

/* Runs IN the page: the family, the book, and everything that would leave the machine. */
function world() {
  try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
  const T = window.T = { writes: [], asked: [], fed: [], said: [] };
  const paint = (w, h, colour) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = colour; g.fillRect(w * .1, h * .1, w * .5, h * .6); g.strokeStyle = '#000'; g.lineWidth = 6; g.strokeRect(w * .1, h * .1, w * .8, h * .8); return c.toDataURL('image/png'); };
  T.photos = [paint(600, 850, '#36c'), paint(850, 600, '#c63')];
  const figure = paint(900, 420, '#d00000'), none = { exists: false, data: () => null, forEach() {} };
  const doc = () => ({ get: async () => none, set: async () => {}, update: async () => {}, onSnapshot: () => () => {} });
  const coll = () => ({ doc, get: async () => none, where: coll, orderBy: coll, limit: coll, onSnapshot: () => () => {} });
  window.firebase = window.firebase || {}; firebase.firestore = firebase.firestore || {}; firebase.firestore.FieldValue = firebase.firestore.FieldValue || { serverTimestamp: () => 'now', delete: () => null, increment: () => 0 };
  db = { collection: coll, doc, runTransaction: async f => f({ get: async () => none, set() {}, update() {} }), batch: () => ({ set() {}, update() {}, delete() {}, commit: async () => {} }) };
  storage = { ref: () => ({ getDownloadURL: async () => figure, putString: async () => {}, delete: async () => {} }) };
  libsReady = () => true; loadMistakes = async () => {}; loadWorksheets = async () => {}; loadTeachingNotes = async () => null; mistakeMirrorSync = async () => null; usageNote = () => {}; usageAdd = () => {};
  mistakesCollRef = () => ({ doc: id => ({ update: async p => { T.writes.push([id, JSON.parse(JSON.stringify(p))]); }, set: async () => {} }) });
  window.aiReady = () => true;
  window.askGemini = async (prompt, opts) => { const n = (prompt.match(/^--- \d+ ---$/gm) || []).length; T.asked.push({ n, images: (opts.images || []).length }); return JSON.stringify({ remarks: Array.from({ length: n }, (_, i) => ({ n: i + 1, remark: 'You left out a step. Next time, write the unit beside every number.' })) }); };
  const say = toast; toast = (m, ms) => { T.said.push(String(m)); return say(m, ms); };
  scanAllowed = () => ({ ok: true, why: '' });
  DaVinci.feed = async (source, choice, told) => {
    const sizes = []; for (let i = 0; i < source.count; i++) { told(i + 1, source.count); const p = await source.get(i); sizes.push(p && p.canvas ? [p.canvas.width, p.canvas.height, !!p.file] : null); }
    T.fed.push({ count: source.count, subject: choice.subject, sizes }); return { ok: true, pages: source.count, bad: [], left: [], over: 0, marked: true };
  };
  const topics = ['Fractions', 'Area and perimeter', 'Ratio'], day = 864e5, now = Date.now();
  mistakes = Array.from({ length: 30 }, (_, i) => ({ id: 'm' + (i + 1), key: 'k' + (i + 1), docId: 'p' + (i % 3), docName: '2025 P5 Mathematics End Of Year Examination, School ' + 'ABC'[i % 3], number: String(i + 1), level: 'P5', subject: i % 5 === 4 ? 'science' : 'math', type: i % 4 === 3 ? 'mcq' : 'open',
    question: 'Question ' + (i + 1) + '. Wendy has ' + (30 + i) + ' stickers and gives 6 to each of her friends. How many friends can she give stickers to, and how many stickers are left?', options: i % 4 === 3 ? [{ label: '1', text: '5' }, { label: '2', text: '6' }] : [], option: '', studentAnswer: i % 6 === 5 ? '' : String(4 + i) + ' friends', skipped: i % 6 === 5, answer: (5 + i) + ' friends', explanation: 'Divide by 6, and what is left over is the remainder.', feedback: 'Check your division.',
    verdict: 'wrong', marks: '0/2', topic: topics[i % 3], blocks: i % 3 === 0 ? [{ type: 'text', text: 'Look at the figure for question ' + (i + 1) + '.' }, { type: 'image', path: 'u/fig' + i + '.png' }] : [], imagePath: '', shot: '', cropV: 4, clean: { v: 1, state: 'done' },
    cleared: i === 3, run: i === 4 ? 1 : 0, due: i === 4 ? now + 10 * day : 0, remark: i === 1 ? 'My own remark.' : '', remarkBy: i === 1 ? 'me' : '', createdAt: { toMillis: () => now - i * day, seconds: Math.floor((now - i * day) / 1000) } }));
  currentUser = { uid: 'u', email: 'family@example.test', displayName: 'Test Family', getIdToken: async () => 't' }; mistReadFor = 'u'; mistUnread = false;
  myStudents = [{ name: 'Mei Test', level: 'P5', subject: 'both' }]; _activeIdx = 0; worksheets = []; worksheetsLoaded = assignmentsLoaded = true;
  showView('home'); renderAuth(); renderWorksheets(); renderMistakes();
}
async function open(viewport, touch) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: touch ? 2 : 1, hasTouch: !!touch, isMobile: !!touch, acceptDownloads: true }), page = await ctx.newPage();
  page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(viewport.width + ': ' + e.message));
  await page.route('https://**/*', r => r.abort());
  await page.goto('http://127.0.0.1:' + server.address().port + '/papers.html', { waitUntil: 'networkidle' });
  await page.evaluate(world); await page.waitForTimeout(250);
  return { ctx, page };
}
/* Nothing runs off the side: the page itself, and everything that is pressed or typed in. */
const sideways = page => page.evaluate(() => { const bad = []; if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page ' + document.documentElement.scrollWidth); const v = document.getElementById('homeView'); if (v.scrollWidth > v.clientWidth + 1) bad.push('screen ' + v.scrollWidth + ' > ' + v.clientWidth);
  v.querySelectorAll('button, select, input, textarea, h1, img').forEach(n => { if (!n.checkVisibility() || n.classList.contains('ssFile')) return; const r = n.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1)) bad.push((n.id || n.className || n.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }); return bad; });
const row = (page, id) => page.locator('.maRow[data-id="' + id + '"]');
const tick = (page, id) => row(page, id).locator('.maTick input').click();
const writes = (page, id) => page.evaluate(i => T.writes.filter(w => w[0] === i).map(w => w[1].remark), id);

try {
  for (const [name, viewport, touch] of [['laptop', { width: 1280, height: 800 }, false], ['ipad', { width: 820, height: 1180 }, true], ['phone', { width: 390, height: 844 }, true]]) {
    const { ctx, page } = await open(viewport, touch);

    /* ① Five buttons, and nothing else. */
    const seen = await page.evaluate(() => [...document.querySelectorAll('#homeView button, #homeView a, #homeView input, #homeView select')].filter(n => n.checkVisibility()).map(n => n.id));
    assert.deepEqual(seen, ['paNew', 'paMistakes', 'paContinue', 'paScan', 'paAnalysis'], name);
    const sizes = await page.evaluate(() => ['paNew', 'paMistakes', 'paContinue', 'paScan', 'paAnalysis'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.bottom)]; }));
    sizes.forEach(([w, h, b]) => assert.ok(w >= 200 && h >= 56 && b <= viewport.height, name + ': ' + JSON.stringify(sizes))); assert.deepEqual(await sideways(page), [], name + ' home'); assert.match(await page.locator('#paAnalysis').textContent(), /Look back on all 30/); await shot(page, name + '-1-home');

    /* ② The table; on a narrow screen the same rows as cards. */
    await page.locator('#paAnalysis').click(); await page.waitForSelector('.maRow'); assert.equal(await page.locator('.maRow').count(), 25); assert.equal(await page.locator('#paTitle').textContent(), 'Mistakes analysis');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.maRow')).display), name === 'laptop' ? 'table-row' : 'grid'); await page.waitForFunction(() => { const i = document.querySelector('.maRow img'); return i && i.naturalWidth > 0; });
    assert.deepEqual(await sideways(page), [], name + ' analysis'); await shot(page, name + '-2-analysis');
    const small = await page.evaluate(() => [...document.querySelectorAll('.maRow')].slice(0, 3).flatMap(r => [...r.querySelectorAll('button, .maTick label')]).filter(n => n.checkVisibility() && n.getBoundingClientRect().height < 43).map(n => n.className)); assert.deepEqual(small.filter(c => !/mc/.test(c)), [], 'finger-sized');
    await page.locator('#maMore').click(); assert.equal(await page.locator('.maRow').count(), 30); assert.match(await row(page, 'm4').locator('.maChip').textContent(), /Sorted/); assert.match(await row(page, 'm5').locator('.maChip').textContent(), /Right once, back on/); assert.match(await row(page, 'm6').locator('.maWrote').textContent(), /Left blank/);
    await row(page, 'm1').locator('.maOpen').click(); assert.match(await row(page, 'm1').textContent(), /How to get there/); assert.equal(await page.evaluate(() => document.activeElement.className), 'paLink maOpen', 'the button keeps the keyboard'); assert.deepEqual(await sideways(page), []); await row(page, 'm1').locator('.maOpen').click();

    /* ③ A remark, typed while the page draws itself again. */
    const box = row(page, 'm3').locator('textarea'); await box.click(); await page.keyboard.type('I counted '); await page.evaluate(() => { mistakes = mistakes.map(m => Object.assign({}, m)); renderMistakes(); }); await page.waitForTimeout(120); await page.keyboard.type('the friends twice.');
    await page.evaluate(() => { renderMistakes(); }); await page.waitForTimeout(120); assert.equal(await box.inputValue(), 'I counted the friends twice.'); assert.equal(await page.evaluate(() => document.activeElement.closest('.maRow').dataset.id), 'm3');
    await page.waitForFunction(() => T.writes.some(w => w[0] === 'm3' && w[1].remark === 'I counted the friends twice.')); assert.equal(await page.evaluate(() => T.writes.filter(w => w[0] === 'm3').at(-1)[1].remarkBy), 'me'); await page.waitForFunction(() => /^Saved$/.test(document.querySelector('.maRow[data-id="m3"] .maSaid').textContent));

    /* ④ ✨ for the ticked ones that have none, and Undo on one that had. */
    for (const id of ['m2', 'm3', 'm6']) await tick(page, id); assert.match(await page.locator('.maEvery').textContent(), /3 of 30 ticked/); assert.equal(await page.locator('#maAi').textContent(), '✨ Write remarks for 1'); assert.deepEqual(await sideways(page), []); await page.locator('#maAi').click();
    await page.waitForFunction(() => T.writes.some(w => w[0] === 'm6')); await page.waitForFunction(() => T.said.some(t => /^1 remark written\. Read them/.test(t))); assert.deepEqual(await writes(page, 'm2'), [], 'a remark that is there is left alone'); assert.equal((await writes(page, 'm3')).at(-1), 'I counted the friends twice.'); assert.deepEqual(await page.evaluate(() => T.asked), [{ n: 1, images: 0 }]);
    assert.match(await row(page, 'm6').locator('textarea').inputValue(), /You left out a step/); assert.match(await row(page, 'm6').locator('.maSaid').textContent(), /Written by AI/); await shot(page, name + '-3-remarks');
    await row(page, 'm2').locator('button', { hasText: 'Write it again' }).click(); await page.waitForFunction(() => /You left out/.test(document.querySelector('.maRow[data-id="m2"] textarea').value)); const back = row(page, 'm2').locator('button', { hasText: 'Undo' }); await back.click(); await page.waitForFunction(() => document.querySelector('.maRow[data-id="m2"] textarea').value === 'My own remark.'); await page.waitForFunction(() => T.writes.filter(w => w[0] === 'm2').length === 2); assert.equal(await back.isVisible(), false);

    /* ⑤ Brought up again, and both kinds of PDF. */
    await page.locator('#maAgain').click(); await page.waitForSelector('#pracModal.open'); assert.equal(await page.locator('#pracTitle').textContent(), 'Try them again'); assert.deepEqual(await page.evaluate(() => prac.ids), ['m2', 'm3', 'm6']); await page.evaluate(() => pracClose());
    await page.locator('#maPdf').click(); assert.equal(await page.locator('#mpdfLook').getAttribute('aria-pressed'), 'true'); assert.equal(await page.locator('#mpdfKey').count(), 0); await page.locator('#mpdfGo').click(); await page.waitForSelector('#mpdfSaveBtn', { timeout: 20000 }); assert.equal(await page.locator('#mpdfWriteBtn').count(), 0, 'nothing to write on');
    const [saved] = await Promise.all([page.waitForEvent('download'), page.locator('#mpdfSaveBtn').click()]); assert.match(saved.suggestedFilename(), /^Looking back at my mistakes, .*\.pdf$/); const bytes = fs.readFileSync(await saved.path()).toString('latin1'); assert.ok(bytes.startsWith('%PDF-1.4') && /\/Title \(Looking back at my mistakes\)/.test(bytes)); await page.evaluate(() => mpdfShut());
    await page.locator('#maPdf').click(); await page.locator('#mpdfRedo').click(); assert.equal(await page.locator('#mpdfKey').count(), 1); await page.locator('#mpdfGo').click(); await page.waitForSelector('#mpdfWriteBtn', { timeout: 20000 }); assert.match(await page.locator('#mpdfBody').textContent(), /small code/); await page.evaluate(() => mpdfShut());

    /* ⑥ Only what is chosen. */
    await page.locator('#maSubject').selectOption('science'); assert.equal(await page.locator('.maRow').count(), 6); await page.locator('#maShow').selectOption('done'); assert.equal(await page.locator('.maRow').count(), 0); assert.match(await page.locator('.maAll').innerText(), /No mistake matches/); await page.locator('#maSubject').selectOption(''); await page.locator('#maShow').selectOption('all'); await page.locator('#maFind').fill('37 stickers'); assert.equal(await page.locator('.maRow').count(), 1); await page.locator('#maFind').fill('');

    /* ⑦ Scan worksheet: photos into the tray, one out again, a wrong file, and marked. */
    await page.locator('#paBack').click(); await page.locator('#paScan').click(); await page.waitForSelector('#ssFiles'); assert.equal(await page.locator('#ssPhoto').isVisible(), touch, 'the camera of a phone or an iPad'); assert.equal(await page.locator('#ssGo').isVisible(), false); assert.deepEqual(await sideways(page), [], name + ' scan'); await shot(page, name + '-4-scan');
    const photos = (await page.evaluate(() => T.photos)).map((u, i) => ({ name: 'page' + (i + 1) + '.png', mimeType: 'image/png', buffer: Buffer.from(u.split(',')[1], 'base64') }));
    await page.setInputFiles('#ssPick', photos); assert.equal(await page.locator('.ssItem').count(), 2); assert.equal(await page.locator('#ssGo').textContent(), 'Mark these 2 pages'); assert.deepEqual(await page.locator('.ssName').allTextContents(), ['Page 1', 'Page 2']); assert.ok(await page.locator('#ssSubject option').count() >= 2); await page.locator('#ssSubject').selectOption('science'); assert.deepEqual(await sideways(page), [], name + ' tray'); await shot(page, name + '-5-tray');
    await page.setInputFiles('#ssPick', [{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }]); assert.equal(await page.locator('.ssItem').count(), 2); assert.match(await page.locator('.ssSay').textContent(), /not a photo or a PDF/);
    await page.locator('.ssItem').first().locator('.ssOut').click(); assert.deepEqual(await page.locator('.ssName').allTextContents(), ['Page 1']); assert.equal(await page.locator('#ssGo').textContent(), 'Mark it'); await page.setInputFiles('#ssPick', photos[0]); assert.equal(await page.locator('.ssItem').count(), 2);
    await page.locator('#ssGo').click(); await page.waitForFunction(() => T.fed.length === 1 && !document.querySelector('.ssItem')); assert.deepEqual(await page.evaluate(() => T.fed[0]), { count: 2, subject: 'science', sizes: [[850, 600, false], [600, 850, false]] }, 'in the order of the tray, each its own way up'); assert.equal(await page.locator('#ssGo').isVisible(), false);
    await page.locator('#paBack').click(); assert.equal(await page.evaluate(() => PapersHome.panel()), 'home');
    await ctx.close(); console.log('✓ ' + name);
  }
  assert.deepEqual(errors, [], 'no page errors');
  console.log('Scan worksheet and Mistakes analysis: all checks passed.');
} finally { await browser.close(); server.close(); }
