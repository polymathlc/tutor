/* ✍️ WRITING AN ANSWER BY HAND, and 📄 THE MISTAKES AS A PDF, in a real browser (v1.122.0).
   A real pointer writes on a real sheet, the picture the marker is sent is looked at dot by
   dot, and the PDF's own pages are taken out of the file and looked at the same way. What
   stands in is the marker, Storage and the account: nothing leaves this machine.
   Run: PW=<playwright index.mjs> node tools/mistake-pdf-browser-check.mjs
   SHOTS=<dir> also saves screenshots. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const modulePath = process.env.PW || '/opt/node22/lib/node_modules/playwright/index.mjs';
const pw = await import(modulePath.startsWith('file:') ? modulePath : pathToFileURL(modulePath).href);
const chromium = pw.chromium || (pw.default && pw.default.chromium);
const browser = await chromium.launch({ ...(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {}) });
const server = createServer((req, res) => {
  const file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if ((file !== root && !file.startsWith(root + path.sep)) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
  const target = fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  res.setHeader('Content-Type', types[path.extname(target)] || 'application/octet-stream');
  res.end(fs.readFileSync(target));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const shots = process.env.SHOTS || '';
const shot = async (page, name) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, name + '.png') }); } };
const errors = [];

/* Runs IN the page: a made-up family, a made-up book, and a marker that says what it is told to. */
function world() {
  try { localStorage.clear(); } catch (e) {}
  const files = {}, T = window.T = { files, asked: [], say: { verdict: 'correct', feedback: 'Well worked out.' }, uploads: [] };
  const c = document.createElement('canvas'); c.width = 900; c.height = 420; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 420); g.fillStyle = '#d00000'; g.fillRect(80, 60, 300, 300); g.strokeStyle = '#000'; g.lineWidth = 6; g.strokeRect(80, 60, 740, 300);
  files['tutor-mistakes/u/fig.png'] = c.toDataURL('image/png');
  storage = { ref: p => ({ putString: async d => { files[p] = d; }, getDownloadURL: async () => { if (!files[p]) throw new Error('none'); return files[p]; }, delete: async () => { delete files[p]; } }) };
  mistakesCollRef = () => ({ doc: () => ({ set: async () => {}, update: async () => {} }) });
  mistakeMirrorSync = async () => null; usageNote = () => {}; usageAdd = () => {}; loadTeachingNotes = async () => null; loadMistakes = async () => {};
  handleUpload = async list => { T.uploads.push({ name: list[0].name, type: list[0].type, size: list[0].size, given: upGiven }); };
  window.aiReady = () => true;
  window.askGemini = async (prompt, opts) => { T.asked.push({ prompt, images: (opts.images || []).map(i => i.data) }); return JSON.stringify(T.say); };
  /* How many dots of a picture are blue ink, black print and the figure's red. */
  T.look = async data => {
    const im = new Image(); im.src = 'data:image/jpeg;base64,' + data; await im.decode();
    const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, k.width, k.height).data; let blue = 0, black = 0, red = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 2] > 140 && d[i] < 100) blue++; if (d[i] < 80 && d[i + 1] < 80 && d[i + 2] < 80) black++; if (d[i] > 170 && d[i + 1] < 60 && d[i + 2] < 60) red++; }
    return { w: im.width, h: im.height, blue, black, red };
  };
  const base = { docName: 'Paper worksheet, 31 Dec', docId: 'davinci-abcdefghijkl', level: 'P4', subject: 'math', verdict: 'wrong', marks: '0/2', type: 'open', topic: 'Whole numbers', studentAnswer: '', explanation: '', blocks: [], imagePath: '', shot: '', cropV: 4, clean: { v: 1, state: 'done' }, cleared: false, page: 1 };
  mistakes = [
    { ...base, id: 'a', key: 'a', number: '5', question: 'The sum of two numbers is 918. One of the numbers is 634. What is the other number?', answer: '284' },
    { ...base, id: 'b', key: 'b', number: '6', question: 'What is the area of the figure?', answer: '120 cm²', blocks: [{ type: 'text', text: 'The figure is made up of two rectangles.' }, { type: 'image', path: 'tutor-mistakes/u/fig.png' }, { type: 'text', text: 'What is its area? 图形的面积是多少？' }] },
    { ...base, id: 'c', key: 'c', number: '7', type: 'mcq', question: 'Which number is a factor of 24?', options: [{ label: '1', text: '5' }, { label: '2', text: '7' }, { label: '3', text: '8' }, { label: '4', text: '9' }], option: '3', answer: '(3)' }
  ];
  currentUser = { uid: 'u', email: 'u@example.test', getIdToken: async () => 't' };
  myStudents = [{ name: 'Mei Test', level: 'P4', subject: 'math' }]; _activeIdx = 0;
  showView('mistake'); renderMistakes();
}
async function open(viewport, touch) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: touch ? 2 : 1, hasTouch: !!touch, isMobile: !!touch, acceptDownloads: true }), page = await ctx.newPage();
  page.on('pageerror', e => errors.push(viewport.width + ': ' + e.message));
  await page.route('https://**/*', r => r.abort());
  await page.goto('http://127.0.0.1:' + server.address().port, { waitUntil: 'networkidle' });
  await page.evaluate(world); await page.waitForTimeout(150);
  return { ctx, page };
}
const sheetBox = async page => { await page.locator('#pracBody .pdPad').scrollIntoViewIfNeeded(); await page.waitForTimeout(80); return page.locator('#pracBody .pdPad .pdInk').boundingBox(); };
async function write(page, b, from, to) {
  await page.mouse.move(b.x + b.width * from[0], b.y + b.height * from[1]); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(b.x + b.width * (from[0] + (to[0] - from[0]) * i / 10), b.y + b.height * (from[1] + (to[1] - from[1]) * i / 10));
  await page.mouse.up();
}
/* A finger or a pencil: the pointer events a tablet sends. */
const stroke = (page, kind, from, to) => page.evaluate(([kind, from, to]) => {
  const c = document.querySelector('#pracBody .pdPad .pdInk'), r = c.getBoundingClientRect(), send = (type, p) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: kind, pressure: 0.6, button: 0, clientX: r.left + r.width * p[0], clientY: r.top + r.height * p[1] }));
  c.setPointerCapture = c.releasePointerCapture = () => {}; send('pointerdown', from); for (let i = 1; i <= 8; i++) send('pointermove', [from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8]); send('pointerup', to);
}, [kind, from, to]);
const ink = page => page.evaluate(() => (prac && prac.draw ? PracDraw.inkCount(prac.draw.inks) : 0));
const check = page => page.locator('#pracFoot .btnPrimary', { hasText: 'Check my answer' }).click();

try {
  /* ① A question of words alone, on a laptop with a mouse. */
  {
    const { ctx, page } = await open({ width: 1280, height: 800 });
    await page.evaluate(() => pracStart(['a', 'b', 'c']));
    assert.equal(await page.locator('#pracBody .pdPad .pdPaper-squares').count(), 1, 'squared paper for Maths'); assert.equal(await page.locator('#pracBody .pdBar').count(), 1, 'one bar of tools'); assert.equal(await page.locator('#pracAnswer').isVisible(), true, 'and the box to type in');
    let b = await sheetBox(page); assert.ok(b.width > 300 && b.height > 150, JSON.stringify(b));
    const over = await page.evaluate(() => { const p = document.querySelector('#pracBody .pdPaper').getBoundingClientRect(), c = document.querySelector('#pracBody .pdPad .pdInk').getBoundingClientRect(); return Math.abs(p.width - c.width) + Math.abs(p.height - c.height); }); assert.ok(over < 3, 'the ink lies over the paper: ' + over);
    await page.locator('#pracBody .pdTool[data-tool="scroll"]').click(); await write(page, b, [0.1, 0.2], [0.4, 0.25]); assert.equal(await ink(page), 1, 'a mouse writes whatever tool is up');
    await write(page, b, [0.1, 0.5], [0.4, 0.55]); assert.equal(await ink(page), 2); await page.locator('#pracBody .pdUndo').click(); assert.equal(await ink(page), 1); await write(page, b, [0.1, 0.5], [0.4, 0.55]);
    // More space: the paper is longer, and the writing has not moved on it.
    const where = () => page.evaluate(() => { const c = document.querySelector('#pracBody .pdPad .pdInk'), r = c.getBoundingClientRect(), s = prac.draw.inks.pad[1].p[0]; return { tall: r.height, y: s[1] * r.height }; }), was = await where(); await page.locator('#pracBody .pdMore').click(); await page.waitForTimeout(100);
    const now = await where(); assert.ok(now.tall > was.tall * 1.5, 'longer'); assert.ok(Math.abs(now.y - was.y) < 2, 'the writing stays where it was: ' + was.y + ' → ' + now.y); await shot(page, 'write-laptop');
    // Writing that cannot be read: said, the sheet given back, and the answer still covered.
    await page.evaluate(() => { T.say = { verdict: '', feedback: 'I could not read the second line. Write it a little bigger.' }; }); await check(page); await page.waitForFunction(() => T.asked.length === 1 && prac && !prac.busy);
    let s = await page.evaluate(() => ({ t: document.getElementById('pracBody').textContent, revealed: prac.revealed, done: prac.done, ink: PracDraw.inkCount(prac.draw.inks), off: prac.draw.readOnly })); assert.match(s.t, /could not read the second line/); assert.doesNotMatch(s.t, /284/); assert.deepEqual([s.revealed, s.done, s.ink, s.off], [false, 0, 2, false]);
    b = await sheetBox(page); await write(page, b, [0.5, 0.3], [0.8, 0.3]); assert.equal(await ink(page), 3, 'and it can be written on again');
    await page.evaluate(() => { T.say = { verdict: 'correct', feedback: 'Well worked out.' }; }); await check(page); await page.waitForFunction(() => prac && prac.revealed);
    const asked = await page.evaluate(async () => ({ n: T.asked[1].images.length, prompt: T.asked[1].prompt, look: await T.look(T.asked[1].images[0]) })); assert.equal(asked.n, 1); assert.match(asked.prompt, /blank sheet the student wrote on BY HAND/); assert.match(asked.prompt, /in their own handwriting, attached/); assert.ok(asked.look.blue > 300 && asked.look.black < 50, 'the writing, and none of the lines under it: ' + JSON.stringify(asked.look));
    s = await page.evaluate(() => ({ bar: getComputedStyle(document.querySelector('#pracBody .pdBar')).display, ink: PracDraw.inkCount(prac.draw.inks), sheet: !!document.querySelector('#pracBody .pdPad.pdReadOnly') })); assert.deepEqual(s, { bar: 'none', ink: 3, sheet: true }, 'marked: it stays to look at, and cannot be changed');

    /* ② A question with a picture: drawn on, and written under. One bar of tools for both. */
    await page.locator('#pracFoot .btnPrimary', { hasText: 'Next question' }).click(); await page.waitForFunction(() => { const i = document.querySelector('#pracBody .pdWrap img'); return i && i.naturalWidth && i.getBoundingClientRect().height > 50; });
    assert.equal(await ink(page), 0, 'a clean sheet'); assert.equal(await page.locator('#pracBody .pdBar').count(), 1); assert.equal(await page.locator('#pracBody .pdInk').count(), 2); b = await sheetBox(page); await write(page, b, [0.1, 0.3], [0.5, 0.3]);
    await page.locator('#pracBody .pdWrap').first().scrollIntoViewIfNeeded(); await page.locator('#pracBody .pdTool[data-tool="pen"]').click(); const p = await page.locator('#pracBody .pdWrap .pdInk').first().boundingBox(); await write(page, p, [0.2, 0.5], [0.6, 0.5]); assert.equal(await ink(page), 2);
    await check(page); await page.waitForFunction(() => prac && prac.revealed); const two = await page.evaluate(async () => { const a = T.asked[T.asked.length - 1]; return { prompt: a.prompt, looks: await Promise.all(a.images.map(T.look)) }; }); assert.equal(two.looks.length, 2); assert.ok(two.looks.some(l => l.red > 1000 && l.blue > 50) && two.looks.some(l => l.red < 5 && l.blue > 100), JSON.stringify(two.looks)); assert.match(two.prompt, /DREW their answer on the attached picture/); assert.match(two.prompt, /blank sheet the student wrote on BY HAND/);

    /* ③ Multiple choice: a sheet to work on, which is never sent. */
    await page.locator('#pracFoot .btnPrimary', { hasText: 'Next question' }).click(); await page.waitForSelector('#pracBody .cmq-opt'); b = await sheetBox(page); await write(page, b, [0.1, 0.3], [0.5, 0.3]); assert.match(await page.locator('#pracBody').textContent(), /Only the answer you choose above is marked/); const before = await page.evaluate(() => T.asked.length);
    await page.locator('#pracBody .cmq-opt').nth(2).click(); await page.locator('#pracBody button', { hasText: 'Check' }).first().click(); await page.waitForFunction(() => prac && prac.revealed); assert.equal(await page.evaluate(n => T.asked.slice(n).filter(a => a.images.length).length, before), 0, 'the working was sent to nobody');
    await ctx.close();
  }

  /* ④ An iPad and a phone: no keyboard over the paper, a finger and a pencil both write, everything fits. */
  for (const [name, view] of [['ipad', { width: 820, height: 1180 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, page } = await open(view, true); await page.evaluate(() => pracStart(['a'])); await page.waitForTimeout(250);
    assert.notEqual(await page.evaluate(() => document.activeElement && document.activeElement.id), 'pracAnswer', 'the keyboard is not brought up'); await sheetBox(page);
    await stroke(page, 'touch', [0.1, 0.2], [0.5, 0.2]); assert.equal(await ink(page), 1, 'a finger writes with the pen up'); await stroke(page, 'pen', [0.1, 0.5], [0.5, 0.5]); assert.equal(await ink(page), 2); await stroke(page, 'touch', [0.1, 0.8], [0.5, 0.8]); assert.equal(await ink(page), 2, 'and once there is a pencil, a finger is a palm');
    const fits = await page.evaluate(() => { const card = document.querySelector('#pracModal .modalCard').getBoundingClientRect(); return { side: document.documentElement.scrollWidth - innerWidth, out: [...document.querySelectorAll('#pracBody .pdBtn, #pracBody .pdMore, #pracBody .pdPad')].filter(n => { const r = n.getBoundingClientRect(); return r.right > card.right + 0.5 || r.left < card.left - 0.5; }).length, small: [...document.querySelectorAll('#pracBody .pdBtn, #pracBody .pdMore')].filter(n => n.getBoundingClientRect().height < 43.5).length }; }); assert.deepEqual(fits, { side: 0, out: 0, small: 0 }, name); await shot(page, 'write-' + name);
    await page.evaluate(() => pracClose());

    /* ⑤ The PDF window on the same screen. */
    await page.locator('#mistPdfBtn').click(); assert.equal(await page.locator('#mpdfGo').isVisible(), true); const w = await page.evaluate(() => { const r = document.querySelector('#mpdfModal .modalCard').getBoundingClientRect(); return { l: r.left >= 0, r: r.right <= innerWidth + 0.5, side: document.documentElement.scrollWidth - innerWidth }; }); assert.deepEqual(w, { l: true, r: true, side: 0 }); await shot(page, 'pdf-' + name); await ctx.close();
  }

  /* ⑥ The PDF itself. */
  {
    const { ctx, page } = await open({ width: 1280, height: 800 }); assert.match(await page.locator('#mistPdfBtn').textContent(), /PDF of all 3/); await page.locator('#mistPdfBtn').click(); await page.locator('#mpdfKey').check(); await page.locator('#mpdfGo').click(); await page.waitForSelector('#mpdfSaveBtn', { timeout: 15000 }); await shot(page, 'pdf-ready');
    const [saved] = await Promise.all([page.waitForEvent('download'), page.locator('#mpdfSaveBtn').click()]); assert.match(saved.suggestedFilename(), /^Try these again, .*\.pdf$/); const bytes = fs.readFileSync(await saved.path()), text = bytes.toString('latin1'); assert.ok(text.startsWith('%PDF-1.4') && text.endsWith('%%EOF\n')); if (shots) fs.writeFileSync(path.join(shots, 'mistakes.pdf'), bytes);
    // Its pages, taken out of the file.
    const pictures = []; for (const m of text.matchAll(/\/DCTDecode \/Length (\d+) >>\nstream\n/g)) pictures.push(bytes.subarray(m.index + m[0].length, m.index + m[0].length + Number(m[1])).toString('base64')); const pages = Number(/\/Count (\d+)/.exec(text)[1]); assert.equal(pictures.length, pages); assert.ok(pages >= 2 && pages <= 4, pages + ' pages');
    const looks = await page.evaluate(list => Promise.all(list.map(T.look)), pictures); looks.forEach((l, i) => { assert.ok(l.black > 200, 'page ' + (i + 1) + ' has print on it: ' + JSON.stringify(l)); assert.ok(Math.abs(l.w / l.h - 595 / 842) < 0.01, 'A4'); }); assert.ok(looks.slice(0, -1).some(l => l.red > 5000), 'the figure is on a page: ' + JSON.stringify(looks)); assert.equal(looks.at(-1).red, 0, 'the answers are on a page of their own');
    if (shots) pictures.forEach((d, i) => fs.writeFileSync(path.join(shots, 'pdf-page-' + (i + 1) + '.jpg'), Buffer.from(d, 'base64')));
    assert.equal(await page.locator('#mpdfOpenBtn').getAttribute('target'), '_blank'); assert.match(await page.locator('#mpdfOpenBtn').getAttribute('href'), /^blob:/);
    await page.locator('#mpdfWriteBtn').click(); const up = await page.evaluate(() => ({ u: T.uploads, open: document.getElementById('mpdfModal').classList.contains('open'), gone: mpdf === null })); assert.equal(up.u.length, 1); assert.equal(up.u[0].type, 'application/pdf'); assert.equal(up.u[0].size, bytes.length); assert.equal(up.u[0].given.subject, 'math'); assert.deepEqual([up.open, up.gone], [false, true]);
    // Shut half way: nothing is left, and nothing opens by itself.
    await page.locator('#mistPdfBtn').click(); await page.locator('#mpdfGo').click(); await page.evaluate(() => mpdfShut()); await page.waitForTimeout(600); assert.deepEqual(await page.evaluate(() => [mpdf, document.getElementById('mpdfModal').classList.contains('open')]), [null, false]); await ctx.close();
  }
  assert.deepEqual(errors, [], 'no page errors');
  console.log('✓ writing by hand and the PDF of the mistakes checked');
} finally {
  await browser.close();
  server.close();
}
