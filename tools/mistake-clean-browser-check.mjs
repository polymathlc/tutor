/* ✨ A MISTAKE CLEANED UP, in a real browser (v1.107.0), with the real page,
   the real line, the real cropping and the real pixels. What stands in is
   what costs money or lives on a server: the reader and the checker
   (`mistakeCleanAsk`), the artist (`redrawPicture`), Storage and Firestore.
   The page is a worksheet drawn here, grey and speckled like a photocopy.

   It also checks the bar the book is sorted with, on an iPad and a phone.
   Run: PW=<playwright index.mjs> node tools/mistake-clean-browser-check.mjs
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
const errors = [];

async function open(viewport, touch) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: touch ? 2 : 1, hasTouch: !!touch, isMobile: !!touch });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(viewport.width + ': ' + e.message));
  page.on('dialog', d => d.accept());
  await page.route('https://**/*', r => r.abort());
  await page.goto('http://127.0.0.1:' + server.address().port, { waitUntil: 'networkidle' });
  await page.evaluate(world);
  await page.waitForTimeout(150);
  return { ctx, page };
}

/* Runs IN the page: the stand-ins, and a book of six. */
function world() {
  try { localStorage.clear(); } catch (e) {}
  const T = window.T = { files: {}, saves: [], removed: [], asks: [], draws: [], spoil: '', hold: null };
  const day = 86400000, noon = n => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 0, 5).getTime(); };

  /* A worksheet page: Q7 in the middle, with a beaker, two labels and their
     pointer lines, and somebody else's question above and below it. */
  T.page = function () {
    const c = document.createElement('canvas'); c.width = 1240; c.height = 1754;
    const x = c.getContext('2d');
    x.fillStyle = '#e9e7e2'; x.fillRect(0, 0, c.width, c.height);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { x.fillStyle = 'rgba(90,90,90,' + (0.05 + rnd() * 0.12) + ')'; x.fillRect(rnd() * c.width, rnd() * c.height, 2, 2); }
    x.fillStyle = '#3c3c3c'; x.font = '30px serif';
    x.fillText('6.  Which of these is a conductor of heat?  (1) wood  (2) copper  (3) plastic', 90, 180);
    x.fillText('7.  The set-up below was left in the sun for two hours.', 90, 420);
    T.figure(x, 330, 480, 1, '#4a4a4a', 4);
    x.fillStyle = '#3c3c3c'; x.font = '30px serif';
    x.fillText('What happens to the water level? Explain your answer.  [2]', 90, 1080);
    x.fillText('8.  Name two stages in the life cycle of a frog.', 90, 1400);
    return c;
  };
  T.figure = function (x, ox, oy, k, ink, w, skip) {
    x.save(); x.translate(ox, oy); x.scale(k, k);
    x.strokeStyle = ink; x.fillStyle = ink; x.lineWidth = w; x.font = '28px sans-serif';
    x.beginPath(); x.moveTo(60, 40); x.lineTo(60, 400); x.lineTo(340, 400); x.lineTo(340, 40); x.stroke();
    x.beginPath(); x.moveTo(60, 180); x.lineTo(340, 180); x.stroke();
    x.beginPath(); x.moveTo(340, 90); x.lineTo(440, 90); x.stroke(); x.fillText('beaker', 450, 100);
    if (!skip) { x.beginPath(); x.moveTo(300, 260); x.lineTo(440, 260); x.stroke(); x.fillText('water', 450, 270); }
    x.restore();
  };
  const load = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });

  /* The artist: square, as an image model answers, faintly blue, with a weave
     in its white. `spoil` makes it lose a label. */
  window.redrawPicture = async (prompt, ref, opts) => {
    T.draws.push({ prompt, avoid: (opts && opts.avoid) || '' });
    if (T.hold) await T.hold;
    const from = await load(ref), c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d');
    x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1024; i += 4) { x.fillStyle = '#f7f8fa'; x.fillRect(i, 0, 1, 1024); }
    const k = 1024 / Math.max(from.width, from.height) * 0.92;
    T.figure(x, 60, 200, 1.6 * Math.min(1, k * 2), '#101a40', 5, T.spoil === 'label');
    return { url: c.toDataURL('image/png'), engine: opts && opts.avoid === 'openai' ? 'gemini' : 'openai', model: 'stand-in' };
  };
  window.mistakeCleanAsk = async (action, payload) => {
    T.asks.push({ action, images: payload.images.length, bytes: payload.images.map(i => i.data.length), wording: payload.wording || payload.question });
    if (action === 'read') return { engine: 'openai', model: 'stand-in', result: { blocks: [
      { type: 'text', text: 'The set-up below was left in the sun for two hours.' },
      { type: 'image', page: 1, box_2d: [270, 240, 530, 830] },
      { type: 'text', text: 'What happens to the water level? Explain your answer.  [2]' }], questionBox: [215, 40, 640, 960], questionPage: 1 } };
    if (action === 'refine') return { engine: 'openai', model: 'stand-in', result: { clean: true } };
    return { engine: 'openai', model: 'stand-in', result: T.spoil ? { faithful: false, differences: ['the label "water" is missing'] } : { faithful: true, differences: [] } };
  };

  storage = { ref: p => ({
    putString: async u => { T.files[p] = u; }, delete: async () => { T.removed.push(p); delete T.files[p]; },
    getDownloadURL: async () => { if (!T.files[p]) throw new Error('no ' + p); return T.files[p]; } }) };
  db = db || {};
  const real = mistakesCollRef;
  mistakesCollRef = () => ({ doc: id => ({
    get: async () => ({ exists: !!mistakeById(id), data: () => ({}) }),
    update: async patch => { T.saves.push([id, JSON.parse(JSON.stringify(patch))]); } }) });
  mistakeMirrorSync = () => { T.mirrored = (T.mirrored || 0) + 1; };
  usageNote = () => {};
  qbSourceFor = async () => ({ src: async n => ({ page: {}, own: true, canvas: async () => T.page() }) });
  qbandCrop = async () => '';
  qbSweep = () => {};

  currentUser = { uid: 'clean-fixture', getIdToken: async () => 't' };
  myStudents = [{ name: 'Caius', level: 'P5', subject: 'both' }];
  _activeIdx = 0;
  const shot = T.page().toDataURL('image/jpeg', 0.8);
  const base = { docName: 'Term 4 Science', docId: 'd1', level: 'P5', subject: 'science', verdict: 'wrong', marks: '0/2', type: 'open', page: 1, blocks: [], topic: 'Heat' };
  const at = n => ({ toMillis: () => noon(n) });
  mistakes = [
    { ...base, id: 'new', key: 'new', number: '7', question: 'The set-up below was left in the sun for two hours. What happens to the water level? Explain your answer.',
      studentAnswer: 'It goes up.', answer: 'It falls. The water gained heat and evaporated.', feedback: 'Think about where the water goes when it gains heat.',
      imagePath: 'm/new.jpg', shot: 'page', clean: { v: 1, state: 'wait', tries: 0 }, createdAt: at(0) },
    { ...base, id: 'old', key: 'old', number: '3', level: 'P5', question: 'An older question.', imagePath: 'm/old.jpg', shot: 'page', createdAt: at(5) },
    { ...base, id: 'p4m', key: 'p4m', number: '12', docName: 'WA2 Math', level: 'P4', subject: 'math', topic: 'Fractions', question: 'Write 3/4 as a decimal.', studentAnswer: '0.34', answer: '0.75', clean: { v: 1, state: 'done' }, createdAt: at(3) },
    { ...base, id: 'p6m', key: 'p6m', number: '9', docName: 'Prelim Math', level: 'P6', subject: 'math', topic: 'Ratio', question: 'The ratio of A to B is 3 : 5.', studentAnswer: '3', answer: '24', clean: { v: 1, state: 'done' }, createdAt: at(12) },
    { ...base, id: 'p6s', key: 'p6s', number: '2', docName: 'Prelim Science', level: 'P6', topic: 'Forces', question: 'Name the force.', studentAnswer: 'push', answer: 'friction', clean: { v: 1, state: 'done' }, createdAt: at(45) }
  ];
  T.files['m/new.jpg'] = shot; T.files['m/old.jpg'] = shot;
  mcReset();
  showView('mistake');
  renderMistakes();
}

const card = id => '#mistList .mistCard[data-mid="' + id + '"]';
const save = async (page, name, sel) => { if (!shots) return; const what = sel ? page.locator(sel) : page; await what.screenshot({ path: path.join(shots, name + '.png'), ...(sel ? {} : { fullPage: true }) }); };
const ids = page => page.evaluate(() => Array.from(document.querySelectorAll('#mistList .mistCard')).map(c => c.dataset.mid));
const idle = page => page.waitForFunction(() => mcLine().left() === 0, null, { timeout: 20000 });
/* How a picture really looks: any colour in it, and what share is ink. */
const looks = (page, sel) => page.evaluate(async sel => {
  const img = document.querySelector(sel);
  if (!img.complete) await new Promise(r => { img.onload = r; });
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let tint = 0, ink = 0, white = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 3) tint++;
    if (d[i] < 128) ink++;
    if (d[i] === 255) white++;
  }
  const n = d.length / 4;
  return { w: c.width, h: c.height, tint: tint / n, ink: ink / n, white: white / n };
}, sel);

try {
  /* ① One mistake, all the way, on an iPad. */
  {
    const { ctx, page } = await open({ width: 1180, height: 820 }, true);
    await idle(page);
    const fig = card('new') + ' img.mqFig';
    await page.waitForSelector(card('new') + ' .mcSwitch');
    const T = await page.evaluate(() => ({ asks: window.T.asks, draws: window.T.draws, files: Object.keys(window.T.files), removed: window.T.removed, mirrored: window.T.mirrored,
      m: JSON.parse(JSON.stringify(mistakeById('new'))) }));
    assert.deepEqual(T.asks.map(a => a.action), ['read', 'refine', 'compare']);
    assert.ok(T.asks[0].bytes[0] > 50000, 'the reader is shown the page at a size it can be read at');
    assert.equal(T.asks[2].images, 2);
    assert.equal(T.draws.length, 1);
    assert.match(T.draws[0].prompt, /MAKE THE LABELS CLEAR/);
    assert.equal(T.m.clean.state, 'done');
    assert.equal(T.m.shot, 'question', 'a whole page became the question');
    assert.deepEqual(T.removed, ['m/new.jpg']);
    assert.ok(T.mirrored >= 1, 'the teacher\'s copy is written again');
    const clean = await looks(page, fig);
    assert.equal(clean.tint, 0, 'no colour at all in the clean one');
    assert.ok(clean.white > 0.85, 'on real white: ' + clean.white);
    assert.ok(clean.ink > 0.005);
    await save(page, 'clean-ipad', card('new'));
    const pressed = () => page.$$eval(card('new') + ' .mcSide', bs => bs.map(b => b.getAttribute('aria-pressed')));
    assert.deepEqual(await pressed(), ['true', 'false'], 'Clean is what is shown first');
    const before = await page.locator(fig).boundingBox();
    await page.click(card('new') + ' .mcSide:nth-child(2)');
    await page.waitForFunction(s => document.querySelector(s).getAttribute('aria-pressed') === 'true', card('new') + ' .mcSide:nth-child(2)');
    const paper = await looks(page, fig);
    assert.ok(paper.white < 0.2, 'the paper\'s own picture, grey and all: ' + paper.white);
    assert.ok(Math.abs(paper.w / paper.h - clean.w / clean.h) < 0.02, 'the same shape, so nothing jumps');
    const after = await page.locator(fig).boundingBox();
    assert.ok(Math.abs(after.width - before.width) < 3 && Math.abs(after.height - before.height) < 3, 'and the card keeps its size: ' + JSON.stringify([before, after]));
    await save(page, 'original-ipad', card('new'));
    const box = await page.locator(card('new') + ' .mcSide').first().boundingBox();
    assert.ok(box.height >= 44, 'big enough for a finger');

    /* The same choice goes with the question into a practice session. */
    await page.evaluate(() => pracStart(['new']));
    await page.waitForSelector('#pracBody .mcSwitch');
    assert.deepEqual(await page.$$eval('#pracBody .mcSide', bs => bs.map(b => b.getAttribute('aria-pressed'))), ['false', 'true']);
    await page.click('#pracBody .mcSide:nth-child(1)');
    await page.waitForFunction(() => document.querySelector('#pracBody .mcSide').getAttribute('aria-pressed') === 'true');
    await page.waitForTimeout(150);
    await save(page, 'practise-ipad');
    await page.evaluate(() => pracClose());

    /* Next visit: Clean again. */
    await page.evaluate(() => { mistakes = mistakes.map(m => JSON.parse(JSON.stringify(m, (k, v) => k[0] === '_' ? undefined : v))); mistakes.forEach(m => { m.createdAt = { toMillis: () => Date.now() }; }); renderMistakes(); });
    assert.deepEqual(await pressed(), ['true', 'false']);

    /* ② An older one is offered, never started by itself. */
    assert.equal(await page.evaluate(() => window.T.asks.length), 3);
    assert.equal(await page.textContent('#mistCleanBtn'), 'Clean up 1 question');
    /* …and here the artist loses a label, both times. */
    await page.evaluate(() => { window.T.spoil = 'label'; });
    await page.click('#mistCleanBtn');
    await idle(page);
    const old = await page.evaluate(() => JSON.parse(JSON.stringify(mistakeById('old'))));
    assert.equal(old.clean.state, 'done');
    const kept = old.blocks.find(b => b.type === 'image');
    assert.equal(kept.kept, 'changed');
    assert.ok(!kept.orig);
    assert.equal(await page.locator(card('old') + ' .mcSwitch').count(), 0, 'one picture, no switch');
    assert.match(await page.textContent(card('old') + ' .mcNote'), /The redrawn one did not match it, so it was not used/);
    assert.deepEqual(await page.evaluate(() => window.T.draws.slice(1).map(d => d.avoid)), ['', 'openai']);
    await save(page, 'kept-ipad', card('old'));
    /* Asked for again, and this time it is right. */
    await page.evaluate(() => { window.T.spoil = ''; });
    await page.click(card('old') + ' .mistFoot button:has-text("Redraw the picture again")');
    await idle(page);
    await page.waitForSelector(card('old') + ' .mcSwitch');
    assert.equal(await page.locator('#mistCleanBtn').count(), 0, 'nothing left to clean up');
    await ctx.close();
  }

  /* ③ While it is being done, the card says so. */
  {
    const { ctx, page } = await open({ width: 390, height: 844 }, true);
    await idle(page);
    await page.evaluate(() => { let go; window.T.hold = new Promise(r => { go = r; }); window.T.go = go; mbRedo(['old']); });
    await page.waitForFunction(s => /Redrawing the picture/.test((document.querySelector(s) || {}).textContent || ''), card('old') + ' .mcNote');
    assert.equal(await page.locator(card('old') + ' img.mqFig').count(), 1, 'with the paper\'s own picture there meanwhile');
    await save(page, 'working-phone', card('old'));
    await page.evaluate(() => window.T.go());
    await idle(page);
    await save(page, 'clean-phone', card('new'));

    /* ④ The bar, on a phone: two to a row, nothing off the side. */
    const bar = await page.$$eval('.mistBar .mistPickBox', bs => bs.map(b => { const r = b.getBoundingClientRect(); return { t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), label: b.firstChild.textContent }; }));
    assert.deepEqual(bar.slice(0, 4).map(b => b.label), ['Sort by', 'Level', 'Subject', 'Date added']);
    assert.equal(bar[0].t, bar[1].t);
    assert.equal(bar[2].t, bar[3].t);
    assert.ok(bar.every(b => b.r <= 390 && b.l >= 0));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    await save(page, 'bar-phone', '#mistFilters');
    await ctx.close();
  }

  /* ⑤ Sorting and choosing, by hand, on a laptop. */
  {
    const { ctx, page } = await open({ width: 1366, height: 900 });
    await idle(page);
    const heads = () => page.$$eval('#mistList h3.mistGroupHead', hs => hs.map(h => h.textContent));
    await page.selectOption('#mistSortSel', 'new');
    assert.deepEqual(await ids(page), ['new', 'p4m', 'old', 'p6m', 'p6s']);
    assert.deepEqual(await heads(), []);
    await page.selectOption('#mistSortSel', 'old');
    assert.deepEqual(await ids(page), ['p6s', 'p6m', 'old', 'p4m', 'new']);
    await page.selectOption('#mistSortSel', 'level');
    assert.deepEqual(await heads(), ['P4 · 1 mistake', 'P5 · 2 mistakes', 'P6 · 2 mistakes']);
    await save(page, 'by-level-laptop');
    await page.selectOption('#mistSortSel', 'subject');
    assert.deepEqual(await heads(), ['Science · 3 mistakes', 'Mathematics · 2 mistakes']);
    await page.selectOption('#mistLevelSel', 'P6');
    assert.deepEqual((await ids(page)).sort(), ['p6m', 'p6s']);
    await page.selectOption('#mistSubjectSel', 'math');
    assert.deepEqual(await ids(page), ['p6m']);
    await page.click('#mistClearBtn');
    assert.equal((await ids(page)).length, 5);
    await page.selectOption('#mistDateSel', 'week');
    assert.deepEqual((await ids(page)).sort(), ['new', 'old', 'p4m']);
    await page.selectOption('#mistDateSel', 'range');
    assert.equal((await ids(page)).length, 5, 'nothing hidden until a day is picked');
    const day = n => page.evaluate(n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }, n);
    await page.fill('#mistFromInp', await day(12));
    await page.fill('#mistToInp', await day(3));
    assert.deepEqual((await ids(page)).sort(), ['old', 'p4m', 'p6m']);
    await save(page, 'dates-laptop', '#mistFilters');
    assert.match(await page.textContent(card('p4m') + ' .mistAdded'), /^Added /);
    await page.click('#mistClearBtn');
    assert.equal(await page.locator('#mistFromInp').count(), 0);
    assert.equal(await page.inputValue('#mistDateSel'), 'all');
    await ctx.close();
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('mistake-clean-browser-check: ok');
} finally {
  await browser.close();
  server.close();
}
