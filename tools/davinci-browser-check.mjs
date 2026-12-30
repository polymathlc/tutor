/* =====================================================================
   📷 DA VINCI IN A REAL BROWSER, WITH A MADE-UP CAMERA          (v1.119.0)
   ---------------------------------------------------------------------
   tools/davinci-suite.mjs proves the working out. This one looks at what only
   a browser has: the module loading, a real <video>, real canvases, layout on
   a laptop, an iPad and a phone, and touch.

   The camera is a drawing: `getUserMedia` answers with the stream of a canvas
   that shows a tilted sheet of paper on a desk (tools/davinci-fixture.mjs), so
   no device, no permission box and nobody's room is needed. The AI is a
   stand-in inside the page, and every request to another address is refused.

     PW=/path/to/playwright/index.mjs node tools/davinci-browser-check.mjs
     DAVINCI_SCREENSHOTS=dir — also saves each state

   It cannot say how a REAL webcam focuses, how good a real AI is at a real
   child's handwriting, or what Safari on an iPad does with a camera: those
   are for a person with a sheet of paper.
   ===================================================================== */
import { pathToFileURL } from 'node:url';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { worksheet, photograph } from './davinci-fixture.mjs';

const PW = process.env.PW || '/opt/node22/lib/node_modules/playwright/index.mjs';
let chromium;
try { ({ chromium } = await import(PW.startsWith('file:') ? PW : pathToFileURL(path.resolve(PW)).href)); }
catch (e) { console.log('davinci-browser-check: no Playwright at ' + PW + ' — skipped.'); process.exit(0); }

const SHOTS = process.env.DAVINCI_SCREENSHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fail = 0;
const ok = (name, yes, note) => { if (!yes) fail++; console.log((yes ? '  ✓ ' : '  ✗ ') + name + (yes || !note ? '' : '\n      ' + note)); };

// A module script needs an address, so the files are served from this machine to this machine.
const ROOT = path.resolve('.'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/json' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const HERE = 'http://127.0.0.1:' + server.address().port;

const blank = worksheet(3), done = blank.copy();
[[0, '12'], [1, '7']].forEach(([i, t]) => done.write(blank.answers[i].x, blank.answers[i].y, t, { size: 6 }));
const still = pose => { const f = photograph(done, { W: 1280, H: 720, ...pose }); return { w: f.W, h: f.H, px: Buffer.from(f.data.buffer).toString('base64') }; };
const TILTED = still({ tip: 32, lens: 0.6, spin: 182, shade: 0.2 });
const ANSWERS = blank.answers.slice(0, 2).map((a, i) => ({ continuation: false, number: String(a.num), page: 1, type: 'open', question: 'Question ' + a.num, options: [], option: '', answer: i ? '8 stickers' : '12', explanation: 'Take away, then check.', topic: '', lo: '', objective: '',
  studentAnswer: i ? '7' : '12', verdict: i ? 'wrong' : 'correct', feedback: 'Read it again.', marks: i ? '0/2' : '2/2', at: [Math.round((a.y + 3) / 297 * 1000), Math.round((a.x + 10) / 210 * 1000)], tag: '', tagWhy: '' }));

const browser = await chromium.launch({ ...(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {}) });
async function open(file, viewport, touch) {
  const ctx = await browser.newContext({ viewport, hasTouch: !!touch }), page = await ctx.newPage(), errors = [], outside = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**/*', r => { outside.push(r.request().url()); return r.abort(); });
  await page.addInitScript(() => {
    window.__live = 0;
    navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'a', label: 'Laptop camera' }, { kind: 'videoinput', deviceId: 'b', label: 'Pocket camera' }];
    navigator.mediaDevices.getUserMedia = async c => {
      if (window.__deny) throw new DOMException('no', window.__deny);
      window.__asked = c;
      const cv = window.__cam ||= Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
      const s = cv.captureStream(10), t = s.getVideoTracks()[0], stop = t.stop.bind(t);
      window.__live++; t.stop = () => { window.__live--; stop(); };
      return s;
    };
  });
  await page.goto(HERE + '/' + file); await page.waitForTimeout(900);
  await page.evaluate(([pic, rows]) => {
    window.__show = p => { const c = window.__cam ||= Object.assign(document.createElement('canvas'), { width: p.w, height: p.h }), raw = atob(p.px), d = new Uint8ClampedArray(raw.length); for (let i = 0; i < raw.length; i++) d[i] = raw.charCodeAt(i);
      const x = c.getContext('2d'); clearInterval(window.__beat); window.__beat = setInterval(() => x.putImageData(new ImageData(d, p.w, p.h), 0, 0), 100); };
    window.__show(pic);
    currentUser = { uid: 'made-up', email: 'made.up@example.test', emailVerified: true, getIdToken: async () => 't' }; myStudents = [{ name: 'Mei Test', level: 'P5', subject: 'both' }]; _activeIdx = 0;
    window.PolymathAccess = { state: { phase: 'approved', uid: 'made-up', protected: true, record: { status: 'approved' } } };
    loadTeachingNotes = async () => []; markRefsReady = async () => {}; fileMistakes = async o => { window.__filed = o; return { filed: 1, wentPast: 0 }; }; mistOwe = function () {}; usageFlush = function () {};
    window.aiReady = () => true; window.__sent = [];
    window.askGemini = async (p, o) => { const end = DaVinci.sending(o.images); window.__sent.push(p.slice(0, 40)); await new Promise(r => setTimeout(r, 700)); end(true); return JSON.stringify(/Which way/.test(p) ? { clockwise: 180 } : { questions: rows }); };
    document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open'));
    if (typeof DaVinciCore !== 'undefined') { DaVinciCore.LIMITS.sampleMs = 4000; }
  }, [TILTED, ANSWERS]);
  return { page, errors, outside, ctx };
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };

for (const [name, file, view, touch] of [['laptop', 'index.html', { width: 1280, height: 800 }, false], ['iPad', 'papers.html', { width: 820, height: 1180 }, true], ['phone', 'index.html', { width: 390, height: 844 }, true]]) {
  console.log('\n' + name + ' · ' + file);
  const { page, errors, ctx } = await open(file, view, touch);
  ok('Pagewise’s edge finder is loaded as a module', await page.evaluate(() => typeof PagewiseScan === 'object' && typeof PagewiseScan.detect === 'function'));
  await page.evaluate(() => DaVinci.open()); await page.waitForSelector('#dvCard'); await shot(page, name + '-1-card');
  ok('no camera before Start', await page.evaluate(() => window.__live === 0));
  const card = await page.evaluate(() => { const r = document.querySelector('.dvCard').getBoundingClientRect(), b = document.getElementById('dvStart'); b.scrollIntoView(); const q = b.getBoundingClientRect(); return { in: r.left >= 0 && r.right <= innerWidth, tall: q.height, seen: q.bottom <= innerHeight }; });
  ok('the card fits, and Start can be reached and tapped', card.in && card.tall >= 40 && card.seen, JSON.stringify(card));
  await page.evaluate(() => { window.__deny = 'NotAllowedError'; }); await page.click('#dvStart'); await page.waitForFunction(() => /blocked for this page/.test(document.getElementById('dvCard').textContent)); await shot(page, name + '-2-blocked'); await page.evaluate(() => { window.__deny = ''; });
  await page.click('#dvStart'); await page.waitForSelector('#dvDock.dvLive'); ok('“Camera on” shows', /Camera on/.test(await page.textContent('#dvDock'))); ok('sound is never asked for', await page.evaluate(() => window.__asked.audio === false)); await page.waitForTimeout(1500); await shot(page, name + '-3-camera-on');
  await page.waitForFunction(() => scanOn() && marking.items.length > 0, null, { timeout: 60000 }); await page.waitForTimeout(500); await shot(page, name + '-4-marked');
  const got = await page.evaluate(() => { const p = pages[0], pins = [...p.svg.querySelectorAll('.markPin')].map(n => n.getBoundingClientRect()), notes = [...p.svg.querySelectorAll('.dvAnswer')].map(n => ({ r: n.getBoundingClientRect(), clipped: n.scrollHeight > n.clientHeight + 2 })), w = p.wrap.getBoundingClientRect(), d = document.getElementById('dvDock').getBoundingClientRect();
    return { shape: p.baseW + 'x' + p.baseH, pins: pins.map(r => [(r.left - w.left) / w.width, (r.top + r.height / 2 - w.top) / w.height]), notes: notes.length, clipped: notes.some(n => n.clipped), dock: d.left >= 0 && d.right <= innerWidth && d.top >= 0 && d.bottom <= innerHeight, dots: p.canvas.width, sent: window.__sent.length }; });
  ok('a page of A4, painted', got.shape === '595x842' && got.dots > 100, got.shape);
  ok('two ticks, each beside its own answer', got.pins.length === 2 && got.pins.every((p, i) => Math.abs(p[0] * 210 - blank.answers[i].x - 10) < 3 && Math.abs(p[1] * 297 - blank.answers[i].y - 3) < 4), JSON.stringify(got.pins));
  ok('one model answer, all of it readable', got.notes === 1 && !got.clipped, JSON.stringify(got)); ok('the panel is on the screen', got.dock); ok('two pictures sent, no more', got.sent === 2, String(got.sent));
  // THE WINDOW: moved by its bar, resized by a corner, always on the screen, and where it was left after it is opened again.
  const at = () => page.evaluate(() => { const r = document.getElementById('dvDock').getBoundingClientRect(), v = document.querySelector('.dvVideo').getBoundingClientRect(), s = document.querySelector('.dvSee').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, over: Math.abs(v.height - s.height) < 2 && Math.abs(v.width - s.width) < 2 }; });
  const pull = async (sel, dx, dy) => { const b = await page.locator(sel).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2); await page.mouse.move(x + dx, y + dy); await page.mouse.up(); };
  const w0 = await at(); await pull('.dv-se', -70, 0); const w1 = await at(); ok('pulled in by a corner, it is smaller', w1.w < w0.w - 40 && w1.in && w1.over, JSON.stringify([w0, w1]));
  await pull('.dvGrip', 40, -60); const w2 = await at(); ok('dragged by its bar, it goes there', Math.abs(w2.w - w1.w) < 2 && w2.x > w1.x + 20 && w2.y < w1.y - 20 && w2.in, JSON.stringify([w1, w2]));
  await pull('.dv-se', 60, 0); const w3 = await at(); ok('and bigger again', w3.w > w2.w + 20 && w3.in && w3.over, JSON.stringify([w2, w3])); await shot(page, name + '-6-moved');
  await pull('.dvGrip', 3000, 3000); const w4 = await at(); ok('it cannot be lost off the screen', w4.in, JSON.stringify(w4)); await page.focus('.dvGrip'); await page.keyboard.press('ArrowUp'); const w5 = await at(); ok('the arrow keys move it', w5.y < w4.y - 10 || w4.y < 20, JSON.stringify([w4, w5]));
  ok('the place is remembered on this device', await page.evaluate(() => { const p = DaVinci.windowPlace(); return !!p && p.w >= 240; }));
  await page.locator('.dvTop').dblclick({ position: { x: 90, y: 20 } }); const w6 = await at(); ok('a double click puts it back', Math.abs(w6.x - w0.x) < 2 && Math.abs(w6.w - w0.w) < 2 && w6.in, JSON.stringify([w0, w6]));
  // Is the paint the paper? The middle of the page is near white, and the heading is where a heading is.
  ok('the page reads the right way up', await page.evaluate(() => { const c = pages[0].canvas, x = c.getContext('2d'), dark = (a, b) => { const d = x.getImageData(0, c.height * a, c.width, c.height * (b - a)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120) n++; return n; }; return dark(0.04, 0.085) > dark(0.93, 0.975); }));
  await page.click('#dvFinish'); await page.waitForFunction(() => !!marking.runAt && !marking.running, null, { timeout: 30000 }); ok('finished: camera off, mistakes filed', await page.evaluate(() => window.__live === 0 && !!window.__filed)); await shot(page, name + '-5-finished');
  await page.evaluate(() => DaVinci.close('close')); await page.waitForTimeout(400);
  ok('closed: no page, no picture, back home', await page.evaluate(() => DaVinci.left() === 0 && pages.length === 0 && !document.querySelector('#dvDock') && view === 'home')); ok('no errors on the page', !errors.length, errors.join('\n')); await ctx.close();
}
await browser.close(); server.close();
console.log(fail ? '\n✗ ' + fail + ' failed' : '\n✓ all passed'); process.exit(fail ? 1 : 0);
