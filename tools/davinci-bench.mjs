/* 📷 How often does Da Vinci draw its outline round the page, and how often round something else? (v1.124.0)

     node tools/davinci-bench.mjs [--finder=new|old|both|watch] [--seeds=5] [--from=1] [--only=tablet,book] [--parts=4 --part=0]
                                  [--dump=folder] [--bad] [--moving[=scene,scene]] [--seconds=24] [--json=file] [--size=1280x720]
                                  [--core=path of another davinci-core.js]

   Every scene of tools/davinci-scenes.mjs, a few seeds of each, is given to a finder, and what comes back is measured
   against where the page really is:
     right    more than 0.93 of the two outlines is shared, and no corner is out by over 2.5% of the picture's long side
     rough    more than 0.85 is shared: readable, with an edge lost or a little desk on it
     WRONG    the finder is SURE (0.5 or more) of an outline that shares less than 0.85, or of a page where there is none.
              This is the one that matters: it becomes a page, is sent, and is marked
     unsure   a poor outline it says it is not sure of: nothing comes of it
     missed   nothing found where there is a page: it looks again a second later
   In the scenes with no page, finding nothing is what is right.

   --finder=old is davinci-core.js `findSheet` as `tick` calls it; it has no way to say it is not sure, so it always is.
   --dump writes the pictures (truth green, found magenta); --bad keeps that to the ones that are not right.
   --moving follows a camera that moves, one look a second. The new finder is given the last outline it was sure of. With
   --finder=watch the whole of davinci-core.js runs as `tick` runs it, `findSheet` with the pages held so far and then
   `Watch`: that is where one bad outline used to become a page, and the next looks chased it. Under the table it says how
   many pages came of how many sheets, which should be the same number. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as F from './davinci-fixture.mjs';
import { scene, names, moving, drawQuad } from './davinci-scenes.mjs';

const opt = Object.fromEntries(process.argv.slice(2).map(a => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (!m) throw new Error('What is ' + a + '?'); return [m[1], m[2] === undefined ? true : m[2]]; }));
const require = createRequire(import.meta.url), seeds = Number(opt.seeds) || 5, first = Number(opt.from) || 1, [W, H] = String(opt.size || '1280x720').split('x').map(Number);

/* ================= HOW FAR OFF ================= */
/* Shared area over joined area, counted on a grid of the picture: any outline will do, a crossed one too. */
export function overlap(a, b) {
  const nx = 320, ny = 180, rows = q => { const m = new Uint8Array(nx * ny); for (let y = 0; y < ny; y++) { const Y = (y + 0.5) / ny, xs = []; for (let i = 0; i < 4; i++) { const p = q[i], o = q[(i + 1) % 4]; if ((p[1] > Y) !== (o[1] > Y)) xs.push(p[0] + (Y - p[1]) / (o[1] - p[1]) * (o[0] - p[0])); } xs.sort((u, v) => u - v); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] * nx - 0.5)); x < Math.min(nx, xs[k + 1] * nx - 0.5); x++) m[y * nx + x] = 1; } return m; };
  const p = rows(a), q = rows(b); let both = 0, any = 0; for (let i = 0; i < p.length; i++) { both += p[i] & q[i]; any += p[i] | q[i]; } return any ? both / any : 0;
}
/* The worst corner, over the picture's long side, whichever corner either of them starts from. A corner that is really
   outside the picture cannot be seen: it only has to lie on or beyond the picture's edge there, and the overlap says the rest. */
export function cornerOff(truth, got, w = W, h = H) {
  const long = Math.max(w, h); let best = Infinity;
  const inside = p => p[0] > -0.005 && p[1] > -0.005 && p[0] < 1.005 && p[1] < 1.005;
  for (const list of [got, got.slice().reverse()]) for (let s = 0; s < 4; s++) {
    let worst = 0;
    for (let i = 0; i < 4; i++) if (inside(truth[i])) worst = Math.max(worst, Math.hypot((truth[i][0] - list[(i + s) % 4][0]) * w, (truth[i][1] - list[(i + s) % 4][1]) * h) / long);
    best = Math.min(best, worst);
  }
  return best;
}
export function judge(s, got) {
  const all = s.quad ? [s.quad].concat(s.acceptAlso || []) : [];
  if (!got) return { how: all.length ? 'missed' : 'right', iou: 0, off: 0 };
  const sure = got.sure === undefined ? 1 : got.sure;
  if (!all.length) return { how: sure >= 0.5 ? 'WRONG' : 'unsure', iou: 0, off: 1, sure };
  const best = all.map(q => ({ iou: overlap(q, got.quad), off: cornerOff(q, got.quad, s.frame.W, s.frame.H) })).sort((a, b) => b.iou - a.iou)[0];
  best.sure = sure; best.how = best.iou > 0.93 && best.off < 0.025 ? 'right' : best.iou >= 0.85 ? 'rough' : sure >= 0.5 ? 'WRONG' : 'unsure';
  return best;
}

/* ================= THE FINDERS ================= */
async function finder(which) {
  if (which === 'new') { const P = require('../davinci-page.js'); return (f, how) => P.findPage(f.data, f.W, f.H, how || {}); }
  const Core = opt.core ? require(path.resolve(opt.core)) : require('../davinci-core.js');
  if (!globalThis.document) globalThis.document = { createElement: () => F.makeCanvas() };
  const Scan = await import('../pagewise-scan.js');
  const pagewise = f => { let q = null; try { q = Scan.detect(F.canvasOf(f)); } catch (e) { /* as `sheetIn` */ } F.canvases.length = 0; return q; };
  if (which === 'watch') {
    let watch, last, misses, count, laid;
    const go = f => {
      let e = Core.findSheet(f.data, f.W, f.H, { found: Core.fitTo ? null : pagewise(f), pages: watch.pages, last, before: watch.last, misses });
      const sure = !e ? 0 : e.sure === undefined ? 1 : e.sure; misses = sure >= 0.5 ? 0 : misses + 1;
      if (e && Core.fitTo) e = Core.soundQuad(e.quad, f.W, f.H) ? Core.fitTo(f.data, f.W, f.H, e, watch.pages, laid) : null;      // as davinci.js `sheetIn`
      const out = watch.look(e || { why: 'edges' }); if (out.num && sure >= 0.5) last = { quad: e.quad, num: out.num, turn: out.turn };
      if (out.act === 'new') { watch.hold(++count, out.light); last = { quad: e.quad, num: count, turn: 0 }; } else if (out.act === 'update') watch.hold(out.num, out.light);
      return e && { quad: e.quad, sure: e.sure === undefined ? 1 : e.sure, how: e.how, act: out.act === 'hold' ? out.why : out.act, num: out.act === 'new' ? count : out.num };
    };
    go.restart = () => { watch = new Core.Watch(Core.LIMITS); last = null; misses = 0; count = 0; laid = {}; }; go.restart(); go.pages = () => count;
    return go;
  }
  return f => {                                                                            // (seen a few times running: then a whole picture may be the page)
    const r = Core.findSheet(f.data, f.W, f.H, { found: pagewise(f), pages: [], misses: 5 });
    return r && { quad: r.quad, sure: r.sure === undefined ? 1 : r.sure, how: r.how };
  };
}
/* His two real pictures, where this machine has them. They are never copied into the repository. */
function realOnes() {
  const dir = '/home/claude/dv-out/real/', open = (file, w, h, quad, also) => ({ name: 'real ' + file, seed: 0, kind: 'real', quad, acceptAlso: also || [], frame: { data: new Uint8ClampedArray(fs.readFileSync(dir + file + '.rgba')), W: w, H: h } });
  if (!fs.existsSync(dir + 'ipad.rgba')) return [];
  const list = [open('ipad', 1762, 990, [[0.4506, 0.0545], [0.7866, 0.125], [0.81, 0.998], [0.295, 0.81]])];
  if (fs.existsSync(dir + 'book.rgba')) list.push(open('book', 1920, 1076, [[0.069, 0.014], [0.735, 0.074], [0.828, 0.937], [-0.056, 0.957]], [[[0.069, 0.014], [0.414, 0.035], [0.4, 0.93], [-0.056, 0.957]], [[0.414, 0.01], [0.735, 0.074], [0.828, 0.937], [0.4, 0.917]]]));
  return list;
}
const save = (s, got, tag, j) => {
  if (!opt.dump || (opt.bad && j.how === 'right')) return;
  fs.mkdirSync(opt.dump, { recursive: true });
  const f = { data: s.frame.data.slice(), W: s.frame.W, H: s.frame.H }; if (s.quad) drawQuad(f, s.quad); if (got) drawQuad(f, got.quad, [255, 40, 220]);
  fs.writeFileSync(`${opt.dump}/${s.name.replace(/ /g, '-')}-${s.seed}-${tag}-${j.how}.ppm`, F.ppm(f.data, f.W, f.H));
};

async function run() {
  const which = opt.finder === 'both' ? ['old', 'new'] : [opt.finder || 'new'], find = {}; for (const w of which) find[w] = await finder(w);
  const parts = Number(opt.parts) || 1, part = Number(opt.part) || 0, only = opt.only ? String(opt.only).split(',') : null, rows = []; let deal = 0;
  const mineToo = name => !only || only.some(o => name.includes(o));
  if (opt.moving) {
    const list = typeof opt.moving === 'string' ? opt.moving.split(',') : ['wood-clutter', 'tablet', 'book', 'white-desk', 'papers-behind', 'small-page'];
    for (const name of list) for (let seed = first; seed < first + seeds; seed++) {
      if (deal++ % parts !== part) continue;
      const frames = moving(name, Number(opt.seconds) || 24, { seed, W, H });
      for (const w of which) { let last = null; if (find[w].restart) find[w].restart(); frames.forEach((s, i) => { const t = performance.now(), got = find[w](s.frame, last ? { last } : {}), ms = performance.now() - t, j = judge(s, got); last = got && (got.sure === undefined || got.sure >= 0.5) ? got : last; const row = Object.assign(j, { none: !s.quad, finder: w, name: name + ' ' + s.state, seed: seed + '.' + i, ms }); rows.push(row); save({ name: name + '-' + String(i).padStart(2, '0') + '-' + s.state, seed, frame: s.frame, quad: s.quad }, got, w, j); });
        if (find[w].pages) rows.push({ finder: w, name, seed, how: 'pages', made: find[w].pages(), real: new Set(frames.map(s => s.id).filter(Boolean)).size, ms: 0 }); }
    }
    return rows;
  }
  const todo = names.filter(mineToo).flatMap(name => Array.from({ length: seeds }, (_, i) => () => scene(name, first + i, { W, H }))).concat(mineToo('real') ? realOnes().map(r => () => r) : []);
  for (const make of todo) {
    if (deal++ % parts !== part) continue;
    const s = make();
    for (const w of which) { const t = performance.now(); let got = null; try { got = find[w](s.frame); } catch (e) { console.error(s.name, s.seed, e.stack.split('\n').slice(0, 3).join(' ')); } const ms = performance.now() - t, j = judge(s, got); rows.push(Object.assign(j, { finder: w, name: s.name, seed: s.seed, ms })); save(s, got, w, j); }
  }
  return rows;
}
function print(rows) {
  for (const w of [...new Set(rows.map(r => r.finder))]) {
    const mine = rows.filter(r => r.finder === w && r.how !== 'pages'), made = rows.filter(r => r.finder === w && r.how === 'pages'), count = (l, h) => l.filter(r => r.how === h).length, line = (name, l) => { const ms = l.map(r => r.ms).sort((a, b) => a - b); return name.padEnd(26) + [count(l, 'right'), count(l, 'rough'), count(l, 'WRONG'), count(l, 'unsure'), count(l, 'missed')].map(n => String(n || '·').padStart(7)).join('') + String(Math.round(ms[ms.length >> 1])).padStart(7) + String(Math.round(ms[ms.length - 1])).padStart(6) + '   ' + l.filter(r => r.how !== 'right').map(r => r.seed + (r.how === 'WRONG' ? '!' : '') + (r.how === 'missed' ? '-' : ':' + r.iou.toFixed(2) + '/' + r.off.toFixed(3))).slice(0, 6).join(' '); };
    console.log('\n' + (w + ' finder').padEnd(26) + '  right  rough  WRONG unsure missed     ms   max   not right (seed:shared/corner)');
    for (const n of [...new Set(mine.map(r => r.name))]) console.log(line(n, mine.filter(r => r.name === n)));
    const none = mine.filter(r => /^none/.test(r.name) || r.none), page = mine.filter(r => !/^none/.test(r.name) && !r.none); console.log(line('ALL WITH A PAGE', page).slice(0, 74)); if (none.length) console.log(line('ALL WITHOUT', none).slice(0, 74));
    if (made.length) console.log('\npages made / sheets there: ' + made.map(m => m.name + ' ' + m.seed + ' ' + m.made + '/' + m.real).join(' · ') + '   in all ' + made.reduce((s, m) => s + m.made, 0) + '/' + made.reduce((s, m) => s + m.real, 0));
  }
}
const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain && opt.parts && opt.part === undefined) {                                        // --parts by itself: the parts side by side, and one table
  const got = await Promise.all(Array.from({ length: Number(opt.parts) }, (_, i) => new Promise((ok, no) => { const c = spawn(process.execPath, [...process.argv.slice(1), '--part=' + i, '--rows'], { stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; c.stdout.on('data', d => { s += d; }); c.on('close', () => { try { ok(JSON.parse(s)); } catch (e) { no(e); } }); })));
  const rows = got.flat(), order = names.concat('real'); rows.sort((a, b) => (order.findIndex(n => a.name.startsWith(n)) - order.findIndex(n => b.name.startsWith(n))) || 0); print(rows); if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(rows));
} else if (isMain) { const rows = await run(); if (opt.rows) process.stdout.write(JSON.stringify(rows)); else print(rows); if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(rows)); }
