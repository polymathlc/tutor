/* 📷 DA VINCI (v1.119.0): run with  node --test tools/davinci-*-tests.mjs

   Made-up worksheets, made-up children, a camera made of numbers, and the REAL
   app: the whole of index.html's script runs here (tools/davinci-dom.mjs). The
   stand-in AI is not told anything. It is handed the picture that was sent, and
   it LOOKS: which way up the print is, and which answer lines have writing on
   them, are read off the pixels (`Reader` below). So when a test says a mark
   landed on question 3, the camera, the edge finding, the straightening, the
   turning, the marking and the drawing all had to be right.

   Not covered here, because no test in Node can: a real webcam, a real browser's
   layout, and how well the real AI reads a real child's handwriting. */
import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import * as F from './davinci-fixture.mjs';
import { loadApp, read, makeDb } from './davinci-dom.mjs';

/* Drawing and photographing made-up sheets is slow, so the checks are dealt round eight files that run side by side:
   tools/davinci-1-tests.mjs to -8-tests.mjs. `DAVINCI_PART` is that file's share; run by itself, this file runs them all.
   A new test needs nothing more than being written here. */
const [PART, PARTS] = globalThis.DAVINCI_PART || [0, 1];
let dealt = 0;
function test(...args) { if (dealt++ % PARTS === PART) nodeTest(...args); }

const require = createRequire(import.meta.url);
const Core = require('../davinci-core.js');
let page = null;                                    // the document of the app being tested, for Pagewise's module
globalThis.document = { createElement: t => (page ? page.createElement(t) : F.makeCanvas()) };
const Scan = await import('../pagewise-scan.js');
const near = (a, b, d, why) => assert.ok(Math.abs(a - b) <= d, `${why || ''} got ${a}, wanted ${b} ± ${d}`);
const at = (h, x, y) => { const z = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z]; };

/* The sheet as `tick` finds it, or nothing when it is not sure. */
function find(frame) {
  const e = Core.findSheet(frame.data, frame.W, frame.H, { pages: [] });
  return e && e.sure >= Core.LIMITS.keepSure ? e.quad : null;
}
const lightFrom = (frame, quad) => Core.lightOf(Core.warp(frame.data, frame.W, frame.H, quad, 512, 512, 0), 512, 512);
/* The same picture out of focus: a box `r` dots each way, twice. */
function fuzzy(f, r) {
  let a = f.data; const W = f.W, H = f.H;
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) { const b = new Uint8ClampedArray(a.length); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { let s = 0; for (let k = -r; k <= r; k++) s += a[(Math.min(H - 1, Math.max(0, y + k * dy)) * W + Math.min(W - 1, Math.max(0, x + k * dx))) * 4 + c]; b[(y * W + x) * 4 + c] = s / (2 * r + 1); } a = b; }
  return { ...f, data: a };
}
/* How far, in millimetres on the paper, each printed cross on the finished page is from where it should be.
   The cross is looked for in the PIXELS of the page, not worked out from the corners. */
function crossErrors(sheet, data, w, h) {
  const grey = (x, y) => { const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4; return (data[i] + 2 * data[i + 1] + data[i + 2]) / 4; };
  return sheet.crosses.filter(c => c.name !== 'middle').map(c => {
    const X = Math.round(c.x * w), Y = Math.round(c.y * h), r = Math.round(w * 0.028); let best = -1, bx = 0, by = 0;
    const arm = Math.max(3, Math.round(w / 210 * 1.6));
    for (let y = Y - r; y <= Y + r; y++) for (let x = X - r; x <= X + r; x++) {
      let dark = 0; for (let k = -arm; k <= arm; k++) dark += 255 - grey(x + k, y) + 255 - grey(x, y + k);
      if (dark > best) { best = dark; bx = x; by = y; }
    }
    return Math.hypot((bx + 0.5) / w - c.x, ((by + 0.5) / h - c.y) * sheet.mmH / sheet.mmW) * sheet.mmW;
  });
}

/* ================= 1. THE SHEET ================= */
test('pagewise-scan.js is Pagewise’s own edge finder, byte for byte, when both are checked out', { skip: !fs.existsSync(new URL('../../cer/pagewise/scan.js', import.meta.url)) }, () => {
  assert.equal(read('pagewise-scan.js'), read('../cer/pagewise/scan.js'));
});

test('a sheet filmed from any angle comes out flat, whole and the right shape: wide top, narrow bottom, or leaning', () => {
  const sheet = F.worksheet(3);
  // lens 0.55 is a wide pocket camera on a stand; tip is how far it leans over the page.
  for (const pose of [{ tip: 0 }, { tip: 35, lens: 0.55 }, { tip: -35, lens: 0.55 }, { tip: 45, lens: 0.8 }, { tip: 25, lean: 15, spin: 8, lens: 0.7 }, { tip: 30, lean: -12, spin: -14, lens: 1.1 }]) {
    const f = F.photograph(sheet, { W: 1920, H: 1080, shade: 0.3, ...pose }), q = find(f), name = JSON.stringify(pose);
    assert.ok(q, 'found ' + name);
    f.quad.forEach((p, i) => near(Math.hypot((p[0] - q[i][0]) * f.W, (p[1] - q[i][1]) * f.H), 0, 1.5, 'corner ' + i + ' ' + name));
    const size = Core.pageSize(q, f.W, f.H, 1700);
    assert.equal(size.a4, true, 'known to be A4 ' + name);
    near(size.w / size.h, 210 / 297, 0.002, 'its shape ' + name);
    const wrong = crossErrors(sheet, Core.warp(f.data, f.W, f.H, q, size.w, size.h, 0), size.w, size.h);
    assert.ok(Math.max(...wrong) < 1.3, 'every printed cross within 1.3 mm of its place, ' + name + ': ' + wrong.map(e => e.toFixed(2)));
  }
});
test('a page that curls, as one in a stapled booklet does, is laid flat before anything is marked on it', () => {
  const sheet = F.worksheet(3);
  for (const pose of [{ curl: 0.015 }, { curl: 0.02, tip: 30, lens: 0.6 }, { curl: -0.015, tip: -25, spin: 5 }]) {
    const f = F.photograph(sheet, { W: 1920, H: 1080, ...pose }), q = find(f), size = Core.pageSize(q, f.W, f.H, 1700), name = JSON.stringify(pose);
    assert.ok(q.bow, 'seen to bow ' + name);
    f.quad.forEach((p, i) => near(Math.hypot((p[0] - q[i][0]) * f.W, (p[1] - q[i][1]) * f.H), 0, 4, 'corner ' + i + ' ' + name));
    const wrong = crossErrors(sheet, Core.warp(f.data, f.W, f.H, q, size.w, size.h, 0), size.w, size.h);
    assert.ok(Math.max(...wrong) < 2, name + ': ' + wrong.map(e => e.toFixed(2)));
  }
  assert.equal(find(F.photograph(sheet, { W: 1920, H: 1080, tip: 30 })).bow, undefined, 'and a flat one is left alone');
});
test('the plain crop Pagewise makes would have squashed the same tilted sheet, which is why the shape is worked out', () => {
  const f = F.photograph(F.worksheet(3), { W: 1920, H: 1080, tip: 40, lens: 0.55 }), flat = Scan.flatten(F.canvasOf(f), find(f));
  assert.ok(flat.width / flat.height > 0.85, 'sides averaged: ' + (flat.width / flat.height).toFixed(2) + ', and A4 is 0.71');
});
test('a sheet that is not A4 keeps the shape it has', () => {
  const strip = new F.Sheet(210, 120); strip.text(20, 20, 'EXIT TICKET', 6); strip.text(20, 60, 'WHAT IS 12 + 30', 5);
  const f = F.photograph(strip, { W: 1920, H: 1080, tip: 20, lens: 0.8 }), size = Core.pageSize(find(f), f.W, f.H, 1700);
  assert.equal(size.a4, false); near(size.ratio, 210 / 120, 0.2);
});
test('an empty desk and paper the colour of the desk are not found, and never guessed; half a sheet is the half that shows', () => {
  const s = F.worksheet(2), desk = F.photograph(s, { fill: 0.86 });
  for (let i = 0; i < desk.data.length; i += 4) { desk.data[i] = 92; desk.data[i + 1] = 70; desk.data[i + 2] = 54; }
  assert.equal(find(desk), null, 'an empty desk');
  const cut = F.photograph(s, { slide: [0, 300] }), top = find(cut); assert.ok(top, 'its foot is out of the picture: what shows is found');
  cut.quad.slice(0, 2).forEach(c => assert.ok(Math.min(...top.map(p => Math.hypot((p[0] - c[0]) * 1280, (p[1] - c[1]) * 720))) < 3, 'by its own two corners'));
  assert.equal(find(F.photograph(s, { desk: [246, 246, 246], noise: 2 })), null, 'white on white');
});

/* ================= 2. WHICH WAY UP ================= */
test('turning: a point goes where the page goes, and the corners agree with it', () => {
  const q = [[0.1, 0.1], [0.9, 0.12], [0.88, 0.9], [0.12, 0.88]];
  for (let t = 0; t < 4; t++) for (const [x, y] of [[0.2, 0.1], [0.75, 0.66]]) {
    const seen = Core.pageToFrame(q, 0, x, y), [X, Y] = Core.turnPoint(x, y, t), again = Core.pageToFrame(q, t, X, Y);
    near(seen[0], again[0], 1e-9); near(seen[1], again[1], 1e-9);
    const back = Core.frameToPage(q, t, ...seen); near(back[0], X, 1e-9); near(back[1], Y, 1e-9);
  }
  assert.deepEqual([0, 90, 180, 270, '90', 360, 45, null, 'up', undefined, true].map(Core.turnsFromDegrees), [0, 1, 2, 3, 1, 0, null, null, null, null, null]);
});
test('a page it knows is known again upside down, on its side, tilted and in other light', () => {
  const sheets = [1, 2, 3].map(n => F.worksheet(n)), watch = new Core.Watch();
  sheets.forEach((s, i) => { const f = F.photograph(s, {}); watch.hold(i + 1, lightFrom(f, find(f))); });
  for (const spin of [0, 90, 180, 270]) sheets.forEach((s, i) => {
    const f = F.photograph(s, { spin: spin + 5, tip: 28, lens: 0.6, shade: 0.4, warm: 1, W: 1600, H: 900 }), q = find(f), m = Core.matchPage(lightFrom(f, q), watch.pages);
    assert.equal(m.num, i + 1, 'sheet ' + (i + 1) + ' at ' + spin); assert.ok(m.sure, 'sure: ' + m.score.toFixed(2) + ' against ' + m.next.toFixed(2));
    const size = Core.pageSize(Core.turnQuad(q, m.turn), f.W, f.H, 1700);
    assert.ok(size.h > size.w, 'upright again'); assert.ok(Math.max(...crossErrors(s, Core.warp(f.data, f.W, f.H, q, size.w, size.h, m.turn), size.w, size.h)) < 1.6);
  });
  const other = F.photograph(F.worksheet(8), {}), m = Core.matchPage(lightFrom(other, find(other)), watch.pages);
  assert.ok(m.score < Core.SAME_SHEET, 'a sheet it has not seen is not one of them: ' + m.score.toFixed(2));
});
test('a sheet on its side is seen to be on its side without asking anybody', () => {
  for (const n of [1, 4, 6]) for (const [spin, want] of [[0, 1], [180, 1], [90, -1], [270, -1]]) { const f = F.photograph(F.worksheet(n), { spin }); assert.equal(Core.linesRun(lightFrom(f, find(f))), want, n + ' at ' + spin); }
});

/* ================= 3. WHAT IS NEW, AND WHAT IS IN THE WAY ================= */
test('one small digit is new writing; the same page nudged, or in a new shadow, is not', () => {
  const s = F.worksheet(5), base = F.photograph(s, {}), a = lightFrom(base, find(base));
  for (const o of [{ slide: [7, -5] }, { spin: 2.5 }, { shade: 0.35 }, { warm: 1, light: 0.85 }, { seed: 77 }]) {
    const f = F.photograph(s, o), c = Core.whatChanged(a.ink, lightFrom(f, find(f)).ink);
    assert.ok(c.added < Core.NEW_WRITING, 'nothing new for ' + JSON.stringify(o) + ': ' + c.added);
  }
  const w = s.copy(); w.write(w.answers[1].x, w.answers[1].y, '7', { size: 6 });
  const f = F.photograph(w, { slide: [4, 3] }), c = Core.whatChanged(a.ink, lightFrom(f, find(f)).ink);
  assert.ok(c.added >= Core.NEW_WRITING, 'a 7 is seen: ' + c.added);
  near((c.box[0] + c.box[2]) / 2 * 210, w.answers[1].x + 2, 5, 'where'); near((c.box[1] + c.box[3]) / 2 * 297, w.answers[1].y + 3, 6, 'where');
});
test('a hand on the page is waited for, and so is a page being moved; still again, it goes on', () => {
  const s = F.worksheet(6), w = new Core.Watch(), look = (o, sheet = s) => { const f = F.photograph(sheet, o), q = find(f); return w.look(q ? { light: lightFrom(f, q), quad: q } : { why: 'edges' }); };
  assert.equal(look({}).why, 'moving', 'one look is never enough');
  let r = look({ seed: 4 }); assert.equal(r.act, 'new'); w.hold(1, r.light);
  assert.equal(look({}).act, 'same');
  for (let i = 0; i < 3; i++) { r = look({ hand: { to: [0.62, 0.5], from: [0.8, 1.3] }, seed: i }); assert.equal(r.why, 'covered', 'hand, look ' + i + ': ' + r.act); }
  r = look({ hand: { to: [0.62, 0.5], from: [0.8, 1.3] }, seed: 9 }); assert.equal(r.act, 'same', 'it stays, and the page is read round it'); assert.ok(r.under.some(Boolean));
  look({}); assert.equal(look({}).act, 'same', 'the hand is gone and nothing was written');
  assert.equal(look({ slide: [120, 40] }).why, 'moving'); assert.equal(look({ slide: [120, 40], seed: 3 }).act, 'same');
  const done = s.copy(); done.write(done.answers[0].x, done.answers[0].y, '42', { size: 6 });
  assert.equal(look({}, done).why, 'moving', 'it has only just been put down');
  look({ seed: 8 }, done); r = look({ seed: 9 }, done); assert.equal(r.act, 'update', 'seen twice in the same place'); assert.equal(r.num, 1);
});

/* ================= 4. WHEN IT IS SENT ================= */
test('a page is sent once it is new and quiet, five seconds apart, eighty times, then it asks', () => {
  const L = Core.LIMITS, t = 1e6, s = o => Core.nextToSend({ auto: true, sent: 0, allowed: 40, lastAt: 0, now: t, waiting: [{ num: 2, since: t - 1000, quiet: true }], ...o });
  assert.deepEqual(s({}).send, 2);
  assert.equal(s({ auto: false }).why, 'off'); assert.equal(s({ waiting: [] }).why, 'nothing'); assert.equal(s({ busy: true }).why, 'busy');
  assert.equal(s({ lastAt: t - 3000 }).why, 'gap'); assert.equal(s({ lastAt: t - L.sendGapMs }).send, 2);
  assert.equal(s({ sent: 40 }).why, 'budget'); assert.equal(s({ sent: 40, allowed: 80 }).send, 2);
  assert.equal(s({ waiting: [{ num: 1, since: t - 2000, quiet: false }] }).why, 'writing');
  assert.equal(s({ waiting: [{ num: 1, since: t - L.settleMs, quiet: false }] }).send, 1, 'somebody who never stops writing is still marked');
  assert.equal(s({ waiting: [{ num: 3, since: t - 9000, quiet: true }, { num: 1, since: t - 10, quiet: true }] }).send, 3, 'whoever has waited longest');
});
test('model answers never cover a mark or each other, and sit on empty paper when there is some', () => {
  const ink = new Float32Array(Core.N * Core.N); for (let y = 0; y < Core.N; y++) for (let x = 0; x < 60; x++) ink[y * Core.N + x] = 0.5;
  const items = [100, 140, 180, 600].map(y => ({ x: 300, y, w: 180, h: 30 })), keep = items.map(i => ({ x: i.x - 4, y: i.y - 12, w: 64, h: 24 }));
  const put = Core.placeNotes(items, 595, 842, ink, keep), hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  put.forEach((a, i) => { assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 595 && a.y + a.h <= 842); assert.ok(a.x > 595 * 60 / 128 - 20, 'on the empty side'); keep.forEach(k => assert.ok(!hit(a, k))); put.slice(i + 1).forEach(b => assert.ok(!hit(a, b))); });
});

/* =====================================================================
   THE REAL APP, WITH A CAMERA IN FRONT OF IT
   ===================================================================== */
/* The app runs in a world of its own, whose lists are not this one's lists: compared by what they hold. */
const same = (a, b, why) => assert.equal(JSON.stringify(a), JSON.stringify(b), why);
const FULL = { 1: ['12', 'correct'], 2: ['7', 'wrong'], 3: ['30', 'partial'], 4: ['5', 'correct'], 5: ['99', 'wrong'] };
/* The stand-in AI. It is handed the picture and looks at it: which sheet, which way up, where the writing is. */
class Reader {
  constructor(sheets) { this.sheets = sheets.map((s, i) => ({ num: i + 1, sheet: s, light: this.see(this.plain(s)) })); this.asked = []; this.down = null; this.blindToTurns = false; this.slow = null; }
  plain(s) { const f = F.photograph(s, { W: 1000, H: 1300, fill: 0.9, noise: 0 }); const q = f.quad; return { data: Core.warp(f.data, f.W, f.H, q, 700, 990, 0), w: 700, h: 990 }; }
  see(p) { return Core.lightOf(p.data, p.w, p.h); }
  async answer(prompt, opts, engines) {
    const row = { prompt, engines: [...engines], pictures: (opts.images || []).length, kind: '' }; this.asked.push(row);
    if (this.slow) await this.slow(row);
    if (opts.signal && opts.signal.aborted) throw opts.signal.reason || new Error('stopped');
    if (this.down) throw this.down;
    if (!row.pictures) { row.kind = 'words'; return '{}'; }
    const pic = F.jpegs.get(opts.images[0].data); assert.ok(pic && pic.w, 'the AI was sent a real picture'); row.size = [pic.w, pic.h];
    const light = this.see(pic), m = Core.matchPage(light, this.sheets); row.sheet = m.num; row.turn = m.turn; row.score = m.score;
    if (/Which way up/.test(prompt)) { row.kind = 'way'; return JSON.stringify({ clockwise: this.blindToTurns ? 0 : m.turn * 90, ...(this.verdict ? this.verdict(row, m, pic) : {}) }); }
    if (!/worksheet, in order/.test(prompt)) { row.kind = 'help'; return JSON.stringify({ rungs: [], answer: 'Look at what the question gives you.', text: 'Look at what the question gives you.' }); }
    row.kind = 'mark';
    if (m.turn) return JSON.stringify({ clockwise: m.turn * 90, questions: [] });
    const { sheet, light: blank } = this.sheets[m.num - 1];
    return JSON.stringify({ questions: sheet.answers.map(a => {
      // Is there writing on this answer line, and where exactly does it end? (Looked for above the ruled line, which is print.)
      const N = Core.N, now = light.ink, was = blank.ink; let box = null;
      for (let y = Math.floor((a.y - 3) / 297 * N); y < Math.floor((a.y + 6) / 297 * N); y++) for (let x = Math.floor((a.x - 3) / 210 * N); x < (a.x + 44) / 210 * N; x++) if (now[y * N + x] > 0.12 && now[y * N + x] - Math.max(was[y * N + x], was[(y + 1) * N + x], was[(y - 1) * N + x]) > 0.08) box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
      const [wrote, verdict] = FULL[a.num], put = box ? [Math.round((box[1] + box[3] + 1) / 2 / N * 1000), Math.round((box[2] + 1) / N * 1000)] : [Math.round(a.y / 297 * 1000), Math.round(a.x / 210 * 1000)];
      return { continuation: false, number: String(a.num), page: 1, type: 'open', question: 'Sheet ' + m.num + ' question ' + a.num, options: [], option: '', answer: 'Model answer ' + m.num + '.' + a.num, explanation: 'Because of step ' + a.num, topic: '', lo: '', objective: '',
        studentAnswer: box ? wrote : '', verdict: box ? verdict : '', feedback: box ? 'Feedback ' + a.num : '', marks: box ? { correct: '2/2', partial: '1/2', wrong: '0/2' }[verdict] : '2', marksAwarded: '', at: put, tag: '', tagWhy: '' };
    }) });
  }
  count(kind) { return this.asked.filter(a => a.kind === kind).length; }
}
const answered = (sheet, nums) => { const s = sheet.copy(); nums.forEach(n => { const a = sheet.answers.find(x => x.num === n); if (a) s.write(a.x, a.y, FULL[n][0], { size: 6, seed: n }); }); return s; };

/* The app, a reader, and a webcam that shows whatever `show` is given. */
async function desk(o = {}) {
  const sheets = o.sheets || [F.worksheet(3), F.worksheet(4)], reader = new Reader(sheets);
  const app = await loadApp({ ai: (p, x, e) => reader.answer(p, x, e), scan: Scan, ...o.app }); page = app.document;
  const cam = { asks: [], live: [], fail: null, devices: [{ kind: 'videoinput', deviceId: 'lap', label: 'Laptop camera' }, { kind: 'videoinput', deviceId: 'osmo', label: 'OsmoPocket3' }, { kind: 'audioinput', deviceId: 'mic', label: 'Mic' }] };
  app.w.navigator.mediaDevices = {
    async getUserMedia(c) { cam.asks.push(JSON.parse(JSON.stringify(c))); if (cam.wait) await cam.wait; const no = typeof cam.fail === 'function' ? cam.fail(c) : cam.fail; if (no) throw Object.assign(new Error(no), { name: no });
      const id = (c.video.deviceId && c.video.deviceId.exact) || 'lap', t = { kind: 'video', readyState: 'live', getSettings: () => ({ deviceId: id }), stop() { this.readyState = 'ended'; cam.live = cam.live.filter(x => x !== t); } }; cam.live.push(t); return { getTracks: () => [t], getVideoTracks: () => [t] }; },
    async enumerateDevices() { return cam.devices; }
  };
  const D = app.w.DaVinci; let n = 0;
  const h = { app, reader, cam, sheets, D, w: app.w, $: app.$,
    show(sheet, pose = {}) { app.document.camera = sheet ? F.photograph(sheet, { W: 1280, H: 720, seed: ++n, ...pose }) : null; h.frame = app.document.camera; h.pose = pose; return h.frame; },
    async look(times = 1) { if (!h.sheet) h.show(null); for (let i = 0; i < times; i++) { await app.pass(4100); await app.settle(12); } },
    put(sheet, pose) { h.sheet = sheet; h.show(sheet, pose || h.pose); },
    async begin(sheet, pose, choice) { h.put(sheet, pose || {}); assert.equal(D.open(), true, app.w.__said.join(' | ')); if (choice) Object.assign(h.choice = {}, choice); await D.start(Object.assign({ subject: 'science', guidance: 'method' }, choice)); await app.settle(); },
    marks: () => app.w.marking.items, book: (uid = 'family-one') => [...app.db.data.entries()].filter(([k]) => k.startsWith('users/' + uid + '/mistakes/')).map(([, v]) => v),
    pixels: () => F.canvases.filter(c => c.width && c.height).length };
  F.canvases.length = 0;
  return h;
}

test('the whole app loads with Da Vinci in it, in both apps, under their own names', async () => {
  for (const papers of [false, true]) {
    const a = await loadApp({ ai: async () => '{}', papers, scan: Scan });
    assert.equal(a.w.APP_NAME, papers ? 'Polymath Papers' : 'Study Buddy'); assert.equal(a.w.APP_VERSION, 'v' + Core.VERSION); assert.equal(a.w.DaVinci.VERSION, Core.VERSION); assert.equal(a.w.DaVinci.state().phase, 'off');
    for (const id of ['davinciBtn', 'davinciWsBtn']) assert.equal(a.$(id).textContent, '📷 Da Vinci Beta'); assert.equal(a.errors.length, 0, a.errors.join('\n'));
  }
  assert.match(read('papers-home.js'), /icon: 'camera', text: 'Da Vinci \(Beta\)[^']*', run: function \(\) \{ press\('davinciBtn'\); \}/);
});

test('paper under a tilted camera, upside down: it is opened upright, marked, and every tick is beside its own answer', async () => {
  const h = await desk(), blank = h.sheets[0], done = answered(blank, [1, 2, 3]);
  await h.begin(done, { spin: 183, tip: 30, lens: 0.6 });
  await h.look(3); await h.look(2);
  const it = h.marks(), first = h.reader.asked[0];
  assert.equal(first.kind, 'way'); assert.equal(first.turn, 2, 'the AI really was shown it upside down');
  assert.ok(h.reader.asked.filter(a => a.kind === 'mark').every(a => a.turn === 0), 'and was asked to mark it only once it was upright');
  assert.equal(h.w.pages.length, 1); assert.equal(h.w.view, 'ws'); assert.ok(h.w.pages[0].baseH > h.w.pages[0].baseW);
  same(it.filter(i => i.marked).map(i => [i.number, i.verdict]), [['1', 'correct'], ['2', 'wrong'], ['3', 'partial']].filter(r => blank.answers.some(a => String(a.num) === r[0])));
  // Where the mark is on the PAPER: page place → the camera's picture (Da Vinci's corners) → the sheet (the camera's own truth).
  const inv = q => { const p = Core.frameToPage(h.frame.quad, 0, ...q); return [p[0] * 210, p[1] * 297]; }, s = h.D.state();
  for (const i of it.filter(x => x.marked)) {
    const a = blank.answers.find(x => String(x.num) === i.number), seen = Core.pageToFrame(s.quad, s.lastTurn, i.at.x / 1000, i.at.y / 1000), mm = inv(seen);
    assert.ok(mm[0] > a.x && mm[0] < a.x + 16, `question ${i.number}: the mark is ${mm[0].toFixed(1)} mm across, its answer starts at ${a.x.toFixed(1)}`); near(mm[1], a.y + 3, 3.5, `question ${i.number}: down the page`);
  }
  // …and the printed crosses on the page the app is holding are where they are on the paper, to a millimetre and a half.
  const own = h.w.pages[0].page.canvas, off = crossErrors(blank, own._px, own.width, own.height); assert.ok(Math.max(...off) < 1.5, off.map(e => e.toFixed(2)).join());
  assert.equal(h.D.state().phase, 'on'); await h.D.close('left'); assert.equal(h.app.errors.length, 0, h.app.errors.join('\n'));
});

test('the same for a sheet on either side, and one on its side at a slant', async () => {
  for (const pose of [{ spin: 90 }, { spin: 268, tip: -25, lens: 0.7 }]) {
    const h = await desk(), done = answered(h.sheets[0], [2]);
    await h.begin(done, pose); await h.look(4);
    const m = h.marks().filter(i => i.marked); same(m.map(i => i.number), ['2'], JSON.stringify(pose)); assert.ok(h.w.pages[0].baseH > h.w.pages[0].baseW);
    const a = h.sheets[0].answers.find(x => x.num === 2); near(m[0].at.x / 1000 * 210, a.x + 4, 6); near(m[0].at.y / 1000 * 297, a.y + 3, 3.5);
    await h.D.close('left');
  }
});

test('a first answer about which way up that is WRONG is caught when the page is marked, and turned once', async () => {
  const h = await desk(); h.reader.blindToTurns = true;
  await h.begin(answered(h.sheets[0], [1, 2]), { spin: 180 }); await h.look(4);
  const marks = h.reader.asked.filter(a => a.kind === 'mark'); assert.equal(marks[0].turn, 2); assert.equal(marks[1].turn, 0); assert.equal(marks.length, 2);
  same(h.marks().filter(i => i.marked).map(i => i.number), ['1', '2']); await h.D.close('left');
});

test('new writing is marked as they go, the marks stay put, and nothing is sent while nothing changes', async () => {
  const h = await desk(), blank = h.sheets[0];
  await h.begin(answered(blank, [1]), { tip: 20 }); await h.look(4);
  const one = h.marks().find(i => i.number === '1'), sent = h.reader.asked.length, looked = h.D.state().looked;
  await h.look(8); assert.equal(h.reader.asked.length, sent, 'eight more looks, nothing sent'); assert.ok(h.D.state().looked >= looked + 7, 'and it did look');
  // Somebody writes: a hand, then the answer, with the paper pushed a little to one side and turned a touch.
  h.put(answered(blank, [1, 2]), { tip: 20, hand: { to: [0.8, 0.45], from: [1.2, 1.3] } }); await h.look(2); assert.equal(h.reader.asked.length, sent, 'not while a hand is over it');
  h.put(answered(blank, [1, 2]), { tip: 20, slide: [22, -9], spin: 3 }); await h.look(6);
  assert.equal(h.reader.count('mark'), 2); same(h.marks().filter(i => i.marked).map(i => i.number), ['1', '2']);
  const again = h.marks().find(i => i.number === '1'); near(again.at.x, one.at.x, 14, 'the first tick has not moved'); near(again.at.y, one.at.y, 10, 'the first tick has not moved'); assert.equal(h.w.pages.length, 1, 'and it is still one page');
  await h.D.close('left');
});

test('a second sheet is a second page, and going back to the first is not a third', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1]), {}); await h.look(4);
  h.put(answered(h.sheets[1], [1, 2]), { spin: 90 }); await h.look(8); assert.equal(h.w.pages.length, 2);
  h.put(answered(h.sheets[0], [1]), { spin: 180, slide: [10, 0] }); await h.look(5); assert.equal(h.w.pages.length, 2); assert.equal(h.D.state().lastNum, 1); assert.equal(h.D.state().lastTurn, 2);
  same([...new Set(h.marks().filter(i => i.marked).map(i => i.page))], [1, 2]); await h.D.close('left');
});

test('the model answer is written beside what is wrong, not over a mark, and says how when it is tapped', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1, 2, 3]), {}, { subject: 'math' }); await h.look(5);
  const g = h.w.pages[0].svg.querySelectorAll('g[data-dv]'); assert.equal(g.length, 1);
  const notes = g[0].querySelectorAll('.dvAnswer').map(n => n.textContent), wrong = h.marks().filter(i => i.marked && i.verdict !== 'correct'); assert.equal(notes.length, wrong.length);
  wrong.forEach((i, k) => assert.ok(notes[k].includes(i.answer), notes[k])); assert.ok(!notes.some(t => /1\.4|1\.5/.test(t)), 'an answer to a question they have not done is not given away');
  g[0].querySelector('.dvAnswer').click(); assert.ok(!h.$('buddy').classList.contains('closed')); const card = h.$('markList').textContent; assert.match(card, /Because of step 2/); assert.match(card, /Feedback 2/);
  h.D.setNotes(false); assert.equal(h.w.pages[0].svg.querySelectorAll('g[data-dv]').length, 0); await h.D.close('left');
});

/* ================= THE APP'S OWN TOOLS, ON PAPER ================= */
test('Finish is ✅ Mark my work: pages already read are not sent again, and the mistakes go in the book with their solutions', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1, 2, 3]), { spin: 180 }); await h.look(5);
  const sent = h.reader.count('mark'); assert.equal(await h.D.finish(), true); await h.app.pass(3000);
  assert.equal(h.reader.count('mark'), sent, 'nothing sent twice'); assert.ok(h.w.marking.runAt); assert.equal(h.D.state().on, false, 'and the camera is off'); assert.equal(h.cam.live.length, 0);
  const book = h.book(), wrong = book.filter(m => !m.skipped); same(wrong.map(m => m.number).sort(), ['2', '3'].filter(n => h.sheets[0].answers.some(a => String(a.num) === n)));
  const two = wrong.find(m => m.number === '2'); assert.equal(two.answer, 'Model answer 1.2'); assert.equal(two.explanation, 'Because of step 2'); assert.equal(two.studentAnswer, '7'); assert.equal(two.feedback, 'Feedback 2'); assert.equal(two.child, 'Mei Test'); assert.match(two.docId, /^davinci-[a-z0-9]{12}$/);
  assert.equal(two.clean.state, 'wait', 'its question is cut out, and waits to be set out'); assert.equal(two.imagePath, '', 'nowhere to keep it in this test, so nothing is said to be kept');
  // Written on after finishing: only that page is read again, and the book is not doubled.
  await h.D.start(); h.put(answered(h.sheets[0], [1, 2, 3, 4]), { spin: 180 }); await h.look(9); await h.D.finish(); await h.app.pass(3000);
  assert.equal(h.book().filter(m => m.number === '2').length, 1); await h.D.close('left'); assert.equal(h.app.errors.length, 0, h.app.errors.join('\n'));
});
test('hints, Ask, printing, the pen, help levels and a live lesson see a scan as a worksheet; a consult and the whiteboard do not', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1]), {}); await h.look(4); const w = h.w, sent = h.reader.asked.length;
  assert.equal(w.workId(), h.D.scanId()); assert.equal(w.currentDocId, null);
  await w.askHintAt(w.pages[0], { x: 200, y: 200 }); await h.app.settle(); assert.ok(h.reader.asked.length > sent, 'a hint is asked for with the page'); assert.ok(h.reader.asked.at(-1).pictures >= 1);
  assert.ok(await w.printPageData(w.pages[0]), 'it can be drawn for printing'); w.annotations.push({ id: 'a1', type: 'text', page: 1, x: 50, y: 50, w: 100, h: 20, text: 'typed on the scan', size: 12 }); const pic = await w.markPagePicture(w.pages[0]); assert.ok(pic && pic.data);
  w.wbSnipStart(); assert.match(h.w.__said.at(-1), /not kept/); assert.equal(w.document.body.classList.contains('dvScan'), true);
  assert.match(read('consult.js'), /function onWorksheet\(\) \{[\s\S]{0,220}global\.scanOn\(\)\) return false;/); assert.match(read('davinci.css'), /body\.dvScan #saveBtn, body\.dvScan #wsBoardBtn, body\.dvScan #consultBtn/);
  await h.D.close('left');
});
test('a paper that is open lends its scan its key, level and locked help level, and is not written to', async () => {
  const h = await desk(), w = h.w; w.currentDocId = 'saved-paper'; w.view = 'ws'; w.docName = 'P5 Science CA1'; w.pages = [{ num: 1, wrap: w.document.createElement('div'), canvas: w.document.createElement('canvas'), svg: w.document.createElement('svg'), page: {}, baseW: 595, baseH: 842 }]; w.pdfDoc = { numPages: 1 };
  Object.assign(w.wsMeta, { level: 'P5', subject: 'science', guidance: 'concepts', guidanceLocked: true, school: 'Test Primary', assignmentId: 'set-1' }); w.wsKey.rows = [{ page: 9, number: '2', answer: '8' }]; const writes = h.app.db.log.length;
  await h.begin(answered(h.sheets[0], [2]), {}, { subject: 'science', guidance: 'answer' }); await h.look(4);
  assert.equal(w.docName, 'P5 Science CA1 (on paper)'); assert.equal(w.currentDocId, null); assert.equal(w.wsMeta.guidance, 'concepts', 'a locked level cannot be chosen away'); assert.equal(w.wsMeta.guidanceLocked, true); assert.equal(w.wsMeta.assignmentId, '', 'the scan is not handed in as the set paper'); assert.equal(w.wsKey.rows[0].answer, '8');
  assert.ok(!h.app.db.log.slice(writes).some(([, path]) => /tutorWorksheets/.test(path)), 'nothing was written to any worksheet'); await h.D.close('left');
});

/* ================= WHOSE IT IS ================= */
test('two children on one sign-in: each one’s mistakes are filed under that child, whoever is chosen next', async () => {
  const h = await desk({ app: { students: [{ name: 'Mei Test', level: 'P5', subject: 'both' }, { name: 'Jun Test', level: 'P3', subject: 'both' }] } }), w = h.w;
  await h.begin(answered(h.sheets[0], [1, 2]), {}); await h.look(4); assert.equal(h.D.state().child, 'Mei Test'); const id = h.D.scanId();
  w.pickStudent(1); await h.app.pass(3000);
  assert.equal(h.D.state().phase, 'off', 'Mei’s camera is not Jun’s'); assert.equal(h.cam.live.length, 0); assert.equal(w.pages.length, 0); assert.equal(w.marking.items.length, 0);
  same(h.book().map(m => [m.child, m.number, m.docId]), [['Mei Test', '2', id]]);
  await h.begin(answered(h.sheets[1], [2]), {}); await h.look(4); await h.D.finish(); await h.app.pass(3000);
  assert.notEqual(h.D.scanId(), id); same(h.book().filter(m => m.docId === h.D.scanId() && !m.skipped).map(m => m.child), ['Jun Test']); assert.equal(h.book().filter(m => m.docId === id).length, 1); await h.D.close('left');
});
test('another account signs in: the camera, the pages and the marks are gone, and the words wait for their own child', async () => {
  const h = await desk(), w = h.w; await h.begin(answered(h.sheets[0], [2]), {}); await h.look(4); h.app.db.refuse = new Error('offline');
  w.accountLeaves(); h.app.signIn('family-two', [{ name: 'Ravi Test', level: 'P4', subject: 'both' }]); h.app.db.refuse = null; await h.app.pass(5000);
  assert.equal(h.D.state().phase, 'off'); assert.equal(w.pages.length, 0); assert.equal(h.D.left(), 0); assert.equal(h.book('family-two').length, 0, 'nothing of theirs is in this family’s book');
  const owed = [...h.app.storage.entries()].filter(([k]) => /family-one/.test(k) && /davinci-/.test(k)); assert.equal(owed.length, 1); assert.ok(!/base64|data:image/.test(owed[0][1]), 'words, and no picture'); assert.equal(JSON.parse(owed[0][1]).child, 'Mei Test');
});
test('an answer that comes back after the scan was closed is nobody’s', async () => {
  const h = await desk(); let let_go; await h.begin(answered(h.sheets[0], [2]), {}); await h.look(0); h.reader.slow = row => (/in order/.test(row.prompt) ? new Promise(r => { let_go = r; }) : null); await h.look(4); assert.ok(let_go, 'it is being read');
  await h.D.close('left'); let_go(); await h.app.pass(3000); assert.equal(h.w.marking.items.length, 0); assert.equal(h.w.pages.length, 0); assert.equal(h.book().length, 0); assert.equal(h.D.left(), 0);
});
test('no verified approval, no camera: a kept answer, a waiting account, a guest and a missing gate are all refused before anything is asked', async () => {
  const g = (phase, more = {}) => id => ({ phase, uid: id, protected: true, record: { status: 'approved' }, ...more });
  for (const [gate, ok] of [[g('approved'), true], [g('staff', { record: null }), true], [g('pass', { record: null }), true], [g('approved', { protected: null }), false], [g('pending', { record: { status: 'pending' } }), false], [g('approved', { record: { status: 'pending' } }), false], [g('checking'), false], [g('guest'), false], [() => null, false], [() => g('approved')('somebody-else'), false]]) {
    const h = await desk({ app: { gate }, sheets: [F.worksheet(3)] }); assert.equal(h.D.open(), ok, JSON.stringify(gate('x'))); if (!ok) { await h.D.start(); assert.equal(h.cam.asks.length, 0); assert.ok(h.w.__said.length); }
  }
});

/* ================= A MISTAKE KEEPS ITS OWN QUESTION, AND NOTHING ELSE OF THE PAGE ================= */
/* Somewhere to keep files, somebody to read a cut-out and somebody to draw: what the server and Storage do. */
function shelf(h, o = {}) {
  const w = h.w, files = new Map(), S = { files, asks: [], draws: [], gone: [], down: false };
  const blank = (cw, ch) => { const c = w.document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
  const canvasOf = url => { const p = F.jpegs.get(String(url).split(',')[1]); assert.ok(p, 'a real picture'); const c = blank(p.w, p.h); c._px.set(p.data); return c; };
  w.storage = { ref: p => ({ putString: async d => { if (S.down) throw new Error('offline'); files.set(p, d); }, getDownloadURL: async () => { if (!files.has(p)) throw new Error('none'); return 'https://files.test/' + p; }, delete: async () => { S.gone.push(p); files.delete(p); } }) };
  w.__stored = async url => { const p = String(url).replace('https://files.test/', ''); return files.has(p) ? canvasOf(files.get(p)) : null; }; w.__canvasOf = async url => canvasOf(url);
  h.app.run('mbStoredPage = window.__stored; mcCanvasOf = window.__canvasOf; mcFinish = async function (url) { return url; };', 'test');
  w.mistakeCleanAsk = async (action, payload) => { S.asks.push({ action, payload }); if (o.ask) { const said = await o.ask(action, payload); if (said) return said; }
    return { engine: 'openai', model: 'reader', result: action === 'read' ? { blocks: [{ type: 'text', text: 'Set out: ' + payload.question }, { type: 'image', page: 1, box_2d: [200, 100, 700, 900] }], questionBox: [100, 50, 800, 950], questionPage: 1 } : action === 'refine' ? { clean: true } : { faithful: true, differences: [] } }; };
  w.redrawPicture = async (prompt, url) => { S.draws.push(prompt); return { url, engine: 'openai' }; };
  return S;
}
const shapeOf = url => { const p = F.jpegs.get(String(url).split(',')[1]); return p.w / p.h; };

test('a mistake from a scan keeps its own question, set out as text with its figure redrawn, and nothing else of the page is kept', async () => {
  const h = await desk(), S = shelf(h), w = h.w; await h.begin(answered(h.sheets[0], [1, 2, 3]), { spin: 180, tip: 20 }); await h.look(5);
  const whole = w.scanWork.sheets[0].canvas, page = whole.width / whole.height; let first = null; const put = w.storage.ref; w.storage.ref = p => { const r = put(p); return { ...r, putString: async d => { first ||= { p, d }; return r.putString(d); } }; };
  await h.D.finish(); await h.app.pass(4000); await h.app.settle(200);
  const book = [...w.mistakes].filter(m => !m.skipped), right = h.book().filter(m => m.verdict === 'correct'); assert.ok(book.length >= 1); assert.equal(right.length, 0);
  for (const m of book) {
    assert.equal(m.clean.state, 'done', JSON.stringify(m.clean)); assert.equal(m.blocks[0].text, 'Set out: ' + m.question); const fig = m.blocks[1]; assert.equal(fig.type, 'image'); assert.ok(fig.orig && fig.path !== fig.orig, 'the redraw is shown and the paper’s own is kept behind it'); assert.ok(!fig.kept && !fig.todo);
    assert.equal(m.shot, 'question'); for (const p of [m.imagePath, fig.path, fig.orig]) { assert.ok(p.startsWith('tutor-mistakes/family-one/' + m.id) || p.startsWith('tutor-mistakes/family-one/k'), p); assert.ok(S.files.has(p), p + ' is there'); }
  }
  // Told, at every step, that the pupil's own pencil is on it; and the artist too.
  assert.ok(S.asks.length >= 3 * book.length); assert.ok(S.asks.every(a => a.payload.written === true)); assert.ok(S.draws.every(p => /A PUPIL HAS WRITTEN ON THIS PAPER BY HAND/.test(p)));
  // The first, wider cut was never the page, and is gone once the question has been cut out of it.
  assert.ok(first && shapeOf(first.d) > page * 1.15, 'a part of the page: ' + shapeOf(first.d).toFixed(2) + ' against ' + page.toFixed(2)); assert.ok(!S.files.has(first.p), 'and it is deleted'); assert.equal(S.files.size, 3 * book.length, [...S.files.keys()].join('\n'));
  for (const d of S.files.values()) assert.ok(shapeOf(d) > page * 1.15, 'nothing kept is a whole page');
  await h.D.close('close'); await h.app.pass(6000); assert.equal(h.D.left(), 0); same(Object.keys(w._scanCuts), []); assert.equal(h.app.errors.length, 0, h.app.errors.join('\n'));
  // Taken out of the book, its pictures go with it.
  h.app.run('askSure = async function () { return true; };', 'test'); for (const m of [...w.mistakes]) await w.deleteMistake(m.id); await h.app.pass(3000); assert.equal(S.files.size, 0, [...S.files.keys()].join('\n'));
});
test('closed without finishing: the question was cut out before the page was emptied', async () => {
  const h = await desk(), S = shelf(h); await h.begin(answered(h.sheets[0], [1, 2]), {}); await h.look(4);
  await h.D.close('left'); assert.equal(h.D.left(), 0); await h.app.pass(4000); await h.app.settle(200);
  const two = h.book().find(m => m.number === '2'); assert.equal(two.clean.state, 'done'); assert.equal(two.blocks.length, 2); assert.equal(S.files.size, 3); same(Object.keys(h.w._scanCuts), []); assert.match(h.w.__said.join(' '), /its pictures are deleted\. 1 mistake is going into the mistake book, each with its own question/);
});
test('nowhere to save the cut-out just now: it is read from the copy in hand, and the words are never lost', async () => {
  const h = await desk(), S = shelf(h), w = h.w; S.down = true; await h.begin(answered(h.sheets[0], [2]), {}); await h.look(4); await h.D.finish(); await h.app.pass(2000);
  const two = () => h.book().find(m => m.number === '2'); assert.equal(two().answer, 'Model answer 1.2'); assert.equal(two().imagePath, ''); assert.equal(S.files.size, 0); assert.equal(Object.keys(w._scanCuts).length >= 1, true, 'still in hand');
  await h.D.close('close'); S.down = false; await h.app.pass(6 * 60000); w.mcSweep(); await h.app.pass(12 * 60000); w.mcSweep(); await h.app.pass(3000); await h.app.settle(200); assert.equal(two().clean.state, 'done', JSON.stringify(two().clean)); assert.equal(two().blocks.length, 2, 'set out on a later go'); assert.ok(S.files.size >= 2);
});
test('no internet when the scan is closed: filed later in the same tab with its question, and by a later visit with its words', async () => {
  const h = await desk(), S = shelf(h), w = h.w; await h.begin(answered(h.sheets[0], [2]), {}); await h.look(4); h.app.db.refuse = new Error('offline'); await h.D.close('left'); await h.app.pass(1000);
  assert.equal(h.book().length, 0); assert.equal(Object.keys(w._scanCuts).length, 1); assert.ok([...h.app.storage.values()].every(v => !/base64|data:image/.test(v)), 'never written to the device');
  h.app.db.refuse = null; await h.app.pass(60000); await h.app.settle(200); assert.equal(h.book().length, 1); assert.equal(h.book()[0].blocks.length, 2); assert.equal(S.files.size, 3);
  // The tab was closed instead: another visit finds the words on the device, and has nothing to cut from.
  const g = await desk(), T = shelf(g); await g.begin(answered(g.sheets[0], [2]), {}); await g.look(4); g.app.db.refuse = new Error('offline'); await g.D.close('left'); await g.app.pass(1000); g.app.run('_scanCuts = {}', 'test'); g.app.db.refuse = null; await g.app.pass(60000);
  assert.equal(g.book().length, 1); assert.equal(g.book()[0].clean.state, 'done'); assert.equal(T.files.size, 0); assert.equal(T.asks.length, 0, 'and nobody is asked to read what is not there');
});
test('another account signs in while a cut-out waits: it is dropped, and nothing of it reaches their folder', async () => {
  const h = await desk(), S = shelf(h), w = h.w; S.down = true; await h.begin(answered(h.sheets[0], [2]), {}); await h.look(4); await h.D.finish(); await h.app.pass(1000); assert.ok(Object.keys(w._scanCuts).length);
  w.accountLeaves(); w.mcReset(); h.app.signIn('family-two', [{ name: 'Ravi Test', level: 'P4', subject: 'both' }]); S.down = false; await h.app.pass(60000);
  same(Object.keys(w._scanCuts), []); assert.equal(S.files.size, 0); assert.equal(h.book('family-two').length, 0); assert.equal(w.scanCutUrl('family-two', 'k1'), '');
});
test('which part of the page a question is: from the answer before it to the answer after it, never less than it needs', () => {
  const it = (number, y, more = {}) => ({ number: String(number), page: 1, at: y == null ? null : { y, x: 500 }, ...more }), P = (list, i) => Core.questionParts(list, i), one = (list, i) => { const p = P(list, i); assert.equal(p.length, 1); return [p[0].page, +p[0].top.toFixed(3), +p[0].bot.toFixed(3)]; };
  const plain = [it(1, 200), it(2, 450), it(3, 700)]; same(one(plain, 0), [1, 0, 0.462]); same(one(plain, 1), [1, 0.188, 0.712]); same(one(plain, 2), [1, 0.438, 1]);
  // (b) needs the words over (a): the parts of one question are one question.
  const parts = [it(1, 200), it('2(a)', 400), it('2(b)', 550), it('3', 800)]; same(one(parts, 2), [1, 0.188, 0.812]); same(one(parts, 1), [1, 0.188, 0.812]);
  // Two questions side by side: all of the page, for no strip of it is one question.
  same(one([it(1, 200), it(2, 800), it(3, 210), it(4, 790)], 1), [1, 0, 1]);
  // Over the page: the foot of one and the head of the next, down to the next answer.
  const over = [it(4, 600), it(5, 150, { page: 1, endPage: 2, atPage: 2 }), it(6, 500, { page: 2 })]; same(P(over, 1).map(p => [p.page, +p.top.toFixed(3), +p.bot.toFixed(3)]), [[1, 0.588, 1], [2, 0, 0.512]]);
  // A question left blank has no place of its own; nor may a wrong place leave a sliver.
  same(one([it(1, 200), it(2, null), it(3, 700)], 1), [1, 0.188, 0.712]); const thin = one([it(1, 480), it(2, 510), it(3, 540)], 1); assert.ok(thin[2] - thin[1] >= 0.179 && thin[1] < 0.42 && thin[2] > 0.51, thin.join());
  // Nothing to go by: the page, and not a crash.
  same(one([it('', null)], 0), [1, 0, 1]); same(P([], 0), []); same(P([{ number: '1' }], 0), []); same(P(null, 3), []);
});

/* ================= WHAT IS KEPT: THE MISTAKES, AND NOTHING ELSE ================= */
test('every still is emptied as soon as it has been looked at, and closing leaves no picture anywhere', async () => {
  const h = await desk(), w = h.w; await h.begin(answered(h.sheets[0], [1, 2]), { spin: 180, tip: 20 });
  for (let i = 0; i < 7; i++) { await h.look(1); assert.equal(h.D.left('still'), 0, 'after look ' + (i + 1)); assert.ok(h.D.left('page') <= w.pages.length); }
  assert.ok(h.D.ledger.made > 8, 'there was something to delete: ' + h.D.ledger.made); await w.printWorksheet(false).catch(() => {}); await h.app.settle(); w.$('printSheet').append(w.document.createElement('img'));
  await h.D.finish(); await h.app.pass(2000); await h.D.close('close'); await h.app.pass(12000);
  assert.equal(h.D.left(), 0); assert.equal(h.D.ledger.made, h.D.ledger.gone); assert.equal(h.pixels(), 0, 'no canvas made by the app holds a single dot' + F.canvases.filter(c => c.width && c.height).map(c => c._from || '').join('\n')); assert.equal(w.$('printSheet').childNodes.length, 0); assert.equal(w.$('pagesContainer').childNodes.length, 0); assert.equal(w.pdfDoc, null); assert.equal(Object.keys(w._premark.pages).length, 0); assert.equal(w._sharpPages.length, 0); assert.equal(h.D.watch.pages.length, 0);
  // …nor in the database, nor on the device, nor queued for the rewards.
  const everything = JSON.stringify([...h.app.db.data.values(), ...h.app.storage.values()]); assert.ok(!/data:image|base64|cGljdHVyZS/.test(everything)); assert.ok([...h.app.db.data.keys()].every(k => !/worksheets/i.test(k)), [...h.app.db.data.keys()].join());
  assert.equal(h.app.db.log.filter(([op]) => op === 'delete').length, 0, 'and nothing that was saved before was deleted');
});
test('a look that goes wrong half way still empties its still; closing in the middle of anything leaves nothing', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1]), {}); const real = Scan.detect; h.w.PagewiseScan = { ...Scan, detect() { throw new Error('boom'); } }; await h.look(3); assert.equal(h.D.left('still'), 0); assert.equal(h.D.state().phase, 'on', 'and it goes on looking'); h.w.PagewiseScan = Scan; assert.ok(real);
  h.reader.slow = () => new Promise(() => {}); await h.look(3); await h.D.close('left'); await h.app.pass(5000); assert.equal(h.D.left(), 0); assert.equal(h.pixels(), 0, F.canvases.filter(c => c.width && c.height).map(c => c._from || '').join('\n')); assert.equal(h.cam.live.length, 0);
});
test('opening a saved worksheet over a scan closes it properly, and the saved one is untouched', async () => {
  const h = await desk(), w = h.w; h.app.db.data.set('tutorWorksheets/older', { ownerUid: 'family-one', name: 'Older', pages: 1 }); const was = JSON.stringify(h.app.db.data.get('tutorWorksheets/older'));
  await h.begin(answered(h.sheets[0], [2]), {}); await h.look(4); w.pdfOpen = () => ({ promise: Promise.resolve({ numPages: 1, destroy() {}, getPage: async () => ({ getViewport: ({ scale }) => ({ width: 595 * scale, height: 842 * scale }), render: () => ({ promise: Promise.resolve(), cancel() {} }), cleanup() {}, getTextContent: async () => ({ items: [] }) }) }) });
  assert.equal(await w.loadPdf(new Uint8Array([1, 2, 3]), 'Older'), true); await h.app.pass(3000);
  assert.equal(h.D.state().phase, 'off'); assert.equal(h.D.left(), 0); assert.equal(w.scanOn(), false); assert.equal(w.pages.length, 1); assert.equal(w.docName, 'Older'); assert.equal(w.document.body.classList.contains('dvScan'), false); assert.equal(JSON.stringify(h.app.db.data.get('tutorWorksheets/older')), was); same(h.book().map(m => m.number), ['2']);
});

/* ================= THE CAMERA ================= */
test('the camera is asked for only after “Start camera”, with no sound, and is off after every way of stopping', async () => {
  const ways = { stop: h => h.D.stop(), tab: h => { h.w.document.hidden = true; h.w.document.fire('visibilitychange'); }, left: h => h.w.showView('home'), child: h => h.w.setActiveIdx(1), page: h => h.app.fireWindow('pagehide'), pulled: h => h.cam.live[0].onended(), close: h => h.D.close('close') };
  for (const [name, off] of Object.entries(ways)) {
    const h = await desk({ sheets: [F.worksheet(3)], app: { students: [{ name: 'Mei Test', level: 'P5', subject: 'both' }, { name: 'Jun Test', level: 'P3', subject: 'both' }] } }); h.D.open(); assert.equal(h.cam.asks.length, 0, 'the card comes first'); assert.ok(h.w.document.getElementById('dvCard'));
    h.D.cancel(); assert.equal(h.D.state().phase, 'off'); await h.begin(answered(h.sheets[0], [1]), {}); assert.equal(h.cam.asks.length, 1); assert.equal(h.cam.asks[0].audio, false); assert.equal(h.cam.live.length, 1); assert.match(h.w.document.getElementById('dvDock').textContent, /● Camera on/);
    await h.look(3); off(h); await h.app.settle(); assert.equal(h.cam.live.length, 0, name); assert.equal(h.D.state().on, false, name); const looked = h.D.state().looked; await h.look(2); assert.equal(h.D.state().looked, looked, 'and it does not look again: ' + name); assert.equal(h.D.left('still'), 0); await h.D.close('left');
  }
});
test('ten minutes with nothing new and it switches itself off, and says so', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); await h.begin(answered(h.sheets[0], [1]), {}); await h.look(4); h.sheet = null; h.w.DaVinciCore.LIMITS.sampleMs = 12000;      // (ten minutes in fewer looks)
  await h.app.pass(9 * 60000); assert.equal(h.D.state().on, true); await h.app.pass(2 * 60000); assert.equal(h.D.state().on, false); assert.equal(h.cam.live.length, 0); assert.match(h.D.state().status, /nothing had changed/); assert.equal(h.w.pages.length, 1, 'the scan is still there to read'); await h.D.close('left');
});
test('every refusal says what to do about it, and Start can be pressed again', async () => {
  for (const [name, words] of [['NotAllowedError', /blocked for this page/], ['NotFoundError', /No camera was found/], ['NotReadableError', /Another app is using/], ['TypeError', /did not start/]]) {
    const h = await desk({ sheets: [F.worksheet(3)] }); h.cam.fail = name; await h.begin(h.sheets[0], {}); assert.match(h.D.state().status, words, name); assert.equal(h.D.state().phase, 'card'); assert.equal(h.D.state().on, false); assert.match(h.w.document.getElementById('dvCard').textContent, words); h.cam.fail = null; await h.D.start(); assert.equal(h.D.state().on, true); await h.D.close('left');
  }
  const h = await desk({ sheets: [F.worksheet(3)] }); h.w.isSecureContext = false; await h.begin(h.sheets[0], {}); assert.match(h.D.state().status, /secure address/); h.w.isSecureContext = true; h.w.navigator.mediaDevices = null; await h.D.start(); assert.match(h.D.state().status, /cannot use a camera/);
});
test('another camera can be picked, is remembered on this device, and is let go of when it is not plugged in', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); await h.begin(answered(h.sheets[0], [1]), {}); same(h.D.state().cameras.map(c => c.name), ['Laptop camera', 'OsmoPocket3']); await h.D.pickCamera('osmo'); await h.app.settle(); assert.equal(h.cam.asks.at(-1).video.deviceId.exact, 'osmo'); assert.equal(h.cam.live.length, 1, 'one camera at a time'); assert.equal(h.D.state().camera, 'osmo'); await h.D.close('left');
  h.cam.fail = c => (c.video.deviceId ? 'OverconstrainedError' : null); await h.begin(answered(h.sheets[0], [1]), {}); assert.equal(h.D.state().on, true); assert.equal(h.D.state().camera, 'lap'); await h.D.close('left');
});
test('stopped while the browser is still asking: the camera that arrives late is switched straight off', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); let yes; h.cam.wait = new Promise(r => { yes = r; }); h.put(h.sheets[0], {}); h.D.open(); const going = h.D.start(); await h.app.settle(4); assert.equal(h.D.state().phase, 'asking'); h.D.stop(); yes(); await going; await h.app.settle(); assert.equal(h.cam.live.length, 0); assert.equal(h.D.state().phase, 'off');
});

/* ================= WHAT LEAVES THE DEVICE ================= */
test('never video: nothing in it can record or stream, and only the sheet itself is ever sent', async () => {
  for (const f of ['davinci.js', 'davinci-core.js', 'pagewise-scan.js']) assert.doesNotMatch(read(f).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ''), /MediaRecorder|RTCPeerConnection|captureStream|WebSocket|sendBeacon|fetch\(|XMLHttpRequest|indexedDB|putString|\.upload/, f);
  const h = await desk(); await h.begin(answered(h.sheets[0], [1, 2]), { tip: 20 }); await h.look(6); const sent = h.reader.asked.filter(a => a.pictures); assert.equal(sent.length, 2, 'one to see which way up, one to mark, in ' + h.D.state().looked + ' looks');
  for (const p of F.jpegs.values()) { const edge = [Math.ceil(p.w * 0.01), Math.floor(p.w * 0.99)].map(x => p.data[(Math.floor(p.h / 2) * p.w + x) * 4]); assert.ok(edge.every(v => v > 150), 'its edges are paper, not desk: ' + edge + ' of ' + p.w + 'x' + p.h); }
  assert.ok(sent.every(a => !a.engines.includes('kimi')), 'only the two companies the card names'); await h.D.close('left');
});
test('each picture is shown as it leaves and listed after, by hints and Ask too; a failure says so and is tried again three times, then once a minute', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1]), {}); let seen = ''; h.reader.slow = () => { seen = h.w.document.getElementById('dvDock').textContent; }; await h.look(4); assert.match(seen, /Sending a picture/);
  const log = h.D.state().log; assert.equal(log.length, h.reader.asked.filter(a => a.pictures).length); assert.ok(log.every(r => r.state === 'sent' && r.bytes > 1000)); assert.match(h.w.document.getElementById('dvDock').textContent, /Nothing is being sent now/);
  h.reader.down = new Error('no'); h.put(answered(h.sheets[0], [1, 2]), {}); const failed = () => h.D.state().log.filter(r => r.state === 'failed').length; await h.look(9); assert.equal(failed(), 3); assert.match(h.D.state().status, /again in a minute/); await h.look(16); assert.equal(failed(), 4, 'a minute later, once more'); assert.match(h.D.state().status + h.D.state().waiting, /./); assert.equal(h.D.state().waiting, 1, 'and the page still waits to be marked');
  h.reader.down = null; await h.D.markNow(); same(h.marks().filter(i => i.marked).map(i => i.number), ['1', '2']); await h.D.close('left');
});
test('“Mark as I write” off: nothing is sent until “Mark now”', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1]), {}); h.D.setAuto(false); await h.look(8); assert.equal(h.reader.count('mark'), 0); assert.equal(await h.D.markNow(), true); assert.equal(h.reader.count('mark'), 1); await h.D.close('left');
});
test('eighty pictures by itself, and then it asks', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }), L = h.w.DaVinciCore.LIMITS; assert.equal(L.autoPictures, 80); assert.equal(L.sampleMs, 1000); assert.ok(L.sendGapMs >= 5000); await h.begin(answered(h.sheets[0], [1]), {}); await h.look(4); assert.equal(h.D.state().sentAuto, 2, 'the look at a new page and its marking'); assert.equal(h.D.state().allowed, 80); await h.D.close('left');
});
test('what the first card promises is what the numbers and the code do', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); h.D.open(); const t = h.w.document.getElementById('dvCard').textContent;
  for (const say of [/every second\. /, /or of all the camera sees, if I cannot make out its edges/, /no video is recorded or sent/, /ChatGPT, or Google Gemini/, /deleted as soon as it has been looked at/, /deleted when you close the scan/, /goes wrong is kept in Mei Test’s mistake book, with the marks and its own part of the page/, /The rest of the page is not kept/, /goes to ChatGPT or Google Gemini once more/, /deleted when the mistake is/, /30 days at OpenAI and 55 days at Google/]) assert.match(t, say); assert.doesNotMatch(t, /—/); h.D.cancel();
});

/* =====================================================================
   FOUND BY A SECOND PAIR OF EYES, and kept found
   ===================================================================== */
test('two worksheets laid out alike are two pages: the second never takes the place, or the marks, of the first', async () => {
  for (const [a, b] of [[1, 5], [4, 12], [9, 12]]) {
    const A = F.worksheet(a), B = F.worksheet(b), h = await desk({ sheets: [A, B] }); await h.begin(answered(A, [2, 3]), {}); await h.look(4); h.put(answered(B, [2]), { tip: 15 }); await h.look(9);
    assert.equal(h.w.pages.length, 2, a + ' then ' + b); same(h.marks().filter(i => i.marked).map(i => i.question.slice(0, 7) + ' ' + i.number), ['Sheet 1 2', ...(A.answers.length > 2 ? ['Sheet 1 3'] : []), 'Sheet 2 2']); await h.D.close('left');
  }
});
test('stopped before any sheet was seen: the panel goes away, and Da Vinci opens again', async () => {
  for (const off of [h => h.D.stop(), h => h.cam.live[0].onended()]) { const h = await desk({ sheets: [F.worksheet(3)] }); await h.begin(null, {}); await h.look(1); assert.ok(h.w.document.getElementById('dvDock').isConnected); off(h); assert.equal(h.w.document.getElementById('dvDock').isConnected, false); assert.equal(h.w.document.body.classList.contains('dvOn'), false); assert.equal(h.D.open(), true); h.D.cancel(); }
});
test('closed a moment after Finish was pressed: what had been marked is still filed, once', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [2, 3]), {}); await h.look(5); const want = h.marks().filter(i => i.marked && i.verdict !== 'correct').length; let go; h.w.loadTeachingNotes = () => new Promise(r => { go = r; });
  const going = h.D.finish(); await h.app.settle(4); assert.equal(h.w.marking.running, true); await h.D.close('left'); go([]); await going; await h.app.pass(4000); assert.equal(h.book().length, want); assert.equal(h.D.left(), 0);
});
test('a second Finish that fails says so, keeps the page waiting, and the next one finishes it; new pages are counted once', async () => {
  const h = await desk(), counted = []; const real = h.w.markCountUsage; h.w.markCountUsage = (items, was) => { counted.push(items.length); return real(items, was); }; await h.begin(answered(h.sheets[0], [1, 2]), {}); await h.look(4); assert.equal(await h.D.finish(), true); assert.equal(counted.length, 1);
  await h.D.start(); h.D.setAuto(false); h.put(answered(h.sheets[1], [1, 2]), {}); await h.look(5); assert.equal(h.w.pages.length, 2); h.reader.down = new Error('no'); const trying = h.D.finish(); await h.app.pass(30000); assert.equal(await trying, false); assert.match(h.D.state().status, /did not finish/); assert.ok(h.D.state().waiting >= 1); assert.equal(h.marks().filter(i => i.marked && i.page === 1).length, 2, 'page 1 keeps its marks');
  h.reader.down = null; assert.equal(await h.D.finish(), true); await h.app.pass(2000); assert.equal(counted.length, 2, 'page 2 is counted, once'); assert.equal(counted[1], h.marks().filter(i => i.page === 2).length); assert.equal(await h.D.finish(), true); assert.equal(counted.length, 2); await h.D.close('left');
});
test('closed while the first page is opening over a saved paper: the paper is still there and no scan appears', async () => {
  const h = await desk(), w = h.w; let saved; w.leaveWorksheet = () => new Promise(r => { saved = r; }); w.currentDocId = 'saved-paper'; w.view = 'ws'; w.docName = 'Mine'; const mine = [{ num: 1, wrap: w.document.createElement('div'), canvas: w.document.createElement('canvas'), svg: w.document.createElement('svg'), page: {}, baseW: 595, baseH: 842 }]; w.pages = mine; w.pdfDoc = { numPages: 1 };
  await h.begin(answered(h.sheets[0], [2]), {}); await h.look(4); assert.ok(saved, 'it is waiting for the save'); await h.D.close('left'); saved(true); await h.app.pass(3000); assert.equal(w.currentDocId, 'saved-paper'); assert.equal(w.pages, mine); assert.equal(w.scanOn(), false); assert.equal(w.document.body.classList.contains('dvScan'), false); assert.equal(h.D.left(), 0);
});
test('✅ Mark my work pressed in the panel at the side leaves Da Vinci’s own buttons working; a page is not turned under a marking', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1, 2]), {}); await h.look(4); h.D.stop(); let go; h.w.loadTeachingNotes = () => new Promise(r => { go = r; }); const run = h.w.runMarking(); await h.app.settle(4); assert.equal(h.D.turn(1, 1), false); assert.equal(h.w.document.getElementById('dvFinish').disabled, true); go([]); await run; await h.app.settle(); assert.equal(h.w.document.getElementById('dvFinish').disabled, false); await h.D.close('left');
});
test('a page the AI cannot get upright is left to the student, and is never called marked', async () => {
  const h = await desk(); await h.begin(answered(h.sheets[0], [1]), {}); const was = h.reader.answer.bind(h.reader); h.reader.answer = async (p, o, e) => (/in order/.test(p) ? '{"clockwise":180,"questions":[]}' : was(p, o, e)); await h.look(4); assert.match(h.D.state().status + h.w.__said.join(), /use the turn buttons/); assert.equal(h.marks().length, 0); assert.equal(h.w.scanWork.rows[1], undefined); assert.equal(h.w._premark.pages[1], undefined);
  h.reader.answer = was; h.D.turn(1, 2); await h.look(8); same(h.marks().filter(i => i.marked).map(i => i.number), ['1']); await h.D.close('left');
});
test('closing takes the ✂️ cut-out with it, stops the question about which way up, and the next scan starts clean', async () => {
  const h = await desk(), w = h.w; await h.begin(answered(h.sheets[0], [1]), {}); await h.look(4); w.chatSnip = { epoch: w.wsEpoch, image: 'picture', thumb: 'data:image/jpeg;base64,xx' }; await h.D.close('left'); assert.equal(w.chatSnip, null);
  let late; h.reader.slow = row => (/Which way/.test(row.prompt) ? new Promise(r => { late = r; }) : null); await h.begin(answered(h.sheets[0], [1]), {}); await h.look(2); assert.ok(late); await h.D.close('left'); h.reader.slow = null; await h.begin(answered(h.sheets[1], [2]), {}); late(); await h.look(5); assert.equal(w.pages.length, 1); same(h.marks().filter(i => i.marked).map(i => i.question), ['Sheet 2 question 2']); await h.D.close('left'); assert.equal(h.D.left(), 0);
});
test('blanks counted as wrong stay so on a finished scan; the app never marks a scan ahead by itself; a book left on the page is not somebody writing', async () => {
  const h = await desk(), w = h.w; await h.begin(answered(h.sheets[0], [1]), {}); await h.look(4); assert.equal(await h.D.finish(), true); w.markBlanksWrongOn = () => true; w.scanShowMarks(); const blanks = h.sheets[0].answers.length - 1; assert.equal(w.marking.items.filter(i => i.blankWrong).length, blanks);
  w.marking.runAt = null; const sent = h.reader.asked.length; await w.premarkTick(); assert.equal(h.reader.asked.length, sent);
  await h.D.start(); h.put(answered(h.sheets[0], [1]), { hand: { to: [0.62, 0.5], from: [0.8, 1.3] } }); await h.look(4); w.DaVinciCore.LIMITS.sampleMs = 20000; await h.app.pass(14 * 60000); assert.equal(h.D.state().on, false); assert.equal(h.cam.live.length, 0); await h.D.close('left');
});

/* =====================================================================
   HANDS OFF: a real desk, one press of Start, and nothing else (v1.120.0)
   What stopped the first version was an open book, held under a pocket
   camera, upside down, with an edge out of the picture. All of these are
   made up: no pupil's work is in here.
   ===================================================================== */
const findIn = (f, o = {}) => Core.findSheet(f.data, f.W, f.H, { pages: [], ...o });
/* A camera left alone over whatever `scene(look)` shows, and what Da Vinci does about it. */
function watchOver(scene, looks, L) {
  const w = new Core.Watch(L), did = [], laid = {}; let last = null, misses = 0;
  for (let i = 0; i < looks; i++) {
    const f = scene(i); let e = findIn(f, { pages: w.pages, last, before: w.last, misses }); misses = e && e.sure >= Core.LIMITS.keepSure ? 0 : misses + 1;
    e = e && Core.soundQuad(e.quad, f.W, f.H) ? Core.fitTo(f.data, f.W, f.H, e, w.pages, laid) : null;            // as davinci.js `sheetIn`
    const r = w.look(e || { why: 'edges' });
    if (r.act === 'new') { w.hold(w.pages.length + 1, r.light); r.num = w.pages.length; } else if (r.act === 'update') w.hold(r.num, r.light);
    if (r.num && e.sure >= Core.LIMITS.keepSure) last = { quad: e.quad, num: r.num, turn: r.turn };
    did.push({ act: r.act, num: r.num, e, f, r });
  }
  return { did, w, acts: did.map(d => d.act), pages: w.pages.length };
}
test('an open book, upside down, running out of the picture, a pencil on it: one flat page, the right shape, by itself', () => {
  const book = F.openBook(2), seen = watchOver(i => F.photograph(book, { spin: 181, tip: 12, fill: 0.99, slide: [-14, 0], desk: [126, 112, 98], shade: 0.3, seed: i + 1 }), 4);
  assert.ok(seen.acts.slice(0, 3).includes('new'), 'it is on the screen within three looks: ' + seen.acts); assert.equal(seen.pages, 1, 'both sides are one page');
  const at = seen.did.find(d => d.act === 'new'), size = Core.pageSize(at.e.quad, at.f.W, at.f.H, 2000); assert.ok(size.w > size.h, 'wider than tall'); near(size.w / size.h, Math.SQRT2, 0.12, 'and an open book’s shape');
at.f.quad.forEach((c, i) => { const d = Math.min(...at.e.quad.map(p => Math.hypot((p[0] - c[0]) * 1280, (p[1] - c[1]) * 720))); assert.ok(d < 4, 'corner ' + i + ' is ' + d.toFixed(1) + ' dots off'); });
});
test('a pale desk, a white desk, a page with its foot out of the picture, or too close: opened by itself, flat, and left alone', () => {
  const s = answered(F.worksheet(3), [1, 2]);
  for (const [name, pose, most] of [['pale wood in lamplight', { desk: [214, 196, 170], shade: 0.35 }, 4], ['a white desk', { desk: [236, 234, 230] }, 4], ['its foot cut off', { slide: [0, 150] }, 16], ['too close', { fill: 1.7 }, 1e9]]) {
    const seen = watchOver(i => F.photograph(s, { ...pose, seed: i + 1 }), 7);
    assert.ok(seen.acts.slice(0, 3).includes('new'), name + ' opens: ' + seen.acts); assert.equal(seen.acts.filter(a => a === 'update').length, 0, name + ': nothing new, nothing sent: ' + seen.acts); assert.equal(seen.pages, 1, name);
    const at = seen.did.find(d => d.act === 'new'); at.f.quad.slice(0, 2).forEach(c => { const d = Math.min(...at.e.quad.map(p => Math.hypot((p[0] - c[0]) * 1280, (p[1] - c[1]) * 720))); assert.ok(d < most, name + ': a corner is ' + d.toFixed(0) + ' off'); });
  }
});
test('a stand that sways, a camera that keeps changing its brightness: it opens, and only real writing is news', () => {
  const s = answered(F.worksheet(3), [1]), more = answered(F.worksheet(3), [1, 2]), r = F.rng(5), any = k => (r() - 0.5) * k;
  const seen = watchOver(i => F.photograph(i < 7 ? s : more, { slide: [any(70), any(50)], spin: any(3), light: 1 + any(0.25), seed: i + 1 }), 11);
  assert.ok(seen.acts.slice(0, 3).includes('new'), String(seen.acts)); assert.equal(seen.acts.slice(0, 7).filter(a => a === 'update').length, 0, 'nothing was written: ' + seen.acts); assert.ok(seen.acts.slice(7).includes('update'), 'the 7 is seen: ' + seen.acts); assert.equal(seen.pages, 1);
});
test('a hand that never leaves the page does not stop it, and never makes a second page of the same one', () => {
  const still = watchOver(i => F.photograph(answered(F.worksheet(3), [1]), i < 3 ? { seed: 1 } : { hand: { to: [0.62, 0.5], from: [0.8, 1.3] }, seed: i + 1 }), 16);
  assert.equal(still.acts.filter(a => a === 'update').length, 0, 'a hand that rests on it is not writing: ' + still.acts);
  const s = answered(F.worksheet(3), [1, 2]), r = F.rng(9);
  const seen = watchOver(i => F.photograph(s, { hand: { to: [0.62 + r() * 0.08, 0.55 + r() * 0.08], from: [0.8, 1.3] }, seed: i + 1 }), 12);
  assert.ok(seen.acts.slice(0, 6).includes('new'), String(seen.acts)); assert.equal(seen.pages, 1);
});
test('a room, a wall, a bare desk or a keyboard is never taken for a page, however long it looks', () => {
  const W = 1280, H = 720, scene = paint => { const r = F.rng(4), data = new Uint8ClampedArray(W * H * 4); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const c = paint(x, y), n = (r() - 0.5) * 6; data[i] = c[0] + n; data[i + 1] = c[1] + n; data[i + 2] = c[2] + n; data[i + 3] = 255; } return { data, W, H }; };
  const face = (x, y) => Math.hypot((x - 640) / 170, (y - 380) / 230) < 1 ? (Math.hypot((x - 640) / 175, (y - 250) / 120) < 1 ? [40, 30, 26] : [206, 160, 134]) : null;
  const rooms = { 'a white desk': () => [226, 225, 222], 'a wooden desk': (x, y) => [150 + 12 * Math.sin(y / 9 + Math.sin(x / 200)), 108 + 9 * Math.sin(y / 9 + Math.sin(x / 200)), 72], 'a face and a white wall': (x, y) => face(x, y) || [220 - x / 30, 218 - x / 30, 214 - x / 30], 'a face in a bright doorway': (x, y) => face(x, y) || (x > 380 && x < 900 && y > 40 ? [240, 240, 236] : [70, 66, 62]),
    'a keyboard': (x, y) => (x > 140 && x < 1140 && y > 200 && y < 560 ? ((x - 140) % 72 < 62 && (y - 200) % 72 < 62 ? [38, 38, 42] : [16, 16, 18]) : [232, 231, 228]) };
  for (const [name, paint] of Object.entries(rooms)) { const f = scene(paint); for (const misses of [0, 9]) { const e = findIn(f, { misses }); assert.ok(!e || e.sure < Core.LIMITS.keepSure || e.light.inked < 0.004, name + ' was taken for a page (' + (e && e.how) + ')'); } }
});
test('one press of Start and nothing more: the page is on the screen, straight, marked, marked again as more is written, and the next page is added below', async () => {
  const h = await desk(), [A, B] = h.sheets, wood = { desk: [214, 196, 170], shade: 0.3, spin: 180, tip: 14 };
  await h.begin(answered(A, [1]), wood); await h.look(4);
  assert.equal(h.w.pages.length, 1); assert.equal(h.w.view, 'ws'); same(h.marks().filter(i => i.marked).map(i => i.number), ['1']);
  const first = h.w.pages[0].page.canvas; assert.ok(Math.max(...crossErrors(A, first._px, first.width, first.height)) < 3, 'its perspective is put right');
  assert.match(h.D.state().note || h.w.document.getElementById('dvDock').textContent, /Page 1 is marked: 1 right/);
  h.put(answered(A, [1, 2]), wood); await h.look(5);
  assert.equal(h.w.pages.length, 1, 'a newer picture of the same page takes the older one’s place'); same(h.marks().filter(i => i.marked).map(i => i.number + i.verdict), ['1correct', '2wrong']);
  h.put(answered(B, [1]), wood); await h.look(5);
  assert.equal(h.w.pages.length, 2, 'another page is added'); assert.ok(h.marks().some(i => i.marked && /Sheet 2/.test(i.question)), 'and marked'); assert.equal(h.marks().filter(i => i.marked && /Sheet 1/.test(i.question)).length, 2, 'and the first keeps its marks');
  await h.D.close('left'); assert.equal(h.D.left(), 0); assert.equal(h.app.errors.length, 0, h.app.errors.join('\n'));
});
test('a page seen first with a hand over it is filled in when the hand goes, and what a hand lies on is never lost', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }), s = answered(h.sheets[0], [1, 4]), a = h.sheets[0].answers, over = { hand: { to: [0.6, 0.72], from: [0.75, 1.3] } };
  await h.begin(s, over); await h.look(8); assert.equal(h.w.pages.length, 1, 'it did not wait for the hand'); const skin = () => { const c = h.w.pages[0].page.canvas, i = (Math.round(c.height * 0.8) * c.width + Math.round(c.width * 0.63)) * 4; return c._px[i] - c._px[i + 2] > 40; };
  h.put(s, {}); await h.look(6); assert.equal(h.w.pages.length, 1); assert.equal(skin(), false, 'the hand is off the page'); if (a.some(x => x.num === 4)) assert.ok(h.marks().some(i => i.number === '4' && i.marked), 'and what was under it is marked');
  h.put(s, over); await h.look(6); assert.equal(skin(), false, 'and a hand laid on it later does not cover it on the screen'); await h.D.close('left');
});
test('leave the tab and the camera goes off; come back and it goes on again by itself, unless it was stopped', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); await h.begin(answered(h.sheets[0], [1]), {}); await h.look(3);
  h.D.hiddenNow(); assert.equal(h.cam.live.length, 0, 'off at once'); assert.equal(h.D.state().phase, 'paused'); h.D.shownNow(); await h.app.settle(); assert.equal(h.D.state().phase, 'on'); assert.equal(h.cam.live.length, 1); assert.equal(h.w.pages.length, 1, 'the same scan');
  h.D.stop(); h.D.shownNow(); await h.app.settle(); assert.equal(h.cam.live.length, 0, 'stopped by hand, it stays off');
  await h.D.start(); await h.app.settle(); h.D.hiddenNow(); await h.app.pass(Core.LIMITS.idleMs + 1000); h.D.shownNow(); await h.app.settle(); assert.equal(h.cam.live.length, 0, 'and after ten minutes away it waits to be asked'); await h.D.close('left');
});
test('the screen does not stand still while a page is being marked', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }), s = h.sheets[0]; await h.begin(answered(s, [1]), {}); await h.look(4); let go; h.reader.slow = row => (/in order/.test(row.prompt) && !go ? new Promise(r => { go = r; }) : null);
  h.put(answered(s, [1, 2]), {}); await h.look(4); assert.ok(go, 'the 7 is being marked'); assert.equal(h.D.state().reading, 1); const n = h.D.state().looked, dark = () => { const c = h.w.pages[0].page.canvas, a = s.answers[2], x0 = Math.round((a.x - 1) / 210 * c.width), y0 = Math.round((a.y - 1) / 297 * c.height); let k = 0; for (let y = y0; y < y0 + c.height * 0.025; y++) for (let x = x0; x < x0 + c.width * 0.06; x++) if (c._px[(y * c.width + x) * 4] < 130) k++; return k; }, bare = dark();
  h.put(answered(s, [1, 2, 3]), {}); await h.look(3); assert.ok(h.D.state().looked > n + 3 || h.D.state().looked === undefined, 'it goes on looking'); assert.ok(dark() > bare + 20, 'and the 30 is on the screen before the 7 is marked'); go(); await h.look(5);
  same(h.marks().filter(i => i.marked).map(i => i.number), ['1', '2', '3']); await h.D.close('left'); assert.equal(h.D.left(), 0);
});
test('marking by itself is on from the start, every time, and says so where it can be seen', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); for (let i = 0; i < 2; i++) { await h.begin(answered(h.sheets[0], [1]), {}); await h.look(1); assert.equal(h.D.state().auto, true); const l = [...h.w.document.getElementById('dvDock').querySelectorAll('label')].find(x => /Mark as I work/.test(x.textContent)); assert.ok(l, 'on the panel'); h.D.setAuto(false); await h.D.close('left'); }
});
test('the camera’s window: wherever it is dragged, and however it is pulled, it stays on the screen and within reach', () => {
  const r = F.rng(3); for (let i = 0; i < 400; i++) { const vw = 320 + r() * 1600, vh = 480 + r() * 900, h = 60 + r() * 1200, f = Core.windowFit({ x: (r() - 0.5) * 5000, y: (r() - 0.5) * 5000, w: r() * 3000, h }, vw, vh), tall = Math.min(h, vh - 16);
    assert.ok(f.x >= 8 && f.x + f.w <= vw - 7 && f.y >= 8 && f.y + tall <= vh - 7, JSON.stringify([vw, vh, h, f])); assert.ok(f.off >= 7 && f.most >= tall - 1, 'room to grow into'); assert.equal(f.low, f.y + tall / 2 > vh / 2 || Math.abs(f.y + tall / 2 - vh / 2) < 1 ? f.low : false); }
  assert.equal(Core.windowPull('se', 50, 0, 300), 350); assert.equal(Core.windowPull('nw', -50, 0, 300), 350); assert.equal(Core.windowPull('ne', -40, 0, 300), 260); assert.ok(Core.windowPull('se', 0, 50, 300) > 350); assert.ok(Core.windowPull('ne', 0, -50, 300) > 350);
  assert.equal(Core.windowFit({ x: NaN, y: undefined, w: 'x', h: 0 }, 1000, 800).w, Core.WINDOW_LEAST);
});

/* =====================================================================
   A WRONG OUTLINE NEVER BECOMES A PAGE (v1.124.0)
   His own camera, on one page: “Page 8”, “Marking page 9…”. Every wrong
   outline had been let in as a page, marked, and looked for again.
   `sure` and `straight` are what the finder says of its own find; here the
   test says them for it, so that these checks do not hang on how it looks.
   ===================================================================== */
/* A watch that is handed outlines: [quad, sure, straight] or null for each look, over whatever `scene` shows. */
function handed(scene, outlines, w = new Core.Watch()) {
  const acts = [], memo = {};
  outlines.forEach((o, i) => {
    const f = scene(i); let e = null;
    if (o) { const [quad, sure, straight] = typeof o === 'function' ? o(f) : o; if (Core.soundQuad(quad, f.W, f.H)) e = Core.fitTo(f.data, f.W, f.H, { quad, how: 'loose', light: lightFrom(f, quad), sure, straight }, w.pages, memo); }
    const r = w.look(e || { why: 'edges' }); acts.push(r.act === 'hold' ? r.why : r.act);
    if (r.act === 'new') w.hold(w.pages.length + 1, e.raw ? e.raw.light : r.light); else if (r.act === 'update' || r.act === 'better') w.hold(r.num, r.light);
  });
  return { acts, w, pages: w.pages.length };
}
const part = (f, x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => Core.pageToFrame(f.quad, 0, ...p));
test('corners no sheet of paper could have are not corners: crossed, folded in, needle-sharp, or his own green one', () => {
  for (const [why, q] of Object.entries({ 'his picture': [[0.585, 0.025], [0.99, 0.065], [0.855, 0.63], [0.68, 0.36]], crossed: [[0.1, 0.1], [0.9, 0.9], [0.9, 0.1], [0.1, 0.9]], 'folded in': [[0.1, 0.1], [0.9, 0.1], [0.4, 0.35], [0.1, 0.9]], 'a needle': [[0.1, 0.1], [0.9, 0.12], [0.92, 0.18], [0.1, 0.9]], 'a sliver': [[0.4, 0.1], [0.43, 0.1], [0.44, 0.9], [0.4, 0.9]] })) assert.equal(Core.soundQuad(q, 1280, 720), false, why);
  for (const o of [{}, { tip: 45, lens: 0.55 }, { tip: 30, spin: 45 }, { lean: 35, spin: 200 }, { spin: 90, tip: 40 }]) { const f = F.photograph(F.worksheet(3), o); for (let t = 0; t < 4; t++) assert.equal(Core.soundQuad(Core.turnQuad(f.quad, t), 1280, 720), true, JSON.stringify(o)); }
});
test('wrong outlines mixed in with right ones, sure of themselves or not: one sheet stays one page', () => {
  const s = answered(F.worksheet(3), [1, 2]), scene = i => F.photograph(s, { tip: 25, spin: 183, fill: 0.8, seed: i + 1, desk: [120, 88, 62] }), r = F.rng(11), any = () => r() * 0.5;
  const good = f => [f.quad, 0.95, 0.9], doubtful = () => [[[any(), any()], [0.5 + any(), any()], [0.5 + any(), 0.5 + any()], [any(), 0.5 + any()]], 0.4, 0.3], slanted = f => [[[0.42, 0.12], [0.8, 0.3], [0.74, 0.86], [0.3, 0.7]], 0.9, 0.2];
  const half = f => [part(f, 0, 0, 0.55, 1), 0.9, 0.9], corner = f => [part(f, 0.25, 0.2, 1, 1), 0.9, 0.9], wide = f => [part(f, -0.09, -0.06, 1.1, 1.06), 0.8, 0.8];
  const none = handed(scene, [doubtful, doubtful, doubtful, slanted, slanted, slanted, slanted, doubtful, doubtful, null, doubtful]); assert.equal(none.pages, 0, 'nothing but wrong ones, and nothing comes of it: ' + none.acts);
  const mix = handed(scene, [doubtful, slanted, good, good, slanted, slanted, slanted, half, half, half, corner, corner, corner, doubtful, wide, wide, wide, null, good, good, half, half, good]);
  assert.equal(mix.pages, 1, String(mix.acts)); assert.equal(mix.acts.filter(a => a === 'new').length, 1); assert.equal(mix.acts.filter(a => a === 'update').length, 0, 'and a worse cut never takes the place of a good one: ' + mix.acts);
  // The page there is still the page: the good outline of it, seen straight after, has nothing new on it.
  assert.equal(mix.acts.at(-1), 'same');
});
test('the camera is moved right across the desk, half the page in the picture on the way: no page is added', () => {
  const s = answered(F.worksheet(9), [1]), slides = [0, 0, 0, 160, 330, 470, 330, 150, 0, -160, -330, -470, -300, 0, 0], poses = slides.map((x, i) => ({ slide: [x, (i % 3) * 20], tip: 10 + i * 2, spin: i, fill: 0.8, seed: i + 1 }));
  const seen = f => { const inside = x => Math.min(1, Math.max(0, x)); return [f.quad.map(p => [inside(p[0]), inside(p[1])]), 0.8, 0.8]; };
  const got = handed(i => F.photograph(s, poses[i]), slides.map(() => seen)); assert.equal(got.pages, 1, String(got.acts)); assert.equal(got.acts.filter(a => a === 'new').length, 1);
});
test('two sheets that really are two, laid out alike, are two pages; half a page seen first becomes the whole of it', () => {
  for (const [a, b] of [[4, 9], [8, 9], [1, 5]]) { const A = answered(F.worksheet(a), [1]), B = answered(F.worksheet(b), [1]), good = f => [f.quad, 0.9, 0.9]; const got = handed(i => F.photograph(i < 4 ? A : B, { tip: 15, seed: i + 1 }), Array(12).fill(good)); assert.equal(got.pages, 2, a + ' then ' + b + ': ' + got.acts); }
  const s = answered(F.worksheet(3), [1]), top = f => [part(f, 0, 0, 1, 0.6), 0.9, 0.9], all = f => [f.quad, 0.9, 0.9], got = handed(i => F.photograph(s, { tip: 10, seed: i + 1 }), [top, top, top, all, all, all, all, all]);
  assert.equal(got.pages, 1, String(got.acts)); assert.equal(got.acts.filter(a => a === 'better').length, 1, String(got.acts)); assert.equal(got.acts.at(-1), 'same');
});
test('the AI says it is not a page, or not flat: no page, nothing marked, nothing filed; the outline is left alone, and after three it waits longer and says what to do', async () => {
  for (const no of [{ page: false }, { flat: false }]) {
    const h = await desk({ sheets: [F.worksheet(3)] }); h.reader.verdict = () => no; assert.equal(h.w.DaVinciCore.LIMITS.refusedMs, 30000); h.w.DaVinciCore.LIMITS.refusedMs = 60000; await h.begin(answered(h.sheets[0], [2]), { tip: 10 }); await h.look(3);
    assert.equal(h.reader.count('way'), 1); assert.equal(h.w.pages.length, 0); assert.equal(h.w.scanOn(), false, 'no worksheet was opened for it'); assert.equal(h.D.left(), 0, 'its picture is gone'); assert.match(h.D.state().status, /left it out|whole, flat page/);
    await h.look(5); assert.equal(h.reader.count('way'), 1, 'and it is not asked about again straight away'); if (no.page === false) { await h.D.close('left'); continue; }
    Object.assign(h.w.DaVinciCore.LIMITS, { refusedMs: 6000, refusedLongMs: 40000 }); h.D.watch.refused[0].until = 0; await h.look(4); assert.equal(h.reader.count('way'), 3, 'a while later, and once more'); assert.match(h.D.state().status, /set the edges yourself/); assert.equal(h.D.state().stuck, true); assert.equal(h.w.document.getElementById('dvEdges').hidden, false);
    await h.look(4); assert.equal(h.reader.count('way'), 3); assert.equal(h.reader.count('mark'), 0); await h.D.finish(); await h.D.close('left'); await h.app.pass(3000); assert.equal(h.book().length, 0);
  }
  // Turned down the first time, right the second: it is page 1. And edges set by hand are the student's word.
  const h = await desk({ sheets: [F.worksheet(3)] }); let n = 0; h.reader.verdict = () => (n++ ? { page: true, flat: true } : { flat: false }); await h.begin(answered(h.sheets[0], [1]), {}); await h.look(3); h.put(answered(h.sheets[0], [1]), { slide: [120, 0] }); await h.look(6); assert.equal(h.w.pages.length, 1); assert.equal(h.w.pages[0].num, 1); same(h.marks().filter(i => i.marked).map(i => i.number), ['1']); await h.D.close('left');
  const m = await desk({ sheets: [F.worksheet(3)] }); m.reader.verdict = () => ({ flat: false }); await m.begin(answered(m.sheets[0], [1]), {}); m.D.setEdges(m.frame.quad.map(p => p.slice())); await m.look(4); assert.equal(m.w.pages.length, 1, 'their own edges are used whatever the answer is'); await m.D.close('left');
});
test('the new page is not on the screen until it has been looked at; no answer and a sure outline, it goes in as it was seen', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); let go; h.reader.slow = row => (/Which way/.test(row.prompt) ? new Promise(r => { go = r; }) : null); await h.begin(answered(h.sheets[0], [1]), { spin: 180 }); await h.look(3); assert.ok(go); assert.equal(h.w.pages.length, 0); assert.match(h.D.state().status, /Checking the page/); h.reader.slow = null; go(); await h.look(3); assert.equal(h.w.pages.length, 1); await h.D.close('left');
  const d = await desk({ sheets: [F.worksheet(3)] }); d.reader.down = new Error('no'); await d.begin(answered(d.sheets[0], [1]), {}); await d.look(4); assert.equal(d.w.pages.length, 1); assert.equal(d.D.unsure(1), true); await d.D.close('left');
  const u = await desk({ sheets: [F.worksheet(3)] }), real = Core.findSheet; u.w.DaVinciCore.findSheet = real; const was = u.w.DaVinciCore.findSheet; u.w.DaVinciCore.findSheet = (...a) => { const e = was(...a); if (e) e.sure = 0.65; return e; }; u.reader.down = new Error('no'); await u.begin(answered(u.sheets[0], [1]), {}); await u.look(4); assert.equal(u.w.pages.length, 0, 'not sure, and nobody to ask: it waits'); u.reader.down = null; await u.look(9); assert.equal(u.w.pages.length, 1); await u.D.close('left');
});
test('a page can be thrown away: its marks go, nothing of it is filed, it does not come back by itself, and the pages after it keep their numbers', async () => {
  const h = await desk({ sheets: [F.worksheet(3), F.worksheet(4)] }), w = h.w; await h.begin(answered(h.sheets[0], [2, 3]), {}); await h.look(4); assert.ok(h.marks().some(i => i.verdict === 'wrong'));
  assert.equal(h.D.remove(1), true); assert.equal(w.pages.length, 0); assert.equal(h.marks().length, 0); assert.equal(h.D.left('page'), 0); await h.look(8); assert.equal(w.pages.length, 0, 'the same sheet under the camera is left alone');
  h.put(answered(h.sheets[1], [2]), {}); await h.look(6); assert.equal(w.pages.length, 1); assert.equal(w.pages[0].num, 1, 'the number is free again'); same([...new Set(h.marks().filter(i => i.marked).map(i => i.question.slice(0, 7)))], ['Sheet 2']);
  // Two pages, and the first goes: the second is page 2 still, with its marks; and Finish files only its mistakes.
  const two = await desk({ sheets: [F.worksheet(3), F.worksheet(4)] }); await two.begin(answered(two.sheets[0], [2, 3]), {}); await two.look(4); two.put(answered(two.sheets[1], [2]), { spin: 90 }); await two.look(8); assert.equal(two.w.pages.length, 2);
  assert.equal(two.D.remove(1), true); same(two.w.pages.map(p => p.num), [2]); same(two.marks().filter(i => i.marked).map(i => [i.page, i.question.slice(0, 7)]), [[2, 'Sheet 2']]); assert.equal(two.D.state().pages, 1);
  two.put(answered(two.sheets[1], [1, 2]), { spin: 90 }); await two.look(8); same(two.marks().filter(i => i.marked).map(i => i.number), ['1', '2']); same(two.w.pages.map(p => p.num), [2]);
  assert.equal(await two.D.finish(), true); assert.equal(two.D.remove(2), false, 'finished: its mistakes are in the book'); await two.app.pass(3000); assert.ok(two.book().length); assert.ok(two.book().every(m => /Sheet 2/.test(m.question)), two.book().map(m => m.question).join()); await two.D.close('left'); assert.equal(two.D.left(), 0); assert.equal(two.app.errors.length, 0, two.app.errors.join('\n'));
  h.D.close('left');
});
test('thrown away while it is being marked: the answer that comes back is nobody’s; closed without finishing, nothing of it is filed', async () => {
  const h = await desk({ sheets: [F.worksheet(3), F.worksheet(4)] }); let go; h.reader.slow = row => (/in order/.test(row.prompt) ? new Promise(r => { go = r; }) : null); await h.begin(answered(h.sheets[0], [2, 3]), {}); await h.look(4); assert.ok(go); assert.equal(h.D.state().reading, 1);
  assert.equal(h.D.remove(1), true); h.reader.slow = null; go(); await h.look(2); assert.equal(h.marks().length, 0); assert.equal(h.D.state().waiting, 0); assert.equal(h.D.state().reading, 0);
  h.put(answered(h.sheets[1], [1]), {}); await h.look(6); assert.equal(h.w.pages.length, 1); await h.D.close('left'); await h.app.pass(3000); assert.equal(h.book().length, 0); assert.equal(h.pixels(), 0);
});
test('a blurred picture does not take the place of a sharp page, and is used after all when nothing better comes', async () => {
  const s = F.worksheet(3), f = F.photograph(s, { W: 1600, H: 900 }), size = Core.pageSize(f.quad, f.W, f.H, 1400), sharp = Core.warp(f.data, f.W, f.H, f.quad, size.w, size.h, 0), blur = fuzzy({ data: sharp, W: size.w, H: size.h }, 5).data, small = F.photograph(s, { W: 960, H: 540 }), ss = Core.pageSize(small.quad, 960, 540, 1400);
  const a = Core.crispness(sharp, size.w, size.h), b = Core.crispness(blur, size.w, size.h), c = Core.crispness(Core.warp(small.data, 960, 540, small.quad, ss.w, ss.h, 0), ss.w, ss.h); assert.ok(b < a * 0.5, `blurred ${b.toFixed(2)}, sharp ${a.toFixed(2)}`); assert.ok(c > a * 0.5, 'a smaller picture is not a blur: ' + c.toFixed(2));
  const h = await desk({ sheets: [s] }); await h.begin(answered(s, [1]), {}); await h.look(4); const was = h.w.pages[0].page.crisp, seen = h.reader.count('mark'); const over = p => { const f = F.photograph(answered(s, [1, 2]), { W: 1280, H: 720, seed: 5 }); h.show = () => (h.app.document.camera = h.frame = p ? fuzzy(f, 4) : f); h.show(); };
  over(true); await h.look(4); assert.equal(h.reader.count('mark'), seen, 'not that one'); assert.ok(h.w.pages[0].page.crisp === was); over(false); await h.look(5); assert.equal(h.reader.count('mark'), seen + 1); same(h.marks().filter(i => i.marked).map(i => i.number), ['1', '2']); await h.D.close('left');
});
test('nothing found for six seconds: the button to set the edges is in the panel; set by hand they hold for another page, and let go when the camera is moved', async () => {
  const h = await desk({ sheets: [F.worksheet(3), F.worksheet(4)] }), quick = () => h.w.document.getElementById('dvEdges'); const bare = { W: 1280, H: 720, data: new Uint8ClampedArray(1280 * 720 * 4).fill(120) }, show = h.show; h.show = () => (h.app.document.camera = h.frame = bare); await h.begin(h.sheets[0], {}); assert.equal(quick().hidden, true); await h.look(3); h.show = show; assert.equal(quick().hidden, false); assert.equal(quick().textContent, 'Set the page edges myself'); assert.match(h.D.state().status, /set the edges yourself/);
  const desks = { desk: [120, 88, 62], fill: 0.7 }; h.put(answered(h.sheets[0], [1]), desks); quick().click(); assert.equal(quick().textContent, 'Use these edges'); const dots = h.w.document.getElementById('dvDock').querySelectorAll('.dvHandle'); assert.equal(dots.length, 4);
 const from = dots[0].style.left; h.D.setAuto(true); h.w.document.getElementById('dvDock').querySelector('.dvSee').getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 225, right: 400, bottom: 225 }); dots[0].fire('pointerdown', { preventDefault() {}, pointerId: 1 }); dots[0].fire('pointermove', { clientX: 100, clientY: 45, pointerId: 1 }); assert.equal(dots[0].style.left, '25%', 'dragged from ' + from); dots[0].fire('pointercancel', {}); dots[0].fire('pointermove', { clientX: 200, clientY: 45, pointerId: 1 }); assert.equal(dots[0].style.left, '25%'); quick().click(); h.D.setEdges(h.frame.quad.map(p => p.slice())); await h.look(4); assert.equal(h.D.state().manual, true); assert.equal(h.w.pages.length, 1);
  h.put(answered(h.sheets[1], [1]), desks); await h.look(6); assert.equal(h.D.state().manual, true, 'another page in the same place'); assert.equal(h.w.pages.length, 2);
  h.put(answered(h.sheets[1], [1]), { ...desks, slide: [170, 20] }); await h.look(6); assert.equal(h.D.state().manual, false, 'the camera has gone somewhere else'); assert.equal(h.w.pages.length, 2); await h.D.close('left');
});

/* ================= WHAT A SECOND PAIR OF EYES FOUND (v1.124.0) ================= */
test('a page removed while it is being read stops nothing: the other pages go on being marked, and the screen still knows its places', async () => {
  const h = await desk(), [A, B] = h.sheets; await h.begin(answered(A, [1]), {}); await h.look(4); h.put(answered(B, [1]), {}); await h.look(5); assert.equal(h.w.pages.length, 2);
  let go = () => {}; h.reader.slow = row => (/in order/.test(row.prompt) ? new Promise(r => { go = r; }) : null); h.D.turn(1, 1); h.D.turn(1, 3); h.D.markNow(); await h.app.pass(200); await h.app.settle(6);
  if (h.D.state().reading === 1) { assert.equal(h.D.remove(1), true); } else { h.reader.slow = null; go(); await h.look(2); assert.equal(h.D.remove(1), true); }
  h.reader.slow = null; go(); await h.look(2); assert.equal(h.D.state().waiting, 0, 'nothing waits on a page that has gone');
  assert.equal(h.w.pageNumbered(2).num, 2); assert.equal(h.w.pageNumbered(1), undefined); assert.equal(h.w.lessonView().page, 2, 'where the reader is can still be told');
  h.put(answered(B, [1, 2]), {}); await h.look(6); assert.ok(h.marks().some(i => i.marked && i.number === '2' && i.page === 2), 'new writing on page 2 is marked'); await h.D.close('left'); assert.equal(h.app.errors.length, 0, h.app.errors.join('\n'));
});
test('a removed page comes back when its edges are set by hand, and the panel says how; edges set by hand mend the page there is instead of adding one', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); await h.begin(answered(h.sheets[0], [1]), { tip: 10 }); await h.look(4); assert.equal(h.D.remove(1), true); await h.look(3); assert.equal(h.w.pages.length, 0); assert.match(h.D.state().status, /Mark now/);
  h.D.setEdges(h.frame.quad.map(p => p.slice())); await h.look(5); assert.equal(h.w.pages.length, 1, 'their own word'); await h.D.close('left');
  const s = answered(F.worksheet(3), [1]), w = new Core.Watch(), hand = (f, q) => Core.fitTo(f.data, f.W, f.H, Core.findSheet(f.data, f.W, f.H, { manual: q, pages: w.pages }), w.pages, {}), acts = [];
  for (const share of [0.6, 0.75]) {
    w.clear(); const frames = [1, 2, 3, 4, 5].map(seed => F.photograph(s, { tip: 10, seed })), part = f => { const at = (x, y) => Core.pageToFrame(f.quad, 0, x, y); return [at(0, 0), at(1, 0), at(1, share), at(0, share)]; };
    const cut = hand(frames[0], part(frames[0])); w.hold(1, cut.light); w.handSet = true; const did = frames.slice(1).map(f => w.look(hand(f, f.quad))); acts.push(did.map(d => d.act).join());
    assert.ok(did.some(d => d.act === 'better'), share + ': ' + acts.at(-1)); assert.ok(did.every(d => d.act !== 'new'), acts.at(-1));
  }
});
test('a scan that ended with no page leaves nothing behind for the next one, and a camera on something that is no page does not go on asking', async () => {
  const h = await desk({ sheets: [F.worksheet(3)] }); h.reader.verdict = () => ({ flat: false }); await h.begin(answered(h.sheets[0], [1]), {}); await h.look(3); assert.ok(h.D.watch.refused.length); h.D.stop(); assert.equal(h.D.watch.refused.length, 0); assert.equal(h.D.state().phase, 'off');
  h.reader.verdict = null; await h.begin(answered(h.sheets[0], [1]), {}); await h.look(4); assert.equal(h.w.pages.length, 1, 'the same sheet is looked at afresh'); await h.D.close('left');
  const m = await desk({ sheets: [F.worksheet(3)] }); m.reader.verdict = () => ({ flat: false }); await m.begin(answered(m.sheets[0], [1]), {}); const at = m.D.state().looked; for (let i = 0; i < 14; i++) { m.show(m.sheet, { slide: [i % 2 ? 130 : -130, 0] }); await m.look(2); }
  const asked = m.reader.count('way'); assert.ok(asked >= 2 && asked <= 8, asked + ' questions in ' + (m.D.state().looked - at) + ' looks'); assert.equal(m.D.state().sentAuto, asked, 'and each is counted'); await m.D.close('left');
});
test('the finder never throws, whatever it is given, and a corner that is out of the picture does not creep', () => {
  for (const [W, H] of [[1, 1], [64, 64], [65, 2000], [720, 1280], [300, 200]]) for (const fill of [0, 128, 255, -1]) { const d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < d.length; i++) d[i] = fill < 0 ? (i * 7919) % 256 : fill; const e = Core.findSheet(d, W, H, { pages: [], misses: 9 }); assert.ok(!e || e.sure < 0.5 || Math.min(W, H) < 300 && fill < 0, W + 'x' + H + ' ' + fill); }
  const s = F.worksheet(3); let before = null; for (let i = 0; i < 9; i++) { const f = F.photograph(s, { slide: [0, 150], seed: i + 1 }), e = Core.findSheet(f.data, f.W, f.H, { pages: [], before }); assert.ok(e.sure >= 0.5); assert.ok(Math.max(...e.quad.map(p => p[1])) < 1.02, 'look ' + i); before = e; }
});

/* ================= PHOTOS AND FILES INSTEAD OF A CAMERA (v1.125.0) =================
   Papers' “Scan worksheet” (scan-sheet.js) hands pictures over one at a time and presses nothing after that. */
const snapOf = (sheet, pose = {}) => F.canvasOf(F.photograph(sheet, { W: 1280, H: 960, ...pose }));
/* A page with no desk round it, as a scanner or a PDF gives it. */
function flatOf(sheet, w = 1240) { const p = F.photograph(sheet, { W: 1000, H: 1300, fill: 0.9, noise: 0 }), h = Math.round(w * sheet.mmH / sheet.mmW); return F.canvasOf({ W: w, H: h, data: Core.warp(p.data, p.W, p.H, p.quad, w, h, 0) }); }
/* `pictures` made when they are asked for, and never two at once. */
async function fed(h, pictures, o = {}) {
  const f = { told: [], asked: [], out: null, given: [] }, source = { count: o.count || pictures.length, async get(i) { f.asked.push(i); f.given.forEach(c => assert.equal(c.width, 0, 'the picture before it has gone')); if (o.at) await o.at(i); const p = await (pictures[i] || pictures[0])(); if (p && p.canvas) f.given.push(p.canvas); return p; } };
  f.done = h.D.feed(source, { subject: 'science', guidance: 'method', ...o.choice }, (n, of) => f.told.push(n + '/' + of)).then(r => { f.out = r; });
  if (!o.loose) { for (let i = 0; i < 160 && !f.out; i++) { await h.app.pass(400); await h.app.settle(4); } assert.ok(f.out, 'it came to an end'); await h.app.settle(6); }
  return f;
}
const photoOf = (s, pose) => async () => ({ canvas: snapOf(s, pose) }), pdfOf = s => async () => ({ canvas: flatOf(s), file: true });
const RED = p => { let n = 0; for (let i = 0; i < p.data.length; i += 4) if (p.data[i] > p.data[i + 2] + 45) n++; return n / (p.data.length / 4); };       // the wood of the desk
const lookedAt = h => { const real = h.reader.answer.bind(h.reader), pics = []; h.reader.answer = (p, x, e) => { (x.images || []).forEach(i => pics.push(F.jpegs.get(i.data))); return real(p, x, e); }; return pics; };

test('two photos taken at an angle and a page of a PDF: three flat, upright pages, marked once and filed, with nothing to press and no camera', async () => {
  const [A, B, C] = [3, 4, 5].map(n => F.worksheet(n)), h = await desk({ sheets: [A, B, C] }), sent = lookedAt(h);
  const f = await fed(h, [photoOf(answered(A, [1, 2]), { tip: 28, lens: 0.7, spin: 6 }), photoOf(answered(B, [1, 3]), { tip: 15, spin: 180 }), pdfOf(answered(C, [2]))]);
  same(f.out, { ok: true, pages: 3, bad: [], left: [], over: 0, marked: true }); same(f.told, ['1/3', '2/3', '3/3']); same(f.asked, [0, 1, 2]);
  assert.equal(h.cam.asks.length, 0, 'the camera is never asked for'); assert.equal(h.w.pages.length, 3);
  [A, B, C].forEach((s, i) => { const c = h.D.ledger.open.filter(o => o.what === 'page')[i].canvas, wrong = crossErrors(s, c._px, c.width, c.height); assert.ok(c.height > c.width && Math.max(...wrong) < 2, 'page ' + (i + 1) + ' is flat and upright: ' + wrong.map(e => e.toFixed(1))); });
  assert.equal(h.reader.count('way'), 3); assert.equal(h.reader.count('mark'), 3, 'each page is marked once'); assert.ok(h.reader.asked.filter(a => a.kind === 'mark').every(a => a.turn === 0));
  same(h.marks().filter(i => i.marked).map(i => i.page + '.' + i.number), ['1.1', '1.2', '2.1', '2.3', '3.2']); assert.ok(h.w.marking.runAt); assert.ok(h.book().some(m => m.number === '2' && m.verdict === 'wrong'), 'the mistakes are in the book');
  assert.ok(sent.length >= 6 && sent.every(p => RED(p) < 0.03), 'the desk is never sent: ' + sent.map(p => RED(p).toFixed(3)));
  assert.equal(h.D.left('still'), 0); const s = h.D.state(); assert.equal(s.feeding, false); assert.equal(s.files, true); assert.equal(s.stuck, false); assert.equal(s.needMore, false); assert.equal(s.waiting, 0); assert.match(s.status, /^Finished/);
  await h.app.pass(60000); assert.equal(h.reader.count('mark'), 3, 'and nothing is sent by itself afterwards');
  await h.D.close('close'); await h.app.pass(12000); assert.equal(h.D.left(), 0); assert.equal(h.pixels(), 0); assert.equal(h.app.errors.length, 0, h.app.errors.join('\n'));
});
test('no edges to be found, or a page that fills the photo: all of the photo is the page, whichever way up it was taken', async () => {
  const A = F.worksheet(3), B = F.worksheet(4), h = await desk({ sheets: [A, B] }), side = () => { const c = flatOf(answered(B, [1])); return Scan.rotate(c, 1); };
  const f = await fed(h, [async () => ({ canvas: flatOf(answered(A, [1])) }), async () => ({ canvas: side() })]); same([f.out.ok, f.out.pages, f.out.marked], [true, 2, true]);
  h.D.ledger.open.filter(o => o.what === 'page').forEach((o, i) => { assert.ok(o.canvas.height > o.canvas.width, 'page ' + (i + 1) + ' stands up'); assert.ok(Math.max(...crossErrors([A, B][i], o.canvas._px, o.canvas.width, o.canvas.height)) < 2.5); });
  same(h.marks().filter(i => i.marked).map(i => i.page + '.' + i.number), ['1.1', '2.1']); await h.D.close('close'); assert.equal(h.D.left(), 0);
});
test('an outline the AI turns down: the whole photo is looked at instead; one with no school work in it is left out and said, and the rest go on', async () => {
  const A = F.worksheet(3), B = F.worksheet(4), h = await desk({ sheets: [A, B] }); let n = 0; h.reader.verdict = () => (n++ === 0 ? { flat: false } : {});
  let f = await fed(h, [photoOf(answered(A, [1]), { W: 960, H: 1280, fill: 0.92 })]); same([f.out.ok, f.out.pages, f.out.left.length], [true, 1, 0]); assert.equal(h.reader.count('way'), 2, 'asked again, about the whole photo');
  const shape = h.D.ledger.open.find(o => o.what === 'page').canvas; near(shape.width / shape.height, 960 / 1280, 0.005, 'it is the whole photo, in its own shape'); await h.D.close('close'); assert.equal(h.D.left(), 0);
  const g = await desk({ sheets: [A, B] }); let k = 0; g.reader.verdict = () => (k++ < 2 ? { page: false } : {}); f = await fed(g, [photoOf(A, {}), photoOf(answered(B, [2]), { tip: 12 })]);
  same([f.out.ok, f.out.pages, f.out.left], [true, 1, [0]]); assert.equal(g.reader.count('mark'), 1); assert.equal(g.w.pages[0].num, 1); await g.D.close('close');
  // Not flat, and nothing better to be had: it was their choice. A PDF's page is a page whatever is said of it.
  const m = await desk({ sheets: [A, B] }); m.reader.verdict = () => ({ flat: false }); f = await fed(m, [photoOf(answered(A, [1]), {})]); same([f.out.pages, f.out.left.length], [1, 0]); await m.D.close('close');
  const p = await desk({ sheets: [A, B] }); p.reader.verdict = () => ({ page: false }); f = await fed(p, [pdfOf(A)]); assert.equal(f.out.pages, 1); assert.equal(p.reader.count('way'), 1); await p.D.close('close');
  // Nothing at all: no worksheet is opened, and no panel is left behind.
  const z = await desk({ sheets: [A, B] }); z.reader.verdict = () => ({ page: false }); f = await fed(z, [photoOf(A, {})]); same([f.out.ok, f.out.pages, f.out.left], [false, 0, [0]]); assert.equal(z.D.state().phase, 'off'); assert.equal(z.w.scanOn(), false); assert.equal(z.w.document.getElementById('dvDock'), null); assert.equal(z.D.left(), 0); assert.equal(z.pixels(), 0);
});
test('one that cannot be opened, or is too small, is told apart from the rest, which go on; more than twelve, and it says how many are left', async () => {
  const A = F.worksheet(3), h = await desk({ sheets: [A] }), tiny = async () => { const c = F.makeCanvas(); c.width = 40; c.height = 40; return { canvas: c }; };
  let f = await fed(h, [async () => { throw new Error('a HEIC this browser does not know'); }, async () => null, tiny, photoOf(answered(A, [1]), {})]); same([f.out.ok, f.out.pages, f.out.bad], [true, 1, [0, 1, 2]]); await h.D.close('close'); assert.equal(h.pixels(), 0);
  h.w.DaVinciCore.LIMITS.maxPages = 2; const g = await fed(h, [pdfOf(A), pdfOf(A), pdfOf(A)], { count: 5 }); h.w.DaVinciCore.LIMITS.maxPages = 12; same([g.out.pages, g.out.over, g.asked], [2, 3, [0, 1]]); await h.D.close('close');
});
test('the AI does not answer: the pages still come in, the panel says the marking did not finish, and Finish does the rest', async () => {
  const A = F.worksheet(3), h = await desk({ sheets: [A] }); h.reader.down = Object.assign(new Error('offline'), { status: 503 }); const f = await fed(h, [photoOf(answered(A, [2]), { tip: 10 })]);
  same([f.out.ok, f.out.pages], [true, 1]); assert.equal(h.w.pages.length, 1); assert.equal(h.book().length, 0); assert.match(h.D.state().status, /press Finish again/i);
  h.reader.down = null; await h.app.pass(61000); const done = h.D.finish(); await h.app.pass(5000); assert.equal(await done, true); assert.ok(h.book().some(m => m.number === '2')); await h.D.close('close'); assert.equal(h.D.left(), 0);
});
test('a page whose way up nobody could say is read by itself first, turned when the marking says so, and not read twice', async () => {
  const A = F.worksheet(3), h = await desk({ sheets: [A] }); h.reader.verdict = () => ({ clockwise: null }); const f = await fed(h, [photoOf(answered(A, [1]), { spin: 180 })]); assert.equal(f.out.marked, true);
  const c = h.D.ledger.open.find(o => o.what === 'page').canvas; assert.ok(Math.max(...crossErrors(A, c._px, c.width, c.height)) < 2, 'upright now'); same(h.reader.asked.filter(a => a.kind === 'mark').map(a => a.turn), [2, 0]); await h.D.close('close');
});
test('closed half way, or another child half way: nothing is marked, filed or left, and what was still on its way is let go of', async () => {
  for (const how of ['close', 'child']) {
    const A = F.worksheet(3), B = F.worksheet(4), h = await desk({ sheets: [A, B], app: { students: [{ name: 'Mei Test', level: 'P5', subject: 'both' }, { name: 'Jun Test', level: 'P3', subject: 'both' }] } });
    let go = () => {}; const f = await fed(h, [photoOf(answered(A, [1, 2]), {}), photoOf(answered(B, [1]), {}), photoOf(A, {})], { loose: true, at: i => (i === 1 ? new Promise(r => { go = r; }) : null) });
    for (let i = 0; i < 40 && f.asked.length < 2; i++) { await h.app.pass(400); await h.app.settle(4); } assert.equal(h.w.pages.length, 1, 'the first is on the screen');
    assert.equal(h.D.state().feeding, true); assert.ok(h.w.document.getElementById('dvDock'), 'with the panel, and the way out'); assert.equal(h.w.document.getElementById('dvFinish').disabled, true); assert.equal(await h.D.finish(), false); assert.equal(h.D.remove(1), false); assert.equal(await h.D.start(), false, 'no camera in the middle of it');
    if (how === 'close') await h.D.close('close'); else h.w.pickStudent(1);
    go(); for (let i = 0; i < 20; i++) { await h.app.pass(400); await h.app.settle(4); }
    assert.ok(f.out, how); same([f.out.ok, f.out.marked], [false, false]); same(f.asked, [0, 1]); assert.equal(h.reader.count('mark'), 0); assert.equal(h.book().length, 0);
    if (h.D.active()) await h.D.close('who'); assert.equal(h.D.left(), 0); assert.equal(h.pixels(), 0, how + ': ' + F.canvases.filter(c => c.width && c.height).length); assert.equal(h.cam.asks.length, 0);
  }
});
test('fed over a scan that is open: that one is closed first, its mistakes filed; and nobody without an approval is fed', async () => {
  const A = F.worksheet(3), B = F.worksheet(4), h = await desk({ sheets: [A, B] }); await h.begin(answered(A, [2]), {}); await h.look(4); assert.equal(h.w.pages.length, 1); assert.equal((await h.D.feed({ count: 1, get: async () => null })).ok, false, 'not while the camera is on'); h.D.stop(); const id = h.D.scanId();
  const f = await fed(h, [photoOf(answered(B, [1]), {})]); assert.equal(f.out.ok, true); assert.notEqual(h.D.scanId(), id); assert.equal(h.w.pages.length, 1); assert.ok(h.book().some(m => m.docId === id && m.number === '2'), 'what the first one had'); await h.D.close('close'); assert.equal(h.D.left(), 0);
  h.w.PolymathAccess.state = { uid: 'family-one', phase: 'pending' }; const g = await h.D.feed({ count: 1, get: async () => { throw new Error('never asked for'); } }); same([g.ok, g.pages, g.bad], [false, 0, []]); assert.equal(h.D.state().phase, 'off');
});
test('the panel of a scan made from photos has no camera in it, and the camera can still go on with it', async () => {
  const A = F.worksheet(3), B = F.worksheet(4), h = await desk({ sheets: [A, B] }); await fed(h, [photoOf(answered(A, [1]), {})]); const dock = h.w.document.getElementById('dvDock');
  assert.ok(/dvFiles/.test(dock.className)); assert.ok(!/Camera/.test(dock.querySelector('.dvLamp').textContent)); assert.match(read('davinci.css'), /\.dvDock\.dvFiles \.dvSee, \.dvDock\.dvFiles \.dvBody > \.dvTick, \.dvDock\.dvFiles #dvCam, \.dvDock\.dvFiles #dvMark \{ display: none; \}/);
  h.put(answered(B, [1]), {}); await h.D.open(); await h.app.settle(); assert.equal(h.D.state().files, false); assert.equal(h.D.state().auto, true, 'it marks by itself, as a camera does'); await h.look(5); assert.equal(h.w.pages.length, 2); assert.ok(h.marks().some(i => i.page === 2 && i.marked)); await h.D.close('close'); assert.equal(h.D.left(), 0); assert.equal(h.cam.live.length, 0);
});
test('Papers’ Scan worksheet, from the files picked to the marks: the tray, a PDF’s pages, one press, and an empty tray again', async () => {
  const [A, B] = [3, 4].map(n => F.worksheet(n)), h = await desk({ sheets: [A, B], app: { papers: true } }), w = h.w, S = w.ScanSheet, box = w.document.createElement('section'), $ = h.$; w.document.body.appendChild(box);
  const pics = { 'one.jpg': () => snapOf(answered(A, [1, 2]), { tip: 20 }) }, made = []; let closed = 0, gone = 0, view = null;
  w.createImageBitmap = async f => { if (!pics[f.name]) throw new Error('not a picture'); const c = pics[f.name](); c.close = () => { closed++; c.width = c.height = 0; }; return c; };
  w.pdfOpen = bytes => ({ promise: bytes[0] === 9 ? Promise.reject(Object.assign(new Error('locked'), { name: 'PasswordException' })) : Promise.resolve({ numPages: 1, destroy() { gone++; }, async getPage() { return { getViewport: ({ scale }) => ({ width: 595 * scale, height: 842 * scale }), cleanup() {}, render: ({ canvasContext, viewport }) => { view = viewport; const c = flatOf(answered(B, [2]), Math.round(viewport.width)); canvasContext.drawImage(c, 0, 0); c.width = c.height = 0; return { promise: Promise.resolve() }; } }; } }) });
  const file = (name, type, first = 1) => new File([new Uint8Array([first, 2, 3])], name, { type, lastModified: made.push(name) });
  S.draw(box, () => w.document.createElement('span')); assert.equal($('ssPhoto').hidden, true, 'a laptop has no camera to hold over the page'); assert.equal($('ssLive').hidden, false); assert.equal(box.querySelector('.ssEnd').hidden, true);
  assert.equal($('ssSnap').getAttribute('capture'), 'environment'); assert.match($('ssPick').getAttribute('accept'), /image\/\*,application\/pdf/); assert.ok($('ssPick').hasAttribute('multiple'));
  S.add([file('one.jpg', 'image/jpeg'), file('two.pdf', 'application/pdf'), file('locked.pdf', 'application/pdf', 9), file('x.txt', 'text/plain')]); await h.app.settle();
  same($('ssTray').children.map(n => n.querySelector('.ssName').textContent), ['Page 1', 'two.pdf, 1 page', 'locked.pdf. It has a password']); assert.equal($('ssGo').textContent, 'Mark these 2 pages'); assert.match(box.querySelector('.ssSay').textContent, /not a photo or a PDF/); assert.ok(!$('ssGo').disabled);
  $('ssSubject').value = 'science'; $('ssSubject').fire('change'); $('ssGo').click(); assert.equal($('ssClear').textContent, 'Stop'); assert.equal(S.busy(), true); $('ssGo').click();
  for (let i = 0; i < 160 && S.busy(); i++) { await h.app.pass(400); await h.app.settle(4); } await h.app.settle(6);
  assert.equal(S.busy(), false); assert.equal(w.pages.length, 2); assert.equal(w.wsMeta.subject, 'science'); same(h.marks().filter(i => i.marked).map(i => i.page + '.' + i.number), ['1.1', '1.2', '2.2']); assert.equal(h.reader.count('mark'), 2); assert.ok(h.book().length >= 2); near(view.height, 2000, 2, 'the PDF is read sharp');
  assert.equal($('ssTray').children.length, 0); assert.equal(closed, 1); assert.equal(gone, 1, 'the PDF is let go of'); assert.equal(h.cam.asks.length, 0); await h.D.close('close'); assert.equal(h.D.left(), 0); assert.equal(h.pixels(), 0);
  // Nothing in it can be opened: it is said, and the tray is as it was. Another student: an empty tray.
  S.add([file('bad.heic', 'image/heic')]); w.Image = class { set src(v) { setImmediate(() => this.onerror()); } }; w.eval && w.eval('Image = window.Image'); $('ssGo').click(); for (let i = 0; i < 40 && S.busy(); i++) { await h.app.pass(400); await h.app.settle(4); }
  assert.match(box.querySelector('.ssSay').textContent, /Page 1 could not be opened/); assert.equal($('ssTray').children.length, 1); assert.equal(w.scanOn(), false); w.myStudents = [{ name: 'Jun Test', level: 'P3', subject: 'both' }]; S.draw(box); assert.equal($('ssTray').children.length, 0); assert.equal(h.app.errors.length, 0, h.app.errors.join('\n'));
});
