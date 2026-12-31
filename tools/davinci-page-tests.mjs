/* 📷 Is the page where Da Vinci says it is? (v1.124.0)          node --test tools/davinci-page-tests.mjs
   davinci-page.js by itself, on made-up tables whose answer is known. tools/davinci-bench.mjs is the wide look at the
   same thing, over many more of them; this one is quick enough to stand in the way of a bad change. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { photograph, worksheet, openBook } from './davinci-fixture.mjs';
import { scene } from './davinci-scenes.mjs';

const require = createRequire(import.meta.url), P = require('../davinci-page.js'), Core = require('../davinci-core.js');
const find = (f, o) => P.findPage(f.data, f.W, f.H, o);
/* The worst corner, in fractions of the picture's width, whichever corner either of them starts from. */
function off(truth, got, f) {
  let best = Infinity;
  for (const list of [got, got.slice().reverse()]) for (let s = 0; s < 4; s++) best = Math.min(best, Math.max(...truth.map((t, i) => Math.hypot((t[0] - list[(i + s) % 4][0]) * f.W, (t[1] - list[(i + s) % 4][1]) * f.H) / f.W)));
  return best;
}
const share = (a, b) => P.shared(a.map(p => [p[0] * 1280, p[1] * 720]), b.map(p => [p[0] * 1280, p[1] * 720]));
function right(name, seed, least = 0.93) {
  const s = scene(name, seed), got = find(s.frame);
  assert.ok(got, name + ' ' + seed + ': nothing found');
  assert.ok(got.sure >= 0.5, `${name} ${seed}: found, but only ${got.sure.toFixed(2)} sure`);
  const best = Math.max(...[s.quad].concat(s.acceptAlso || []).map(q => share(q, got.full)));
  assert.ok(best >= least, `${name} ${seed}: only ${best.toFixed(2)} of it is shared`);
  return { s, got };
}

test('a sheet on a plain desk: every corner within half a per cent of the picture', () => {
  for (const o of [{ spin: 4 }, { spin: 180, tip: 30 }, { spin: 95, tip: 15, lean: 10 }, { spin: 40, tip: 25, fill: 0.7 }]) {
    const f = photograph(worksheet(3), o), got = find(f);
    assert.ok(got && got.sure > 0.9, JSON.stringify(o) + ' ' + (got && got.sure));
    assert.ok(off(f.quad, got.full, f) < 0.005, JSON.stringify(o) + ' is off by ' + off(f.quad, got.full, f).toFixed(4));
  }
});
test('a tablet: the lit screen, and not its black case', () => { right('tablet', 3); right('tablet-page', 5); });
test('a desk with a phone, a keyboard and other things on it', () => { right('wood-clutter', 7); right('cloth', 8); });
test('white paper on a white desk is found by its faint edge', () => { right('white-desk', 4); right('white-desk', 9); });
test('paper on other paper: the print says which of the outlines is the sheet', () => { right('papers-behind', 21, 0.9); right('papers-behind', 22, 0.9); });
test('an open book is both of its pages', () => {
  const f = photograph(openBook(2), { spin: 3, tip: 20 }), got = find(f);
  assert.ok(got.sure > 0.5 && share(f.quad, got.full) > 0.95, got.sure + ' ' + share(f.quad, got.full));
});
test('a hand on it, a shadow over it, a lamp’s shine: still the whole sheet', () => { right('hand-writing', 21); right('shadow', 43); right('curl-shine', 22); });
test('a page that runs out of the picture keeps its true corners, and comes out flat', () => {
  const { s, got } = right('cut-foot', 21, 0.85);
  assert.equal(got.open, 1);
  assert.ok(got.quad.every(p => p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1), '`quad` stays inside the picture');
  assert.ok(got.full.some(p => p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1), '`full` does not');
  const flat = P.straight(s.frame.data, s.frame.W, s.frame.H, got.full);
  assert.ok(flat && flat.score > 0.8, 'its rows run level: ' + (flat && flat.score));
});
test('a coloured heading at the edge of the sheet belongs to it', () => {
  let whole = 0;
  for (const seed of [21, 22, 31]) { const { s, got } = right('shaded', seed, 0.85); if (share(s.quad, got.full) > 0.95) whole++; }
  assert.ok(whole >= 2, whole + ' of 3');
});
test('no page there: it is never sure of one', () => {
  for (const [name, seed] of [['none-desk', 1], ['none-clutter', 33], ['none-laptop', 1], ['none-tablet-off', 5], ['none-face', 35], ['none-shelf', 2]]) {
    const f = scene(name, seed).frame, got = find(f);
    assert.ok(!got || got.sure < 0.5, name + ' ' + seed + ' was called a page: ' + (got && got.sure.toFixed(2)));
  }
});
test('the outline before settles a tie and nothing more', () => {
  const f = scene('tablet', 3), wrong = [[0.6, 0.02], [0.98, 0.05], [0.85, 0.6], [0.68, 0.35]], a = find(f.frame), b = find(f.frame, { near: wrong }), c = find(f.frame, { near: a.full });
  assert.ok(share(a.full, b.full) > 0.98, 'a wrong one does not pull it away');
  assert.ok(share(a.full, c.full) > 0.98 && c.sure >= a.sure - 1e-9);
});
test('sane: what could be a sheet, and what could not', () => {
  const ok = q => P.sane(q, 1280, 720);
  assert.ok(ok([[0.2, 0.1], [0.8, 0.12], [0.85, 0.9], [0.15, 0.88]]).ok);
  assert.ok(ok([[0.4506, 0.0545], [0.7866, 0.125], [0.81, 0.998], [0.295, 0.81]]).ok, 'a tablet seen from the side');
  // The one that went out as a page on 31 December: a dart, as a follower of print walked to it.
  assert.equal(ok([[0.585, 0.022], [0.99, 0.058], [0.855, 0.63], [0.68, 0.36]]).ok, false);
  assert.equal(ok([[0.2, 0.2], [0.8, 0.8], [0.8, 0.2], [0.2, 0.8]]).why, 'crossed');
  assert.equal(ok([[0.4, 0.4], [0.5, 0.4], [0.5, 0.5], [0.4, 0.5]]).why, 'small');
  assert.equal(ok([[0.1, 0.1], [0.9, 0.1], [0.55, 0.9], [0.45, 0.9]]).ok, false);
  for (const bad of [null, [], [[0, 0], [1, 0], [1, 1]], [[NaN, 0], [1, 0], [1, 1], [0, 1]]]) assert.equal(ok(bad).ok, false);
});
test('sane: every sheet a camera on a desk can see gets through', () => {
  for (let spin = 0; spin < 180; spin += 30) for (const tip of [0, 25, 45]) for (const lens of [0.55, 0.8]) {
    const q = photograph(worksheet(1), { spin, tip, lens, W: 160, H: 90, noise: 0 }).quad, s = P.sane(q, 160, 90);
    assert.ok(s.ok || s.why === 'small', `spin ${spin} tip ${tip} lens ${lens}: ${s.why}`);
  }
});
test('straight: the right corners make the rows level, wrong ones do not', () => {
  const f = photograph(worksheet(5), { spin: 6, tip: 28 }), q = f.quad, good = P.straight(f.data, f.W, f.H, q);
  assert.ok(good.score > 0.95 && good.way === 'across', JSON.stringify(good));
  const side = P.straight(f.data, f.W, f.H, Core.turnQuad(q, 1));
  assert.ok(side.score > 0.9 && side.way === 'down', 'on its side: the rows run down');
  const slant = P.straight(f.data, f.W, f.H, [q[0], [q[1][0], q[1][1] + 0.12], [q[2][0], q[2][1] + 0.1], q[3]]);
  assert.ok(slant.score < 0.5 && Math.abs(slant.lean) > 4, JSON.stringify(slant));
  const fan = P.straight(f.data, f.W, f.H, [q[0], [q[1][0], q[1][1] + 0.16], [q[2][0], q[2][1] - 0.16], q[3]]);
  assert.ok(fan.score < 0.8 && Math.abs(fan.fan) > 8, JSON.stringify(fan));
});
test('straight: too little print to say is null', () => {
  const blank = photograph(Object.assign(worksheet(1), { px: new Uint8Array(1050 * 1485 * 3).fill(250) }), { spin: 5 });
  assert.equal(P.straight(blank.data, blank.W, blank.H, blank.quad), null);
  const got = find(blank); assert.ok(!got || got.sure < 0.5, 'and a blank sheet is not called a page');
});
test('the same picture at another size gives the same outline, and the picture is left as it was', () => {
  const a = photograph(worksheet(4), { spin: 12, tip: 20 }), b = photograph(worksheet(4), { spin: 12, tip: 20, W: 1920, H: 1080 }), was = a.data.slice(0, 40000), p = find(a), q = find(b);
  assert.ok(share(p.full, q.full) > 0.98);
  assert.deepEqual(a.data.slice(0, 40000), was);
  assert.equal(P.findPage(new Uint8ClampedArray(40 * 40 * 4), 40, 40), null, 'a picture too small to look at');
  assert.ok(!(find({ data: new Uint8ClampedArray(320 * 180 * 4), W: 320, H: 180 }) || { sure: 0 }).sure, 'a black picture');
});
