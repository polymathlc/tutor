/* 📷 Made-up paper for Da Vinci's tests (v1.119.0).

   Nothing here is a real child's work. A worksheet is drawn dot by dot from a
   seed, "photographed" with a proper pinhole camera (so a camera tipped
   forward really does make the far edge short), lit unevenly, given a hand on
   the page or a line of new writing, and handed over as plain pixels. Because
   the camera is made of numbers, the tests KNOW where every printed cross
   ends up, and can say how far off a mark on the scan is, in millimetres.

   The canvas at the bottom is the smallest one Pagewise's edge finder and
   Da Vinci need. No browser, nothing to install. */

const FONT = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110',
  J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001100011100110101100111000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100011000101010001000010000100', Z: '11111000010001000100010001000011111',
  0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111',
  3: '11111000100010000010000011000101110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110',
  6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110',
  9: '01110100011000101111000010001001100', '+': '00000001000010011111001000010000000', '=': '00000000001111100000111110000000000',
  '?': '01110100010000100010001000000000100', '.': '00000000000000000000000000110001100', '/': '00000000010001000100010001000000000',
  '-': '00000000000000011111000000000000000', ',': '00000000000000000000011000010001000', '(': '00010001000100001000010000010000010', ')': '01000001000001000010000100010001000'
};
const WORDS = 'FIND THE AREA OF SHADED FIGURE MEI HAD SOME STICKERS GAVE AWAY MORE THAN RAVI HOW MANY LEFT WRITE YOUR ANSWER RATIO WATER TANK LITRES EACH BOX PENCILS TOTAL COST PLANT LIGHT SEED HEAT METAL SOLID EXPLAIN WHY SHADOW LONGER PERCENT NUMBER BOYS GIRLS'.split(' ');

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* A sheet of paper at 5 dots a millimetre. `mm` measures everything. */
const DOTS = 5;
export class Sheet {
  constructor(wide = 210, tall = 297) {
    this.mmW = wide; this.mmH = tall; this.w = wide * DOTS; this.h = tall * DOTS;
    this.px = new Uint8Array(this.w * this.h * 3).fill(250);
    this.crosses = [];
  }
  copy() { const s = new Sheet(this.mmW, this.mmH); s.px = this.px.slice(); s.crosses = this.crosses.map(c => ({ ...c })); s.answers = (this.answers || []).map(a => ({ ...a })); return s; }
  dot(x, y, r, rgb) {
    const X = Math.round(x * DOTS), Y = Math.round(y * DOTS), R = Math.max(0, Math.round(r * DOTS));
    for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
      if (a * a + b * b > R * R + 1) continue;
      const i = ((Y + b) * this.w + X + a) * 3;
      if (X + a < 0 || X + a >= this.w || Y + b < 0 || Y + b >= this.h) continue;
      this.px[i] = rgb[0]; this.px[i + 1] = rgb[1]; this.px[i + 2] = rgb[2];
    }
  }
  line(x0, y0, x1, y1, r = 0.15, rgb = [30, 30, 34]) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * DOTS));
    for (let i = 0; i <= n; i++) this.dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, r, rgb);
  }
  text(x, y, words, size = 3, rgb = [28, 28, 32], slant = 0) {
    const u = size / 7; let at = x;
    for (const ch of String(words).toUpperCase()) {
      const f = FONT[ch];
      if (f) for (let i = 0; i < 35; i++) if (f[i] === '1') {
        const cx = at + (i % 5) * u + u / 2 + (6 - Math.floor(i / 5)) * slant * u, cy = y + Math.floor(i / 5) * u + u / 2;
        for (let b = -u / 2; b <= u / 2; b += 1 / DOTS) for (let a = -u / 2; a <= u / 2; a += 1 / DOTS) this.dot(cx + a, cy + b, 0, rgb);
      }
      at += u * 6;
    }
    return at;
  }
  /* A small printed cross whose middle is known: what the marks are measured against. */
  cross(name, x, y) { this.line(x - 2, y, x + 2, y, 0.25); this.line(x, y - 2, x, y + 2, 0.25); this.crosses.push({ name, x: x / this.mmW, y: y / this.mmH }); }
  /* Handwriting: pencil grey or blue ink, leaning, a little uneven. */
  write(x, y, words, { size = 5, rgb = [58, 66, 96], seed = 1 } = {}) {
    const r = rng(seed); let at = x;
    for (const ch of String(words)) at = this.text(at, y + (r() - 0.5) * 0.8, ch, size, rgb, 0.12 + r() * 0.1) + 0.2;
  }
}

/* A primary worksheet: a heading, five questions with working lines, a box
   diagram, crosses at five known places. */
export function worksheet(seed = 1, { wide = 210, tall = 297 } = {}) {
  const s = new Sheet(wide, tall), r = rng(seed), k = wide / 210;
  s.text(18 * k, 14, 'POLYMATH PRACTICE ' + (100 + seed * 7), 5);
  s.line(15 * k, 23, wide - 15 * k, 23, 0.2);
  let y = 30;
  const answers = [];
  for (let q = 1; q <= 5 && y < tall - 45; q++) {
    s.text(16 * k, y, q + '.', 3.6);
    for (let l = 0; l < 2 + Math.floor(r() * 2); l++) {
      let x = 25 * k;
      while (x < wide - 45 * k) x = s.text(x, y, WORDS[Math.floor(r() * WORDS.length)] + (r() < 0.2 ? ' ' + Math.floor(r() * 90 + 10) : ''), 3) + 2;
      y += 6;
    }
    if (r() < 0.55) {
      const bx = 30 * k + r() * 60 * k, bw = 25 + r() * 35, bh = 9 + r() * 8;
      s.line(bx, y, bx + bw, y); s.line(bx + bw, y, bx + bw, y + bh); s.line(bx + bw, y + bh, bx, y + bh); s.line(bx, y + bh, bx, y);
      s.line(bx + bw * 0.4, y, bx + bw * 0.4, y + bh);
      y += bh + 4;
    }
    y += 12;
    s.line(wide - 70 * k, y, wide - 18 * k, y, 0.12);
    s.text(wide - 92 * k, y - 4, 'ANSWER', 2.6);
    answers.push({ num: q, x: wide - 62 * k, y: y - 7 });
    y += 9;
  }
  s.answers = answers;
  s.cross('top left', 10, 10); s.cross('top right', wide - 10, 10); s.cross('bottom right', wide - 10, tall - 10); s.cross('bottom left', 10, tall - 10);
  s.cross('middle', wide / 2, tall / 2);
  return s;
}

/* An open workbook: two printed pages side by side, a shadow down the fold, and sums with room for an answer. Made up. */
export function openBook(seed = 1, { pencil = true } = {}) {
  const s = new Sheet(420, 297), r = rng(seed * 31);
  s.answers = [];
  for (let side = 0; side < 2; side++) {
    const X = side * 210 + 18;
    s.text(X, 16, side ? 'MORE PRACTICE' : 'ADDING WITHIN 1000', 6); s.line(X, 27, X + 174, 27, 0.2);
    for (let q = 0; q < 8; q++) {
      const y = 40 + q * 30, num = side * 8 + q + 1, a = Math.floor(r() * 400 + 100), b = Math.floor(r() * 400 + 100);
      s.text(X, y, num + '.', 5); s.text(X + 16, y, a + ' + ' + b + ' =', 6); s.line(X + 78, y + 9, X + 118, y + 9, 0.2);
      s.text(X + 16, y + 13, Array.from({ length: 5 }, () => WORDS[Math.floor(r() * WORDS.length)]).join(' '), 3);
      s.answers.push({ num, x: X + 82, y, sum: a + b });
    }
  }
  for (let i = 0; i < 9; i++) s.line(210 - 1.6 + i * 0.4, 0, 210 - 1.6 + i * 0.4, 297, 0.2, [214 - (4 - Math.abs(i - 4)) * 14, 212 - (4 - Math.abs(i - 4)) * 14, 208 - (4 - Math.abs(i - 4)) * 14]);
  if (pencil) for (let i = -12; i <= 12; i++) s.line(250 + i * 0.25, 60, 385 + i * 0.25, 205, 0.2, Math.abs(i) > 8 ? [150, 110, 30] : [226, 178, 58]);
  s.cross('top left', 10, 10); s.cross('top right', 410, 10); s.cross('bottom right', 410, 287); s.cross('bottom left', 10, 287);
  return s;
}

/* The camera. `lens` is its focal length over the picture's longer side: about
   0.8 for a laptop webcam, 0.55 for a wide gimbal camera such as a pocket one
   on a stand. `tip` is how far it leans, in degrees: 0 looks straight down,
   and with 35 the edge of the sheet nearest the camera is plainly longer. */
export function photograph(sheet, o = {}) {
  const W = o.W || 1280, H = o.H || 720, f = (o.lens || 0.8) * Math.max(W, H);
  const rad = d => d * Math.PI / 180, spin = rad(o.spin || 0), tip = rad(o.tip || 0), lean = rad(o.lean || 0);
  const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tip), st = Math.sin(tip), cl = Math.cos(lean), sl = Math.sin(lean);
  // Sheet (mm from its middle) → camera space: turned on the desk, leaned sideways, tipped forward.
  const turnTo = (x, y) => { const a = x * cs - y * sn, b = x * sn + y * cs, a2 = a * cl, z2 = a * sl; return [a2, b * ct - z2 * st, b * st + z2 * ct]; };
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => turnTo(a * sheet.mmW / 2, b * sheet.mmH / 2));
  let far = 100;                                     // the closest that keeps the whole sheet in the picture
  const see = d => corners.map(c => [f * c[0] / (d + c[2]), f * c[1] / (d + c[2])]);
  for (; far < 6000; far += 4) {
    if (corners.some(c => far + c[2] < 40)) continue;
    const p = see(far), mx = Math.max(...p.map(q => q[0])) - Math.min(...p.map(q => q[0])), my = Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1]));
    if (mx < W * (o.fill || 0.86) && my < H * (o.fill || 0.86)) break;
  }
  const p = see(far), ox = W / 2 - (Math.max(...p.map(q => q[0])) + Math.min(...p.map(q => q[0]))) / 2 + (o.slide || [0, 0])[0];
  const oy = H / 2 - (Math.max(...p.map(q => q[1])) + Math.min(...p.map(q => q[1]))) / 2 + (o.slide || [0, 0])[1];
  // Pointing the camera so the sheet is in the middle is the same as sliding the lens: the shape test allows for it.
  const quad = p.map(q => [(q[0] + ox) / W, (q[1] + oy) / H]);        // clockwise from the SHEET's own top left
  const h = homography(quad.map(q => [q[0] * W, q[1] * H]));
  const inv = inverse(h), out = new Uint8ClampedArray(W * H * 4), r = rng(o.seed || 9), desk = o.desk || [92, 70, 54];
  const light = o.light || 1, shade = o.shade || 0, warm = o.warm || 0, noise = o.noise === undefined ? 3 : o.noise;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const z = inv[6] * x + inv[7] * y + inv[8], u = (inv[0] * x + inv[1] * y + inv[2]) / z, flat = (inv[3] * x + inv[4] * y + inv[5]) / z;
    const v = flat + (o.curl || 0) * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));      // off a stapled booklet: its head and foot bow
    let c;
    if (u >= 0 && v >= 0 && u < 1 && v < 1) c = sampled(sheet, u, v);
    else { const g = ((x * 7 + y * 3) % 23) / 6; c = [desk[0] + g, desk[1] + g, desk[2] + g]; }
    // One lamp: brighter at one side, and a soft shadow over the far corner.
    let k = light * (1 - shade * (0.65 * x / W + 0.35 * y / H));
    out[i] = c[0] * k + warm * 6 + (r() - 0.5) * noise * 2; out[i + 1] = c[1] * k + (r() - 0.5) * noise * 2;
    out[i + 2] = c[2] * k * (1 - warm * 0.16) + (r() - 0.5) * noise * 2; out[i + 3] = 255;
  }
  const frame = { data: out, W, H, quad, h };
  if (o.hand) hand(frame, o.hand);
  return frame;
}
function sampled(s, u, v) {
  const X = u * (s.w - 1), Y = v * (s.h - 1), out = [0, 0, 0];
  let n = 0;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {          // a lens is never sharper than the paper's dots
    const x = Math.min(s.w - 1, Math.max(0, Math.round(X + a * 0.9))), y = Math.min(s.h - 1, Math.max(0, Math.round(Y + b * 0.9))), i = (y * s.w + x) * 3;
    out[0] += s.px[i]; out[1] += s.px[i + 1]; out[2] += s.px[i + 2]; n++;
  }
  return out.map(q => q / n);
}
/* A forearm and a fist, in from an edge of the sheet to a place on it (fractions of the sheet). */
function hand(frame, { to = [0.6, 0.55], from = [1.35, 1.2], thick = 0.11, skin = [186, 138, 112] }) {
  const { W, H, h, data } = frame, at = (x, y) => { const z = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z]; };
  const a = at(...to), b = at(...from), R = thick * Math.hypot(at(1, 0.5)[0] - at(0, 0.5)[0], at(1, 0.5)[1] - at(0, 0.5)[1]);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (L * L)));
    const d = Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1]));
    if (d > R) continue;
    const i = (y * W + x) * 4, k = 1 - 0.25 * d / R;
    data[i] = skin[0] * k; data[i + 1] = skin[1] * k; data[i + 2] = skin[2] * k;
  }
}
function homography(p) {
  const [a, b, c, d] = p, u = b[0] - c[0], v = d[0] - c[0], s = b[1] - c[1], t = d[1] - c[1], dx = a[0] - b[0] + c[0] - d[0], dy = a[1] - b[1] + c[1] - d[1];
  const det = u * t - v * s, g = (dx * t - dy * v) / det, k = (dy * u - dx * s) / det;
  return [b[0] * (1 + g) - a[0], d[0] * (1 + k) - a[0], a[0], b[1] * (1 + g) - a[1], d[1] * (1 + k) - a[1], a[1], g, k, 1];
}
function inverse(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / det);
}

/* ---- The smallest canvas ---- */
export const canvases = [];
/* What each “JPEG” really shows, so a stand-in AI can look at the picture it was sent instead of being told. */
export const jpegs = new Map();
let jpegNo = 0;
export function makeCanvas() {
  let w = 300, h = 150, px = null, m = [1, 0, 0, 1, 0, 0];
  const ensure = () => (px && px.length === w * h * 4 ? px : (px = new Uint8ClampedArray(w * h * 4)));
  const c = {
    tagName: 'CANVAS', nodeName: 'CANVAS', style: {}, dataset: {},
    get width() { return w; }, set width(v) { w = Math.max(0, v | 0); px = null; m = [1, 0, 0, 1, 0, 0]; },
    get height() { return h; }, set height(v) { h = Math.max(0, v | 0); px = null; m = [1, 0, 0, 1, 0, 0]; },
    get _px() { return ensure(); },
    toDataURL(type, q) {
      const data = Buffer.from('picture ' + (++jpegNo) + ' ' + w + 'x' + h + ' q' + (q || 0)).toString('base64').replace(/=+$/, '').padEnd(Math.max(2600, Math.round(w * h * 0.12)), 'A');
      jpegs.set(data, { w, h, data: ensure().slice() });
      return 'data:' + (type || 'image/png') + ';base64,' + data;
    },
    getContext() { return ctx; }
  };
  const ctx = {
    canvas: c, fillStyle: '#000', imageSmoothingEnabled: true, imageSmoothingQuality: 'high', globalAlpha: 1,
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {}, closePath() {}, arc() {}, clip() {}, rect() {},
    setTransform(...a) { m = a.length === 6 ? a : [1, 0, 0, 1, 0, 0]; }, scale() {}, fillText() {}, strokeText() {}, setLineDash() {}, quadraticCurveTo() {}, bezierCurveTo() {}, ellipse() {}, roundRect() {}, measureText(t) { return { width: String(t).length * 6 }; }, strokeRect() {}, clearRect() { ensure().fill(0); },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y]; },
    rotate(a) { const s = Math.sin(a), k = Math.cos(a); m = [m[0] * k + m[2] * s, m[1] * k + m[3] * s, m[2] * k - m[0] * s, m[3] * k - m[1] * s, m[4], m[5]]; },
    fillRect() { ensure().fill(255); },
    createImageData(a, b) { return { width: a, height: b, data: new Uint8ClampedArray(a * b * 4) }; },
    getImageData(x, y, a, b) { const p = ensure(), d = new Uint8ClampedArray(a * b * 4); for (let r = 0; r < b; r++) d.set(p.subarray(((y + r) * w + x) * 4, ((y + r) * w + x + a) * 4), r * a * 4); return { width: a, height: b, data: d }; },
    putImageData(img, x, y) { const p = ensure(); for (let r = 0; r < img.height && r + y < h; r++) p.set(img.data.subarray(r * img.width * 4, (r * img.width + Math.min(img.width, w - x)) * 4), ((y + r) * w + x) * 4); },
    drawImage(src, ...a) {
      const s = src._frame ? src._frame() : src._px, sw = src.videoWidth || src.width, sh = src.videoHeight || src.height, p = ensure();
      const [dx, dy, dw, dh] = a.length === 8 ? a.slice(4) : a.length === 4 ? a : [a[0], a[1], sw, sh];
      const [cx, cy, cw, ch] = a.length === 8 ? a.slice(0, 4) : [0, 0, sw, sh];
      if (!s || !sw || !sh) return;
      const flat = m[1] === 0 && m[2] === 0, bx = cw / dw, by = ch / dh;
      if (flat) {
        for (let y = Math.max(0, Math.floor(dy)); y < Math.min(h, dy + dh); y++) for (let x = Math.max(0, Math.floor(dx)); x < Math.min(w, dx + dw); x++) {
          const x0 = cx + (x - dx) * bx, y0 = cy + (y - dy) * by, x1 = Math.max(x0 + 1, x0 + bx), y1 = Math.max(y0 + 1, y0 + by); let R = 0, G = 0, B = 0, n = 0;
          const stepX = Math.max(1, (x1 - x0) / 3), stepY = Math.max(1, (y1 - y0) / 3);
          for (let v = y0; v < y1; v += stepY) for (let u = x0; u < x1; u += stepX) { const i = (Math.min(sh - 1, v | 0) * sw + Math.min(sw - 1, u | 0)) * 4; R += s[i]; G += s[i + 1]; B += s[i + 2]; n++; }
          const j = (y * w + x) * 4; p[j] = R / n; p[j + 1] = G / n; p[j + 2] = B / n; p[j + 3] = 255;
        }
        return;
      }
      const det = m[0] * m[3] - m[1] * m[2];                       // turned: every place on this canvas asks the picture
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const X = x + 0.5 - m[4], Y = y + 0.5 - m[5], u = (m[3] * X - m[2] * Y) / det - dx, v = (m[0] * Y - m[1] * X) / det - dy;
        if (u < 0 || v < 0 || u >= dw || v >= dh) continue;
        const i = (Math.min(sh - 1, (cy + v * by) | 0) * sw + Math.min(sw - 1, (cx + u * bx) | 0)) * 4, j = (y * w + x) * 4;
        p[j] = s[i]; p[j + 1] = s[i + 1]; p[j + 2] = s[i + 2]; p[j + 3] = 255;
      }
    }
  };
  if (process.env.DV_TRACE) c._from = new Error('made').stack.split('\n').slice(3, 9).join('\n');
  canvases.push(c);
  return c;
}
export function canvasOf(frame) { const c = makeCanvas(); c.width = frame.W; c.height = frame.H; c.getContext('2d').putImageData({ width: frame.W, height: frame.H, data: frame.data }, 0, 0); return c; }
/* A camera that shows whatever still it is given. */
export function makeVideo(frame) {
  return { tagName: 'VIDEO', style: {}, videoWidth: frame ? frame.W : 0, videoHeight: frame ? frame.H : 0, readyState: 4, paused: false, srcObject: null, _f: frame,
    show(f) { this._f = f; this.videoWidth = f ? f.W : 0; this.videoHeight = f ? f.H : 0; }, _frame() { return this._f && this._f.data; }, async play() { this.paused = false; }, pause() { this.paused = true; } };
}
/* A PPM, for looking at with your own eyes: node tools/davinci-fixture.mjs out.ppm */
export function ppm(data, w, h, step = 4) { const out = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) { out[i * 3] = data[i * step]; out[i * 3 + 1] = data[i * step + 1]; out[i * 3 + 2] = data[i * step + 2]; } return Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`), out]); }
