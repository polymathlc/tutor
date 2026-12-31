/* 📷 Made-up TABLES for Da Vinci's tests (v1.124.0).

   tools/davinci-fixture.mjs draws one sheet on an empty desk. A real table is
   not like that: v1.122.0 passed every one of those pictures and then drew its
   outline round a forearm, a laptop and half a tablet on a real one. So here
   is a small world, measured in millimetres: a desk with a grain, and things
   lying on it (tablets, phones, laptops, other papers, pencils, a crisp
   packet, an arm in a sleeve), each in its own place and turned its own way,
   seen by a pinhole camera with a pose, lit by a lamp that falls off, and then
   blurred, over-exposed and speckled as a webcam does it.

   Everything is drawn from a seed, and nothing in it is anybody's real work.
   Because the camera is made of numbers, where the page REALLY is, is known:

     scene('tablet', 3) → { name, kind, notes, frame: { data, W, H },
                            quad,          the page's corners, clockwise from its own top left,
                                           fractions of the picture (outside 0..1 where it is cut off);
                                           null when there is no page to find
                            acceptAlso }   other outlines that are right as well
     moving('wood-clutter', 6, { seed, fps })
                          → [{ t, frame, quad, acceptAlso, id, state }]  a camera that moves, a hand, new writing, another page

   node tools/davinci-scenes.mjs out-folder [seed]   writes one PPM of each, with the truth drawn on it. */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Sheet, worksheet, openBook, rng, ppm } from './davinci-fixture.mjs';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const between = (r, a, b) => a + (b - a) * r();
const pick = (r, list) => list[Math.floor(r() * list.length)];

/* ================= SMALL MATHS ================= */
const mul = (a, b) => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]));
function inverse(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / det);
}
const through = (m, x, y) => { const z = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / z, (m[3] * x + m[4] * y + m[5]) / z]; };

/* Noise that is the same every time: a lattice of numbers with soft steps between them. */
const LAT = (() => { const r = rng(77), t = new Float32Array(65536); for (let i = 0; i < t.length; i++) t[i] = r(); return t; })();
const lat = (x, y) => LAT[((y & 255) << 8) | (x & 255)];
function soft(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); let u = x - ix, v = y - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (1 - v) * ((1 - u) * lat(ix, iy) + u * lat(ix + 1, iy)) + v * ((1 - u) * lat(ix, iy + 1) + u * lat(ix + 1, iy + 1));
}
const SPECK = (() => { const r = rng(5), t = new Float32Array(1 << 17); for (let i = 0; i < t.length; i++) t[i] = r() + r() + r() - 1.5; return t; })();

/* ================= PICTURES THAT LIE ON THINGS =================
   A picture in millimetres, with smaller and smaller copies of itself, so that
   far-off print goes grey instead of sparkling. */
class Picture {
  constructor(px, w, h, dots) { this.levels = [{ px, w, h, dots }]; }
  static of(sheet) { return sheet._pic || (sheet._pic = new Picture(sheet.px, sheet.w, sheet.h, sheet.w / sheet.mmW)); }
  level(mmPerPixel) {
    let k = 0;
    while (this.levels[k].dots * mmPerPixel > 1.5 && this.levels[k].w > 40) { k++; if (!this.levels[k]) this.levels.push(half(this.levels[k - 1])); }
    return this.levels[k];
  }
}
function half(l) {
  const w = l.w >> 1, h = l.h >> 1, px = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    const i = (y * 2 * l.w + x * 2) * 3 + c, n = i + l.w * 3;
    px[(y * w + x) * 3 + c] = (l.px[i] + l.px[i + 3] + l.px[n] + l.px[n + 3] + 2) >> 2;
  }
  return { px, w, h, dots: l.dots / 2 };
}
function look(l, X, Y, out) {                      // millimetres from the picture's own top left
  const x = clamp(X * l.dots - 0.5, 0, l.w - 1.001), y = clamp(Y * l.dots - 0.5, 0, l.h - 1.001), ix = x | 0, iy = y | 0, u = x - ix, v = y - iy, i = (iy * l.w + ix) * 3, n = i + l.w * 3, p = l.px;
  const a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v;
  out[0] = a * p[i] + b * p[i + 3] + c * p[n] + d * p[n + 3]; out[1] = a * p[i + 1] + b * p[i + 4] + c * p[n + 1] + d * p[n + 4]; out[2] = a * p[i + 2] + b * p[i + 5] + c * p[n + 2] + d * p[n + 5];
}

/* ---- Desks: a tile of the top, laid over and over, mirrored so that no seam shows ---- */
const kept = new Map();
const keep = (key, make) => { if (!kept.has(key)) { if (kept.size > 60) kept.delete(kept.keys().next().value); kept.set(key, make()); } return kept.get(key); };
const WOODS = { brown: [[118, 88, 58], [74, 50, 32]], pale: [[206, 176, 136], [170, 138, 100]], red: [[132, 74, 48], [84, 42, 28]], grey: [[128, 118, 106], [88, 80, 72]] };
function desk(kind, seed) {
  return keep('desk ' + kind + seed % 4, () => {
    const w = 900, h = 640, px = new Uint8Array(w * h * 3), r = rng(seed % 4 * 13 + 3), knots = Array.from({ length: 7 }, () => [r() * w, r() * h, 5 + r() * 14]);
    const plank = 95 + r() * 60, pal = WOODS[kind];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 3) {
      let c;
      if (pal) {
        const n = Math.floor(y / plank), off = lat(n, 9) * 200; let gy = y + off;
        for (const k of knots) { const dx = (x - k[0]) / 2.6, dy = y - k[1], d = Math.hypot(dx, dy); if (d < k[2] * 4) gy += (dy < 0 ? -1 : 1) * k[2] * 0.9 * Math.exp(-d / k[2]); }
        const g = 0.5 * soft(x / 90, gy / 5) + 0.3 * soft(x / 40, gy / 1.8) + 0.2 * soft(x / 16, gy * 0.9); let t = clamp((g - 0.22) * 1.7, 0, 1) + (lat(n, 3) - 0.5) * 0.3;
        for (const k of knots) { const d = Math.hypot((x - k[0]) / 1.5, y - k[1]); if (d < k[2] * 0.7) t = mix(1.35, t, d / k[2] / 0.7); }
        if (y % plank < 1.4) t = 1.7;
        c = [0, 1, 2].map(j => mix(pal[0][j], pal[1][j], t));
      } else if (kind === 'cloth') {
        const s = 34, a = Math.floor(x / s), b = Math.floor(y / s), fx = x % s, fy = y % s, weave = ((x + y) % 3 - 1) * 7;
        c = (a + b) % 2 ? [226, 84, 66] : a % 2 ? [244, 226, 196] : [52, 118, 158];
        if (Math.hypot(fx - s / 2, fy - s / 2) < 8) c = [248, 204, 70];
        c = c.map(v => v + weave);
      } else {
        const g = (soft(x / 60, y / 60) - 0.5) * 8 + (soft(x / 3, y / 3) - 0.5) * 6;
        c = (kind === 'white' ? [232, 230, 225] : kind === 'cream' ? [214, 204, 184] : [38, 37, 40]).map(v => v + g);
      }
      px[i] = clamp(c[0], 0, 255); px[i + 1] = clamp(c[1], 0, 255); px[i + 2] = clamp(c[2], 0, 255);
    }
    return new Picture(px, w, h, 1);
  });
}

/* ================= THINGS =================
   { x, y, a (degrees), z (height, mm), w, h, r (corner), paint(x, y, out, mm) } where x and y are from the thing's own
   middle, and paint answers how solid it is there, 0 to 1. `shadow`: how far its shadow falls. `lit`: it shines itself. */
const boxed = (x, y, w, h, r) => { const dx = Math.abs(x) - w / 2 + r, dy = Math.abs(y) - h / 2 + r; return (dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy)) - r; };
const set = (out, c, k = 1) => { out[0] = c[0] * k; out[1] = c[1] * k; out[2] = c[2] * k; };
const rod = (x, y, ax, ay, bx, by, ra, rb) => { const vx = bx - ax, vy = by - ay, t = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy), 0, 1); return Math.hypot(x - ax - vx * t, y - ay - vy * t) - mix(ra, rb, t); };

function paper(sheet, o = {}) {
  const pic = Picture.of(sheet), w = sheet.mmW, h = sheet.mmH, tone = o.tone || [1, 1, 1], curl = o.curl || 0, spine = o.spine;
  return Object.assign({ kind: 'paper', w, h, r: 0.4, z: 0.4, shadow: 1.6, room: Math.abs(curl), sheet,
    paint(x, y, out, mm) {
      const X = x + w / 2, Y = y + h / 2 + curl * Math.sin(Math.PI * clamp(X / w, 0, 1)), edge = Math.min(X, Y, w - X, h - Y);
      if (edge < -mm) return 0;
      look(pic.level(mm), clamp(X, 0, w), clamp(Y, 0, h), out);
      let k = 1 + curl * 0.012 * Math.cos(Math.PI * Y / h);
      if (spine) k *= 1 - 0.34 * Math.exp(-Math.abs(x) / 9);
      out[0] *= tone[0] * k; out[1] *= tone[1] * k; out[2] *= tone[2] * k;
      return clamp(edge / mm + 0.5, 0, 1);
    } }, o);
}
/* The page of a screen: a browser and an app's own bar over a worksheet, as his tablet showed it; or the worksheet alone. */
function screenSheet(seed, full) {
  return keep('screen ' + seed + full, () => {
    const s = new Sheet(160, 214), w = worksheet(seed), l = new Picture(w.px, w.w, w.h, 5).level(0.36);
    const put = (x0, y0, wide, tall, from) => {                       // the worksheet, smaller, `from` mm down it
      const out = [0, 0, 0], k = 210 / wide;
      for (let y = Math.round(y0 * 5); y < (y0 + tall) * 5 && y < s.h; y++) for (let x = Math.round(x0 * 5); x < (x0 + wide) * 5 && x < s.w; x++) { look(l, (x / 5 - x0) * k, (y / 5 - y0) * k + from, out); const i = (y * s.w + x) * 3; s.px[i] = out[0]; s.px[i + 1] = out[1]; s.px[i + 2] = out[2]; }
    };
    const block = (x0, y0, x1, y1, c) => { for (let y = Math.round(y0 * 5); y < y1 * 5 && y < s.h; y++) for (let x = Math.round(x0 * 5); x < x1 * 5 && x < s.w; x++) { const i = (y * s.w + x) * 3; s.px[i] = c[0]; s.px[i + 1] = c[1]; s.px[i + 2] = c[2]; } };
    if (full) { put(3, 0, 151, 214, 0); block(0, 0, 3, 214, [236, 236, 240]); block(154, 0, 160, 214, [236, 236, 240]); s.inner = null; return s; }
    block(0, 0, 160, 214, [240, 240, 246]);
    block(0, 0, 160, 15, [214, 210, 226]);
    s.text(4, 2, '7:15 THU 31 DEC', 2.2); s.text(139, 2, '100', 2.2);
    for (let i = 0; i < 6; i++) s.text(5 + i * 26, 9, ['MACBOOK', 'STUDY BUDD', 'MEET', 'STUDY BU', 'SIGN IN', 'POLYMATH'][i], 2, [90, 88, 104]);
    block(30, 17, 128, 23, [222, 220, 232]); s.text(60, 18.8, 'POLYMATH PAPERS', 2.4);
    s.dot(9, 30, 4, [92, 64, 170]); s.text(16, 27, 'MEI', 3); s.text(58, 28, 'POLYMATH PAPERS', 3);
    [[30, 30, 32], [214, 66, 58], [74, 138, 240], [98, 186, 96], [240, 156, 66], [150, 74, 206]].forEach((c, i) => s.dot(9 + i * 7, 41, 2.4, c));
    for (let i = 0; i < 12; i++) { const x = 56 + i * 8; s.line(x - 1.4, 42.4, x + 1.4, 39.6, 0.2, [80, 78, 92]); }
    s.line(0, 47, 160, 47, 0.15, [214, 212, 222]);
    put(16, 50, 128, 164, 6);
    s.inner = [[16, 50], [144, 50], [144, 214], [16, 214]];
    return s;
  });
}
function tablet(seed, o = {}) {
  const s = screenSheet(seed, !!o.full), pic = Picture.of(s), cw = 178, ch = 232, glow = o.off ? null : [0.87, 0.82, 1], glares = [[-30, 8, 26, 9, 0.5], [44, -64, 16, 12, 0.35]];
  const t = Object.assign({ kind: 'tablet', w: cw, h: ch, r: 11, z: 9, shadow: 5, screen: s, lit: !o.off,
    paint(x, y, out, mm) {
      const d = boxed(x, y, cw, ch, 11), on = clamp(-boxed(x, y, 160, 214, 5) / mm + 0.5, 0, 1);
      if (d > mm) return 0;
      set(out, [20, 20, 23], 1 + 1.6 * smooth(1 + d / 1.5));                                 // a thin bright rim, then black glass
      if (on > 0) {
        const c = [0, 0, 0];
        if (glow) { look(pic.level(mm), x + 80, y + 107, c); c[0] *= glow[0]; c[1] *= glow[1]; c[2] *= glow[2]; } else set(c, [16, 17, 22]);
        if (o.glare !== false) for (const g of glares) { const e = Math.exp(-((x - g[0]) ** 2) / g[2] ** 2 - ((y - g[1]) ** 2) / g[3] ** 2) * g[4]; for (let j = 0; j < 3; j++) c[j] += (255 - c[j]) * e; }
        for (let j = 0; j < 3; j++) out[j] = mix(out[j], c[j], on);
      }
      return clamp(-d / mm + 0.5, 0, 1);
    } }, o);
  t.corners = [[-80, -107], [80, -107], [80, 107], [-80, 107]];
  if (s.inner) t.inner = s.inner.map(p => [p[0] - 80, p[1] - 107]);
  return t;
}
/* The folded case under it: black, bigger, turned a little, with ridges. */
const caseOf = t => ({ kind: 'case', x: t.x + 14, y: t.y + 4, a: t.a + 3, z: 4, w: 222, h: 262, r: 8, shadow: 6,
  paint(x, y, out, mm) { const d = boxed(x, y, 222, 262, 8); if (d > mm) return 0; set(out, [31, 30, 32], 1 + 0.25 * soft(x / 2, y / 2) + (Math.abs((x + 200) % 60 - 30) < 0.8 ? 0.5 : 0)); return clamp(-d / mm + 0.5, 0, 1); } });
const slab = (w, h, r, z, colour, extra) => ({ w, h, r, z, shadow: z / 2 + 1, paint(x, y, out, mm) { const d = boxed(x, y, w, h, r); if (d > mm) return 0; set(out, colour); if (extra) extra(x, y, out, mm, d); return clamp(-d / mm + 0.5, 0, 1); } });
const phone = () => slab(74, 156, 11, 9, [168, 128, 96], (x, y, out, mm, d) => { if (d < -1.6) set(out, [13, 13, 16], 1 + 2.2 * smooth((x - y * 0.4 + 20) / 60)); });
function laptop(o = {}) {
  return Object.assign(slab(312, 222, 9, 16, [104, 105, 110], (x, y, out) => {
    const kx = x + 138, ky = y + 96;                                                        // the keys
    if (kx > 0 && kx < 276 && ky > 0 && ky < 108) { set(out, [24, 24, 27]); const ax = kx % 18.4, ay = ky % 18; if (ax > 1.6 && ay > 1.6) { set(out, [38, 38, 42]); if (Math.abs(ax - 9.5) < 1.8 && Math.abs(ay - 9.5) < 2 && soft(kx, ky) > 0.45) set(out, [190, 190, 196]); } }
    else if (Math.abs(boxed(x, y - 58, 118, 76, 4)) < 0.4) set(out, [78, 79, 84]);
  }), { kind: 'laptop' }, o);
}
function pencil(o = {}) {
  const long = o.long || 175, c = o.colour || [176, 118, 62], thick = o.thick || 7.4;
  return Object.assign({ kind: 'pencil', w: long, h: thick + 1, r: 1, z: 7, shadow: 4, paint(x, y, out, mm) {
    const X = x + long / 2, tip = clamp(X / 20, 0, 1), R = thick / 2 * (o.stylus ? clamp(X / 12, 0.14, 1) : Math.max(0.07, tip)), d = Math.abs(y) - R;
    if (d > mm || X < -mm || X > long) return 0;
    if (o.stylus) set(out, [236, 236, 238], 1 - 0.3 * Math.abs(y) / R);
    else set(out, X < 6 ? [44, 42, 44] : tip < 1 ? [222, 186, 138] : X > long - 12 ? [206, 120, 116] : c, 1.12 - 0.45 * Math.abs(y + 1) / R);
    return clamp(-d / mm + 0.5, 0, 1);
  } }, o);
}
/* A crisp packet: shiny, creased, very red. */
function packet(o = {}) {
  return Object.assign({ kind: 'packet', w: 120, h: 160, r: 2, z: 14, shadow: 6, paint(x, y, out, mm) {
    const n = soft(x / 13 + 7, y / 11), d = Math.max(Math.abs(x) - 54 - 7 * soft(y / 9, 3), Math.abs(y) - 72 - 8 * soft(x / 8, 9)); if (d > mm) return 0;
    const e = Math.hypot(x / 40, (y + 14) / 26); set(out, e < 1 ? [246, 196, 40] : Math.abs(y - 42) < 13 ? [240, 238, 232] : [198, 26, 30], 0.6 + 0.75 * n);
    if (n > 0.72) for (let j = 0; j < 3; j++) out[j] = mix(out[j], 255, (n - 0.72) * 2.4);
    if (Math.abs(y - 42) < 6 && Math.floor(x / 5) % 3) set(out, [32, 30, 40]);
    return clamp(-d / mm + 0.5, 0, 1); } }, o);
}
/* An arm in from outside the picture, in a dark sleeve with white letters on it, a bracelet, and a hand that rests or writes.
   Its middle is the tip of the forefinger, and it comes in along +x. */
function arm(o = {}) {
  const skin = o.skin || [188, 138, 108], sleeve = o.sleeve || [44, 24, 30], from = o.sleeveAt || 190;
  const fingers = [[0, 0, 34, 16, 7.5, 9.5], [-6, 17, 36, 30, 7.5, 9.5], [6, 33, 42, 42, 7, 9], [20, 46, 48, 52, 6.5, 8], [16, -14, 52, 6, 8.5, 13]];
  return Object.assign({ kind: 'arm', w: 900, h: 190, z: 16, shadow: 12, cx: 400, cy: 28, r: 40, paint(x, y, out, mm) {
    x += 400; y += 28;                                                                       // (from its own finger tip)
    let d = 1e9, f = 1e9;
    for (const g of fingers) f = Math.min(f, rod(x, y, g[0], g[1], g[2], g[3], g[4], g[5]));
    const palm = rod(x, y, 46, 20, 84, 32, 24, 29), fore = rod(x, y, 96, 34, 520, 52, 25, 46); d = Math.min(f, palm, fore);
    const on = x > from, cloth = on ? rod(x, y, from + 20, 38, 900, 52, 38, 50) : 1e9; d = Math.min(d, cloth);
    if (d > mm) return 0;
    if (cloth <= 0 || on) {
      set(out, sleeve, 0.8 + 0.5 * soft(x / 16, y / 26));
      const lx = (x - from - 26) % 44, row = Math.floor((y + 4) / 42), ly = (y + 4) % 42;
      if (x > from + 26 && row >= 0 && row < 2 && lx < 30 && ly < 32 && ((lx < 7) || (ly < 7) || (Math.abs(ly - 16) < 3.4 && lx < 22) || (row && lx > 23))) set(out, [226, 224, 220], 0.9);
    } else {
      set(out, skin, 1.08 - 0.4 * smooth(1 + d / 16) + 0.05 * (soft(x / 7, y / 7) - 0.5));
      if (f < 0 && palm > 0) { const e = fingers.reduce((n, g) => n + (Math.abs(rod(x, y, g[0], g[1], g[2], g[3], g[4], g[5])) < 0.9 ? 1 : 0), 0); if (e) set(out, skin, 0.62); }
      if (Math.abs(x - 118 - (y - 34) * 0.12) < 2.6) set(out, [214, 172, 84], 0.8 + 0.6 * soft(y / 4, 2));
    }
    return clamp(-d / mm + 0.5, 0, 1); } }, o);
}
function lined(o = {}) {
  const s = keep('lined ' + (o.seed || 1) % 5, () => { const s = new Sheet(148, 210), r = rng((o.seed || 1) % 5 + 90); for (let y = 18; y < 206; y += 7) s.line(3, y, 145, y, 0.1, [150, 176, 214]); s.line(20, 0, 20, 210, 0.1, [224, 130, 130]); for (let i = 0; i < 5; i++) s.write(24 + r() * 10, 20 + i * 21, 'WORK ' + Math.floor(r() * 900), { size: 6, seed: i + 1, rgb: i % 3 ? [58, 66, 96] : [190, 50, 50] }); return s; });
  return paper(s, Object.assign({ kind: 'lined', tone: [0.97, 0.97, 0.95] }, o));
}

/* ================= THE CAMERA =================
   { lens, spin, tip, lean, fill, at: [x, y] the place on the desk it looks at, off: [fraction, fraction] where in the picture that is } */
function cameraFor(cam, page, W, H) {
  const f = cam.lens * Math.max(W, H), rad = d => d * Math.PI / 180, cs = Math.cos(rad(cam.spin || 0)), sn = Math.sin(rad(cam.spin || 0));
  const ct = Math.cos(rad(cam.tip || 0)), st = Math.sin(rad(cam.tip || 0)), cl = Math.cos(rad(cam.lean || 0)), sl = Math.sin(rad(cam.lean || 0)), at = cam.at || [page.x, page.y];
  const dir = (x, y, c) => { const a = x * cs - y * sn, b = x * sn + y * cs, a2 = a * cl - c * sl, z2 = a * sl + c * cl; return [a2, b * ct - z2 * st, b * st + z2 * ct]; };
  const r1 = dir(1, 0, 0), r2 = dir(0, 1, 0), r3 = dir(0, 0, 1);
  let t = [0, 0, cam.far || 400];
  const K = t => z => { const c = [0, 1, 2].map(i => -z * r3[i] + t[i] - at[0] * r1[i] - at[1] * r2[i]);      // the plane z mm above the desk → the picture
    return [f * r1[0] + W / 2 * r1[2], f * r2[0] + W / 2 * r2[2], f * c[0] + W / 2 * c[2], f * r1[1] + H / 2 * r1[2], f * r2[1] + H / 2 * r2[2], f * c[1] + H / 2 * c[2], r1[2], r2[2], c[2]]; };
  if (!cam.far) {
    const pts = cornersOf(page), box = t => { const h = K(t)(page.z), p = pts.map(q => through(h, q[0], q[1])), xs = p.map(q => q[0]), ys = p.map(q => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
    const near = Math.max(...pts.map(q => -((q[0] - at[0]) * r1[2] + (q[1] - at[1]) * r2[2]))) + 40;
    for (let d = Math.max(90, near); d < 4000; d *= 1.02) {
      t = [0, 0, d];
      const b = box(t), big = Math.max((b[1] - b[0]) / W, (b[3] - b[2]) / H);
      if (big > (cam.fill || 0.86)) continue;
      // Moved sideways, not turned: the page to its place in the picture. A few goes, for moving changes how big it is.
      for (let i = 0; i < 6; i++) { const c = box(t), off = cam.off || [0, 0]; t = [t[0] - ((c[0] + c[1]) / 2 - W * (0.5 + off[0])) * d / f, t[1] - ((c[2] + c[3]) / 2 - H * (0.5 + off[1])) * d / f, d]; }
      break;
    }
    cam.t = t;
  } else if (cam.t) t = [cam.t[0], cam.t[1], cam.far];
  return K(t);
}
const onDesk = (o, p) => { const a = (o.a || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [o.x + p[0] * c - p[1] * s, o.y + p[0] * s + p[1] * c]; };
const cornersOf = o => (o.corners || [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(p => [p[0] * o.w / 2, p[1] * o.h / 2])).map(p => onDesk(o, p));

/* ================= THE PICTURE ================= */
export function render(world, o = {}) {
  const W = o.W || 1280, H = o.H || 720, K = cameraFor(world.cam, world.page || world.aim, W, H), n = W * H, img = new Float32Array(n * 3), lit = new Uint8Array(n), out = [0, 0, 0];
  const L = Object.assign({ power: 1, fall: 0.25, from: [0.2, 0.1], warm: 0, noise: 3, blur: 0.6, shadow: 0.42 }, world.light);
  // The desk
  const top = K(0), inv = inverse(top), tile = desk(world.desk || 'brown', world.seed || 1), ang = (world.grain || 0) * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang), dens = world.dens || 1;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 3) {
    const z = inv[6] * x + inv[7] * y + inv[8]; if (Math.abs(z) < 1e-9) continue;
    const X0 = (inv[0] * x + inv[1] * y + inv[2]) / z, Y0 = (inv[3] * x + inv[4] * y + inv[5]) / z; let X = (X0 * ca + Y0 * sa) * dens + 3000, Y = (Y0 * ca - X0 * sa) * dens + 3000;
    X %= 1800; Y %= 1280; if (X < 0) X += 1800; if (Y < 0) Y += 1280; if (X > 900) X = 1800 - X; if (Y > 640) Y = 1280 - Y;
    look(tile.levels[0], X, Y, out); img[i] = out[0]; img[i + 1] = out[1]; img[i + 2] = out[2];
  }
  // Each thing, from the desk up: its shadow, then itself
  for (const thing of world.things) {
    const a = (thing.a || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), ox = (thing.cx || 0) * c - (thing.cy || 0) * s, oy = (thing.cx || 0) * s + (thing.cy || 0) * c, place = (dx, dy) => [c, -s, thing.x + ox + dx, s, c, thing.y + oy + dy, 0, 0, 1], room = (thing.room || 0) + 3;
    const paint = (m, wide, tall, each) => {
      const back = inverse(m), p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(q => { const X = q[0] * wide / 2, Y = q[1] * tall / 2, z = m[6] * X + m[7] * Y + m[8]; return z > 20 ? [(m[0] * X + m[1] * Y + m[2]) / z, (m[3] * X + m[4] * Y + m[5]) / z] : null; });
      const all = p.some(q => !q), x0 = all ? 0 : clamp(Math.floor(Math.min(...p.map(q => q[0]))) - 1, 0, W), x1 = all ? W : clamp(Math.ceil(Math.max(...p.map(q => q[0]))) + 1, 0, W), y0 = all ? 0 : clamp(Math.floor(Math.min(...p.map(q => q[1]))) - 1, 0, H), y1 = all ? H : clamp(Math.ceil(Math.max(...p.map(q => q[1]))) + 1, 0, H);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const z = back[6] * x + back[7] * y + back[8], X = (back[0] * x + back[1] * y + back[2]) / z, Y = (back[3] * x + back[4] * y + back[5]) / z;
        if (Math.abs(X) > wide / 2 || Math.abs(Y) > tall / 2) continue;
        if (m[6] * X + m[7] * Y + m[8] < 10) continue;
        each((y * W + x), X, Y, back, z);
      }
    };
    const mid = mul(K(thing.z || 0), place(0, 0)), e = [-(thing.cx || 0), -(thing.cy || 0)], q = through(mid, e[0], e[1]), q2 = through(mid, e[0] + 1, e[1]), q3 = through(mid, e[0], e[1] + 1), rough = 1 / Math.max(0.05, Math.sqrt(Math.abs((q2[0] - q[0]) * (q3[1] - q[1]) - (q2[1] - q[1]) * (q3[0] - q[0]))));
    if (thing.shadow) {
      const d = thing.shadow, wide = thing.w + d * 5, tall = thing.h + d * 5, dx = d * 0.9 * (L.from[0] < 0.5 ? 1 : -1), dy = d * 0.8 * (L.from[1] < 0.5 ? 1 : -1), tmp = [0, 0, 0];
      paint(mul(top, place(dx, dy)), wide, tall, (i, X, Y) => {
        let k = thing.kind === 'arm' || thing.kind === 'pencil' ? thing.paint(X, Y, tmp, d) : clamp(0.5 - boxed(X, Y, thing.w, thing.h, thing.r || 0) / (d * 1.6), 0, 1);
        if (k <= 0) return; k = 1 - L.shadow * k * (lit[i] ? 0.2 : 1); i *= 3; img[i] *= k; img[i + 1] *= k; img[i + 2] *= k;
      });
    }
    paint(mid, thing.w + room * 2, thing.h + room * 2, (i, X, Y, back, z) => {
      const k = thing.paint(X, Y, out, rough); if (k <= 0) return;
      if (k > 0.5) lit[i] = thing.lit ? 1 : 0;
      i *= 3; img[i] += (out[0] - img[i]) * k; img[i + 1] += (out[1] - img[i + 1]) * k; img[i + 2] += (out[2] - img[i + 2]) * k;
    });
  }
  // The light: one lamp that falls off, a shadow somebody casts, shine on the paper
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const dx = x / W - L.from[0], dy = (y / H - L.from[1]) * 0.6; let k = L.power * (1 - L.fall * Math.min(1.3, Math.hypot(dx, dy) * 1.15));
    if (L.cast) { const d = (x / W - L.cast[0]) * L.cast[2] + (y / H - L.cast[1]) * L.cast[3]; k *= 1 - L.cast[5] * smooth(d / L.cast[4] + 0.5); }
    if (lit[i]) k = L.power * 0.5 + 0.55 + (k - L.power) * 0.15;
    let g = 0; if (L.shine) { const e = ((x / W - L.shine[0]) / L.shine[2]) ** 2 + ((y / H - L.shine[1]) / L.shine[3]) ** 2; g = L.shine[4] * Math.exp(-e); }
    const j = i * 3; img[j] = img[j] * k * (1 + L.warm * 0.12) + 255 * g; img[j + 1] = img[j + 1] * k * (1 - L.warm * 0.03) + 250 * g; img[j + 2] = img[j + 2] * k * (1 - L.warm * 0.32) + 240 * g;
  }
  let pic = img;
  if (L.blur > 0.3) pic = blurred(pic, W, H, L.blur, L.smear);
  // The camera's own doing: speckles, eight-dot blocks that do not quite meet, and nothing brighter than white
  const data = new Uint8ClampedArray(n * 4), seed = ((world.seed || 1) * 7919 + (world.tick || 0) * 104729) & 0x1ffff;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const s = SPECK[(seed + i * 31 + ((i * 17) >> 9)) & 0x1ffff] * L.noise, b = (LAT[((((y >> 3) * 53 + seed) & 255) << 8) | (((x >> 3) * 7) & 255)] - 0.5) * L.noise * 0.7, j = i * 3, o4 = i * 4, c = SPECK[(seed + i * 13 + 999) & 0x1ffff] * L.noise * 0.5;
    data[o4] = bend(pic[j]) + s + b + c; data[o4 + 1] = bend(pic[j + 1]) + s + b; data[o4 + 2] = bend(pic[j + 2]) + s + b - c; data[o4 + 3] = 255;
  }
  const see = (t, pts) => { const h = K(t.z || 0); return pts.map(p => { const q = through(h, p[0], p[1]); return [q[0] / W, q[1] / H]; }); }, page = world.page;
  return { frame: { data, W, H }, quad: page ? see(page, cornersOf(page)) : null, acceptAlso: page ? (page.also || []).map(c => see(page, c.map(p => onDesk(page, p)))) : [] };
}
const bend = v => (v > 225 ? 225 + 30 * (1 - Math.exp(-(v - 225) / 30)) : v);             // the shoulder a camera has before white
function blurred(img, W, H, by, smear) {
  const one = (src, step, across, along, r) => {
    const out = new Float32Array(src.length), full = Math.floor(r), rest = r - full, sum = 1 + 2 * r;
    for (let a = 0; a < across; a++) for (let c = 0; c < 3; c++) {
      const at = (step === 3 ? a * W * 3 : a * 3) + c, g = k => src[at + clamp(k, 0, along - 1) * step]; let s = 0;
      for (let k = -full; k <= full; k++) s += g(k);
      for (let k = 0; k < along; k++) { out[at + k * step] = (s + rest * (g(k - full - 1) + g(k + full + 1))) / sum; s += g(k + full + 1) - g(k - full); }
    }
    return out;
  };
  /* Less than a dot of it, which is nearly always: each dot and its two neighbours, across and then down, in one long run. */
  const slight = (src, step) => { const n = src.length, out = new Float32Array(n), m = 1 / (1 + 2 * by), e = by * m; out.set(src.subarray(0, step)); for (let i = step; i < n - step; i++) out[i] = src[i] * m + (src[i - step] + src[i + step]) * e; out.set(src.subarray(n - step), n - step); return out; };
  let p = by < 1 ? slight(slight(img, 3), W * 3) : one(one(img, 3, H, W, by), W * 3, W, H, by);
  if (smear) p = smear[0] > smear[1] ? one(p, 3, H, W, smear[0]) : one(p, W * 3, W, H, smear[1]);
  return p;
}

/* ================= THE SCENES =================
   Each is given a seeded `r` and gives back a world. `page` is what is to be found; it is among the `things`. */
const sheetOf = seed => keep('work ' + seed % 9, () => { const s = worksheet(seed % 9 + 1), r = rng(seed % 9 + 40); s.answers.forEach((a, i) => { if (i < 4) s.write(a.x, a.y, String(Math.floor(r() * 90 + 10)), { seed: i + 3 }); }); return s; });
const bookOf = seed => keep('book ' + seed % 3, () => openBook(seed % 3 + 1, { pencil: false }));
const shadedOf = seed => keep('shaded ' + seed % 4, () => {
  const s = sheetOf(seed).copy(), r = rng(seed % 4 + 70), box = (x0, y0, x1, y1, at) => { for (let y = Math.round(y0 * 5); y < y1 * 5 && y < s.h; y++) for (let x = Math.round(x0 * 5); x < x1 * 5 && x < s.w; x++) { const c = at(x / 5, y / 5), i = (y * s.w + x) * 3; if (!c) continue; s.px[i] = c[0]; s.px[i + 1] = c[1]; s.px[i + 2] = c[2]; } };
  const c = pick(r, [[62, 82, 130], [70, 70, 74], [196, 92, 60], [84, 140, 96]]);
  box(0, 0, 210, 24, () => c); s.text(18, 9, 'TOPIC ' + (1 + Math.floor(r() * 9)) + ' REVISION', 7, [250, 250, 250]);
  box(16, 176, 104, 236, (x, y) => { const t = soft(x / 9 + seed, y / 7) * 0.7 + soft(x / 3, y / 3) * 0.3; return [60 + 130 * t, 70 + 110 * t, 60 + 90 * t]; });
  box(112, 180, 196, 232, () => [206, 206, 208]); s.text(118, 186, 'REMEMBER', 5); s.text(118, 198, 'SHADED PART OF THE WHOLE', 3); s.text(118, 208, 'TOTAL COST OF EACH BOX', 3);
  return s;
});
const angle = r => (r() < 0.45 ? 180 : r() < 0.5 ? 0 : r() < 0.5 ? 90 : 270) + between(r, -14, 14);
const osmo = (r, o = {}) => Object.assign({ lens: between(r, 0.52, 0.8), spin: angle(r), tip: between(r, 5, 38), lean: between(r, -12, 12), fill: between(r, 0.72, 0.92), off: [between(r, -0.04, 0.04), between(r, -0.03, 0.03)] }, o);
const lamp = (r, o = {}) => Object.assign({ power: between(r, 0.72, 1), fall: between(r, 0.1, 0.45), from: [r(), r()], warm: between(r, 0, 0.5), noise: between(r, 2, 5), blur: between(r, 0.4, 0.95) }, o);
const beside = (t, x, y, a = 0) => Object.assign(t, { x, y, a });
function world(r, seed, o) { return Object.assign({ seed, desk: pick(r, ['brown', 'brown', 'pale', 'red', 'grey']), grain: between(r, -30, 120), light: lamp(r), cam: osmo(r) }, o); }
/* What else lies on a table, round a page of w × h mm at (0, 0). `n` of them, never on the page. */
function clutter(r, page, n, not = []) {
  const X = page.w / 2, Y = page.h / 2, side = () => (r() < 0.5 ? -1 : 1), all = [
    ['phone', () => beside(phone(), side() * (X + between(r, 52, 80)), between(r, -Y, Y), between(r, -40, 40))],
    ['lined', () => beside(lined({ seed: Math.floor(r() * 5) }), side() * (X + between(r, 84, 110)), between(r, -Y, Y), between(r, -28, 28))],
    ['pencil', () => beside(pencil({ colour: pick(r, [[176, 118, 62], [40, 80, 150], [200, 60, 50]]) }), side() * (X + between(r, 18, 40)), between(r, -40, 40), 90 + between(r, -28, 28))],
    ['stylus', () => beside(pencil({ stylus: true, thick: 9 }), side() * (X + between(r, 20, 44)), between(r, -60, 60), 90 + between(r, -24, 24))],
    ['packet', () => beside(packet(), side() * (X + between(r, 80, 110)), between(r, -Y, Y), between(r, 0, 360))],
    ['laptop', () => beside(laptop(), (r() < 0.5 ? -1 : 1) * (X + between(r, 164, 190)), between(r, -60, 60), between(r, -12, 12))],
    ['arm', () => { const s = side(); return beside(arm(), s * (X + 24), -Y * between(r, 0.1, 0.8), s > 0 ? between(r, -40, 15) : 180 + between(r, -15, 40)); }]
  ].filter(a => !not.includes(a[0]));
  const got = []; while (got.length < n && all.length) got.push(all.splice(Math.floor(r() * all.length), 1)[0][1]());
  return got.sort((a, b) => a.z - b.z);
}
const flat = (seed, o = {}) => Object.assign(paper(sheetOf(seed), Object.assign({ x: 0, y: 0, a: 0 }, o)));
function onPage(seed, r, o = {}) {                                                         // a hand writing somewhere on it
  const s = r() < 0.75 ? 1 : -1, p = flat(seed, o), ha = beside(arm({ sleeveAt: between(r, 130, 240) }), s * between(r, 0, 60), between(r, -30, 105), s > 0 ? between(r, 5, 50) : 180 - between(r, 5, 50));
  return [p, ha, beside(pencil({ long: 140 }), ha.x + s * 52, ha.y - 34, s > 0 ? -33 : 213)];
}
const SCENES = {
  'wood-plain': ['page', 'one sheet and a pencil on a wooden desk', (r, seed) => { const p = flat(seed); return world(r, seed, { page: p, things: [p, ...clutter(r, p, 1, ['laptop', 'arm', 'packet', 'lined', 'phone'])] }); }],
  'wood-clutter': ['page', 'one sheet with four or five other things round it', (r, seed) => { const p = flat(seed), c = clutter(r, p, 5); return world(r, seed, { page: p, things: [...c.filter(t => t.z < 1), p, ...c.filter(t => t.z >= 1)] }); }],
  'dark-desk': ['page', 'a black desk', (r, seed) => { const p = flat(seed); return world(r, seed, { desk: 'dark', page: p, things: [p, ...clutter(r, p, 3, ['lined'])] }); }],
  'white-desk': ['page', 'a white desk: only a thin shadow shows where the paper ends', (r, seed) => { const p = flat(seed, { tone: [0.99, 1, 1], shadow: 2.4 }); return world(r, seed, { desk: r() < 0.6 ? 'white' : 'cream', page: p, light: lamp(r, { shadow: 0.5 }), things: [p, ...clutter(r, p, 2, ['lined'])] }); }],
  'cloth': ['page', 'a bright checked cloth', (r, seed) => { const p = flat(seed); return world(r, seed, { desk: 'cloth', page: p, things: [p, ...clutter(r, p, 2)] }); }],
  'tablet': ['tablet', 'a tablet in a black case showing the app itself, upside down, an arm, a phone and papers: his picture of Dec 31', (r, seed) => {
    const t = tablet(seed % 6 + 1, { x: 0, y: 0, a: 0 }), s = r() < 0.6 ? -1 : 1; t.also = t.inner ? [t.inner] : [];
    return world(r, seed, { desk: 'brown', page: t, cam: osmo(r, { spin: 180 + between(r, -28, 28), tip: between(r, 12, 40), lean: between(r, -14, 14), fill: between(r, 0.86, 1) }),
      things: [beside(lined({ seed }), 150 * -s, 70, 12), beside(lined({ seed: seed + 1 }), 166 * -s, 50, -8), caseOf(t), t, beside(phone(), 142 * -s, 88, 24), beside(pencil(), 122 * -s, 20, 62), beside(pencil({ stylus: true, thick: 9 }), 116 * -s, -50, 86), beside(packet(), 176 * -s, -70, 40), beside(arm(), 108 * s, 30, s > 0 ? between(r, 0, 60) : 180 - between(r, 0, 60))] }); }],
  'tablet-page': ['tablet', 'a tablet showing nothing but the page', (r, seed) => { const t = tablet(seed % 6 + 1, { full: true, x: 0, y: 0, a: 0 }); t.also = [[[-77, -107], [74, -107], [74, 107], [-77, 107]]]; return world(r, seed, { page: t, things: [caseOf(t), t, ...clutter(r, t, 3, ['lined'])] }); }],
  'book': ['book', 'an open book, a pencil across it, a laptop and an arm beside it: his picture of 3 AM', (r, seed) => {
    const b = paper(bookOf(seed), { x: 0, y: 0, a: 0, spine: true, curl: between(r, -5, 5), z: 6, shadow: 5, also: [[[-210, -148.5], [0, -148.5], [0, 148.5], [-210, 148.5]], [[0, -148.5], [210, -148.5], [210, 148.5], [0, 148.5]]] }), s = r() < 0.6 ? -1 : 1;
    return world(r, seed, { page: b, cam: osmo(r, { spin: 180 + between(r, -12, 12), tip: between(r, 5, 30), fill: between(r, 0.86, 1) }), things: [b, beside(laptop(), s * 380, 60, between(r, -8, 8)), beside(pencil(), -s * 70, 40, 118), beside(arm(), s * 228, 110, s > 0 ? 30 : 150)] }); }],
  'hand-writing': ['page', 'a hand writing on the page, its arm over one side', (r, seed) => { const t = onPage(seed, r); return world(r, seed, { page: t[0], things: [...t, ...clutter(r, t[0], 2, ['arm'])] }); }],
  'shadow': ['page', 'one lamp, very uneven, and the shadow of a head or an arm across the page', (r, seed) => { const p = flat(seed), a = r() * 6.3; return world(r, seed, { page: p, things: [p, ...clutter(r, p, 2)], light: lamp(r, { fall: between(r, 0.5, 0.75), cast: [between(r, 0.35, 0.65), between(r, 0.35, 0.65), Math.cos(a), Math.sin(a), between(r, 0.02, 0.1), between(r, 0.25, 0.5)] }) }); }],
  'cut-foot': ['cut', 'the foot or the head of the page is outside the picture', (r, seed) => { const p = flat(seed); return world(r, seed, { page: p, cam: osmo(r, { spin: (r() < 0.5 ? 0 : 180) + between(r, -8, 8), fill: between(r, 1.15, 1.35), off: [between(r, -0.05, 0.05), (r() < 0.5 ? -1 : 1) * between(r, 0.1, 0.18)] }), things: [p, ...clutter(r, p, 2)] }); }],
  'cut-corner': ['cut', 'one corner or a side of the page is outside the picture', (r, seed) => { const p = flat(seed); return world(r, seed, { page: p, cam: osmo(r, { fill: between(r, 0.95, 1.1), off: [(r() < 0.5 ? -1 : 1) * between(r, 0.2, 0.32), between(r, -0.08, 0.08)] }), things: [p, ...clutter(r, p, 3)] }); }],
  'small-page': ['page', 'the camera is far off: the page is a small part of the picture', (r, seed) => { const p = flat(seed), c = clutter(r, p, 5); return world(r, seed, { page: p, cam: osmo(r, { fill: between(r, 0.42, 0.58), off: [between(r, -0.16, 0.16), between(r, -0.1, 0.1)] }), things: [...c.filter(t => t.z < 1), p, ...c.filter(t => t.z >= 1)] }); }],
  'any-angle': ['page', 'the page lies at any angle at all', (r, seed) => { const p = flat(seed); return world(r, seed, { page: p, cam: osmo(r, { spin: between(r, 20, 70) + 90 * Math.floor(r() * 4) }), things: [p, ...clutter(r, p, 3)] }); }],
  'steep': ['page', 'the camera leans 42 to 55 degrees: the far side is much shorter', (r, seed) => { const p = flat(seed); return world(r, seed, { page: p, cam: osmo(r, { tip: between(r, 42, 55), lean: between(r, -8, 8) }), things: [p, ...clutter(r, p, 3)] }); }],
  'papers-behind': ['page', 'another worksheet and lined papers show from under it', (r, seed) => { const p = flat(seed), s = r() < 0.5 ? 1 : -1; return world(r, seed, { page: p, things: [beside(lined({ seed }), -s * 96, 70, 16), beside(paper(sheetOf(seed + 4), { tone: [0.97, 0.97, 0.98] }), s * between(r, 40, 90), between(r, -60, 60), between(r, 6, 24) * s), p, ...clutter(r, p, 2, ['lined'])] }); }],
  'curl-shine': ['page', 'shiny paper that does not lie flat, with the lamp in it', (r, seed) => { const p = flat(seed, { curl: (r() < 0.5 ? -1 : 1) * between(r, 3, 7), z: 3, shadow: 3 }); return world(r, seed, { page: p, light: lamp(r, { shine: [between(r, 0.35, 0.65), between(r, 0.3, 0.7), between(r, 0.06, 0.14), between(r, 0.06, 0.16), between(r, 0.5, 0.9)] }), things: [p, ...clutter(r, p, 2)] }); }],
  'dim-blur': ['page', 'a dim room: dark, speckled and not sharp', (r, seed) => { const p = flat(seed); return world(r, seed, { page: p, light: lamp(r, { power: between(r, 0.32, 0.5), noise: between(r, 7, 11), blur: between(r, 1.4, 2.4) }), things: [p, ...clutter(r, p, 2)] }); }],
  'too-bright': ['page', 'too much light: the paper is all white and the desk is pale', (r, seed) => { const p = flat(seed); return world(r, seed, { desk: pick(r, ['pale', 'grey', 'cream']), page: p, light: lamp(r, { power: between(r, 1.25, 1.5), fall: 0.12 }), things: [p, ...clutter(r, p, 2)] }); }],
  'warm': ['page', 'a yellow bulb on a pale wooden desk', (r, seed) => { const p = flat(seed); return world(r, seed, { desk: 'pale', page: p, light: lamp(r, { warm: between(r, 1, 1.5), power: between(r, 0.7, 0.95) }), things: [p, ...clutter(r, p, 2)] }); }],
  'shaded': ['page', 'a page with a dark banner to its very edge, a grey box and a printed photograph: not all of a page is white', (r, seed) => { const p = Object.assign(paper(shadedOf(seed)), { x: 0, y: 0, a: 0 }); return world(r, seed, { page: p, things: [p, ...clutter(r, p, 3)] }); }],
  'two-sheets': ['page', 'two loose sheets side by side: either of them is right, both in one outline is not', (r, seed) => {
    const p = flat(seed), a = between(r, -7, 7), x = between(r, 214, 232), y = between(r, -24, 24), q = beside(paper(sheetOf(seed + 3)), x, y, a); p.also = [cornersOf(q)];
    return world(r, seed, { page: p, cam: osmo(r, { at: [x / 2, y / 2], fill: between(r, 0.5, 0.62), off: [0, 0], spin: (r() < 0.5 ? 0 : 180) + between(r, -10, 10) }), things: [p, q, ...clutter(r, p, 1, ['arm', 'laptop', 'lined', 'phone', 'packet'])] }); }],
  'none-desk': ['none', 'an empty desk', (r, seed) => world(r, seed, { aim: { x: 0, y: 0, w: 210, h: 297, z: 0 }, desk: pick(r, ['brown', 'pale', 'white', 'dark', 'cloth']), things: [] })],
  'none-clutter': ['none', 'a desk with an arm, a laptop, a phone and a packet on it, and no page', (r, seed) => world(r, seed, { aim: { x: 0, y: 0, w: 260, h: 260, z: 0 }, things: [beside(phone(), -70, 20, 20), beside(laptop(), 150, -90, 8), beside(packet(), -60, -120, 70), beside(pencil(), 0, 90, 30), beside(arm(), 40, 60, between(r, 0, 60))] })],
  'none-laptop': ['none', 'a laptop and nothing else', (r, seed) => world(r, seed, { aim: { x: 0, y: 0, w: 312, h: 222, z: 0 }, cam: osmo(r, { spin: between(r, -20, 20) }), things: [beside(laptop(), 0, 0, 0)] })],
  'none-tablet-off': ['none', 'a tablet that is switched off', (r, seed) => { const t = tablet(1, { off: true, x: 0, y: 0, a: 0 }); return world(r, seed, { aim: { x: 0, y: 0, w: 178, h: 232, z: 0 }, things: [caseOf(t), t, ...clutter(r, t, 3, ['lined'])] }); }],
  'none-face': ['none', 'the camera points at somebody in front of a wall', (r, seed) => world(r, seed, { aim: { x: 0, y: 0, w: 420, h: 300, z: 0 }, desk: pick(r, ['cream', 'white', 'grey']), cam: osmo(r, { spin: between(r, -6, 6), tip: between(r, -6, 6), lean: 0, fill: 0.9 }), things: [face(r)] })],
  'none-shelf': ['none', 'the camera points at a bookcase', (r, seed) => world(r, seed, { aim: { x: 0, y: 0, w: 600, h: 400, z: 0 }, desk: 'pale', cam: osmo(r, { spin: between(r, -6, 6), tip: between(r, -8, 8), lean: between(r, -8, 8) }), things: [shelf(seed)] })]
};
function face(r) {
  const skin = pick(r, [[206, 164, 136], [150, 104, 78], [226, 190, 164]]), shirt = pick(r, [[230, 230, 232], [60, 80, 140], [150, 40, 50]]);
  return { kind: 'face', x: 0, y: 0, a: 0, z: 40, w: 520, h: 420, r: 60, shadow: 0, paint(x, y, out, mm) {
    const head = (Math.hypot(x / 68, (y + 20) / 90) - 1) * 68, hair = (Math.hypot(x / 80, (y + 44) / 86) - 1) * 76, body = Math.max(Math.hypot(x / 190, (y - 190) / 110) * 110 - 110, y - 210), neck = Math.max(Math.abs(x) - 30, Math.abs(y - 72) - 30);
    if (Math.min(head, hair, body, neck) > mm) return 0;
    if (body < 0) set(out, shirt, 0.85 + 0.25 * soft(x / 30, y / 40)); if (neck < 0) set(out, skin, 0.75); if (hair < 0 && (y < -58 || head > 0)) set(out, [34, 28, 26], 0.8 + 0.6 * soft(x / 3, y / 20));
    else if (head < 0) { set(out, skin, 1.05 - 0.3 * smooth(1 + head / 30)); if (Math.hypot((Math.abs(x) - 27) / 11, (y + 28) / 5) < 1) set(out, Math.hypot(Math.abs(x) - 27, y + 28) < 4 ? [30, 24, 24] : [236, 234, 230]); if (Math.hypot(x / 20, (y - 26) / 5) < 1) set(out, [168, 82, 80]); if (Math.abs(y + 44) < 3 && Math.abs(Math.abs(x) - 27) < 14) set(out, [48, 38, 34]); }
    return clamp(-Math.min(head, hair, body, neck) / mm + 0.5, 0, 1); } };
}
function shelf(seed) {
  const s = keep('shelf ' + seed % 3, () => { const s = new Sheet(640, 440), r = rng(seed % 3 + 200); s.px.fill(70);
    for (let row = 0; row < 3; row++) for (let x = 6; x < 620;) { const w = 14 + r() * 26, h = 96 + r() * 34, y = 140 * (row + 1) - h, c = pick(r, [[200, 60, 50], [40, 90, 150], [236, 232, 220], [60, 120, 80], [230, 180, 60], [40, 40, 48], [180, 180, 186]]);
      for (let Y = Math.round(y * 5); Y < 700 * (row + 1); Y++) for (let X = Math.round(x * 5); X < (x + w - 1) * 5; X++) { const i = (Y * s.w + X) * 3; s.px[i] = c[0]; s.px[i + 1] = c[1]; s.px[i + 2] = c[2]; } for (let k = 0; k < 5; k++) s.text(x + w / 2 - 3, y + 14 + k * 12, 'ABCDE'[Math.floor(r() * 5)], 7, c[0] > 150 ? [30, 30, 30] : [240, 240, 236]); x += w; }
    return s; });
  return Object.assign(paper(s, { x: 0, y: 0, a: 0, shadow: 0 }), { kind: 'shelf' });
}

export const names = Object.keys(SCENES);
export const describe = name => ({ kind: SCENES[name][0], notes: SCENES[name][1] });
function worldOf(name, seed) {
  if (!SCENES[name]) throw new Error('There is no scene called ' + name);
  const r = rng(seed * 9973 + name.length * 131 + name.charCodeAt(0)); for (let i = 0; i < 5; i++) r();
  return SCENES[name][2](r, seed);
}
export function scene(name, seed = 1, o = {}) { const got = render(worldOf(name, seed), o); return Object.assign({ name, seed }, describe(name), got); }

/* ================= A CAMERA THAT MOVES =================
   `seconds` of one table at `fps` looks a second (1, as Da Vinci looks). What happens, in order, each about a sixth of it:
     still · drift (a hand-held camera sways and tilts) · hand (one comes, writes, and goes: new writing is there afterwards) ·
     slide (the page is pushed along) · away (the camera is moved and turned, the picture smeared) · swap (another page is laid down).
   `id` is the sheet that is really there (0 when none is), `writing` how many answers are on it, `state` which of those it is. */
export function moving(name = 'wood-clutter', seconds = 24, o = {}) {
  const seed = o.seed || 1, fps = o.fps || 1, w = worldOf(name, seed), r = rng(seed + 500), frames = [], n = Math.max(6, Math.round(seconds * fps)), base = Object.assign({}, w.cam), states = o.states || ['still', 'drift', 'hand', 'slide', 'away', 'swap'];
  render(w, { W: 64, H: 36 });                                                             // (works out how far off the camera stands: from then on it stays there)
  cameraFor(w.cam, w.page || w.aim, o.W || 1280, o.H || 720);
  const t0 = w.cam.t.slice(), page = w.page, home = page && [page.x, page.y, page.a], bare = w.things.slice(), light = Object.assign({}, w.light), isPaper = page && page.kind === 'paper';
  let id = 1, writing = 0, sheet = page && page.sheet; const to = [between(r, -35, 35), between(r, -25, 25), between(r, 12, 30) * (r() < 0.5 ? -1 : 1), between(r, -8, 14)];
  const wrote = (s, k) => { const c = s.copy(); c.answers.slice(0, k).forEach((a, i) => c.write(a.x - 30, a.y + 1, String(37 + i * 11), { seed: i + 9 })); return c; };
  const show = s => { const p = paper(s, { x: page.x, y: page.y, a: page.a, curl: 0, z: page.z, shadow: page.shadow }); page.paint = p.paint; page.sheet = s; };
  for (let i = 0; i < n; i++) {
    const at = i / n * states.length, state = states[Math.floor(at)], u = at - Math.floor(at), last = states[Math.floor(at) - 1] || '', gone = states.slice(0, Math.floor(at));
    const cam = Object.assign({}, base, { far: t0[2], t: t0.slice(), at: w.cam.at || (home && [home[0], home[1]]) }), sway = state === 'still' ? 0.15 : state === 'drift' ? 1.6 : 0.4;
    if (!cam.at) cam.at = [w.aim.x, w.aim.y];
    cam.spin += sway * Math.sin(i * 1.7 + seed); cam.tip += sway * 1.4 * Math.sin(i * 1.1); cam.lean += sway * Math.cos(i * 1.3); cam.t[0] += sway * 5 * Math.sin(i * 0.9); cam.t[1] += sway * 4 * Math.cos(i * 1.2);
    w.light = Object.assign({}, light); w.things = bare.slice(); w.tick = i;
    const away = state === 'away' ? smooth(u * 1.4) : gone.includes('away') ? 1 : 0;
    cam.t[0] += to[0] * away; cam.t[1] += to[1] * away; cam.spin += to[2] * away; cam.tip = Math.max(0, cam.tip + to[3] * away);
    if (state === 'away' && u > 0.05 && u < 0.72) { w.light.blur = 2.2; w.light.smear = Math.abs(to[0]) > Math.abs(to[1]) ? [16, 0] : [0, 14]; }
    if (page) {
      const slid = state === 'slide' ? smooth(u * 1.3) : gone.includes('slide') ? 1 : 0; page.x = home[0] + 26 * slid; page.y = home[1] - 14 * slid; page.a = home[2] + 9 * slid;
      if (state === 'hand') {
        const inn = Math.min(1, u * 4, (1 - u) * 4); if (isPaper && sheet.answers && u > 0.5 && !writing) { writing = 1; show(wrote(sheet, 1)); }
        w.things = w.things.filter(t => t.kind !== 'arm').concat([beside(arm(), page.x + 20 + (1 - inn) * 320, page.y + 40 + (1 - inn) * 120, 30)]);
      }
      if (state === 'swap' && isPaper) {
        if (u < 0.3) { w.things = w.things.filter(t => t !== page).concat([Object.assign({}, page, { x: page.x - 700 * (u / 0.3) - 30, a: page.a - 30, z: 30, shadow: 14 }), beside(arm(), page.x - 640 * (u / 0.3), page.y, 20)]); }
        else if (id === 1) { id = 2; writing = 0; show(sheetOf(seed + 5)); }
      }
    }
    w.cam = cam;
    const got = render(w, o), lifted = state === 'swap' && isPaper && u < 0.3;
    frames.push({ t: i / fps, state, id: page && !lifted ? id : 0, writing, frame: got.frame, quad: lifted ? null : got.quad, acceptAlso: lifted ? [] : got.acceptAlso });
  }
  if (page) { page.x = home[0]; page.y = home[1]; page.a = home[2]; }
  return frames;
}
/* The truth, drawn on the picture: for looking at with your own eyes. */
export function drawQuad(frame, quad, rgb = [40, 220, 90]) {
  const { data, W, H } = frame; if (!quad) return frame;
  quad.forEach((p, i) => { const q = quad[(i + 1) % 4], x0 = p[0] * W, y0 = p[1] * H, x1 = q[0] * W, y1 = q[1] * H, n = Math.min(8000, Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1);
    for (let k = 0; k <= n; k++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = Math.round(x0 + (x1 - x0) * k / n) + a, y = Math.round(y0 + (y1 - y0) * k / n) + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const j = (y * W + x) * 4; data[j] = rgb[0]; data[j + 1] = i ? rgb[1] : 60; data[j + 2] = i ? rgb[2] : 60; } });
  return frame;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2] || '.', seed = Number(process.argv[3]) || 1; fs.mkdirSync(dir, { recursive: true });
  for (const name of names) { const from = performance.now(), s = scene(name, seed), ms = performance.now() - from; drawQuad(s.frame, s.quad); s.acceptAlso.forEach(q => drawQuad(s.frame, q, [70, 110, 240])); fs.writeFileSync(dir + '/' + name + '-' + seed + '.ppm', ppm(s.frame.data, s.frame.W, s.frame.H)); console.log(name.padEnd(16), Math.round(ms) + ' ms', s.quad ? s.quad.map(p => p.map(v => v.toFixed(2)).join(',')).join(' ') : 'no page'); }
}
