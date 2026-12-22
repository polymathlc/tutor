import { paper, at, pen as line, quiet } from '../look-kit.mjs';
const cdpOf = page => page.context().newCDPSession(page);
/* A real pencil: Chromium's own pen pointer. */
const penDraw = async (c, pts, { up = true, down = true } = {}) => { const s = (type, [x, y], b) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: b, clickCount: 1, pointerType: 'pen', force: .5 }); if (down) await s('mousePressed', pts[0], 1); for (const p of pts.slice(1)) await s('mouseMoved', p, 1); if (up) await s('mouseReleased', pts.at(-1), 0); };
const touch = (c, type, pts, r = 10) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] ?? i + 1, radiusX: p[3] || r, radiusY: p[3] || r })) });
const pinch = async (c, a0, b0, a1, b1, n = 12) => { await touch(c, 'touchStart', [a0]); await touch(c, 'touchStart', [a0, b0]); for (let i = 1; i <= n; i++) { const f = i / n, m = (p, q) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; await touch(c, 'touchMove', [m(a0, a1), m(b0, b1)]); } await touch(c, 'touchEnd', []); };
// Where the last mark is painted against where the points were pressed.
const painted = (page, want) => page.evaluate(w => { const a = annotations.at(-1), g = a && document.querySelector('g[data-id="' + a.id + '"]'); if (!g) return { none: true, n: annotations.length }; const p = pages.find(q => q.num === a.page), m = p.svg.getScreenCTM(), f = (x, y) => { const q = new DOMPoint(x, y).matrixTransform(m); return [q.x, q.y]; };
  const c = a.points ? a.points.map(q => f(q.x, q.y)) : a.x1 !== undefined ? [f(a.x1, a.y1), f(a.x2, a.y2)] : [f(a.x, a.y), f(a.x + a.w, a.y + a.h)]; const e = w.map(q => Math.min(...c.map(z => Math.hypot(z[0] - q[0], z[1] - q[1])))); return { type: a.type, page: a.page, err: +Math.max(...e).toFixed(2), scale: +scale.toFixed(2) }; }, want);
async function inkRun(lab, engine) {
  const pdf = await lab.pdf(['<h2>Up</h2>', '<h2>Two</h2>', '<h2>Three</h2>']);
  const { page } = await paper(lab, { size: 'ipadWide', pages: 3, pdf, kid: await lab.student({ name: 'Ink' }) }); await page.evaluate(() => { closeBuddy(); setStylusOnly(false, true); }); await lab.wait(300);
  const bad = []; let n = 0;
  for (const [w, h] of [[1180, 820], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h }); await lab.wait(300);
    for (const z of [0, .3, .77, 1, 1.9, 4]) {
      if (z) await page.evaluate(v => { const r = document.getElementById('viewerArea').getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, v / scale); }, z); else await page.evaluate(() => fitWidth());
      await page.evaluate(f => { const a = document.getElementById('viewerArea'); a.scrollTop = f * (a.scrollHeight - a.clientHeight); a.scrollLeft = f * (a.scrollWidth - a.clientWidth); }, (n * .37) % 1); await lab.wait(60);
      const spot = await page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(); for (const p of pages) { const r = p.svg.getBoundingClientRect(), l = Math.max(r.left, v.left) + 6, t = Math.max(r.top, v.top) + 6, R = Math.min(r.right, v.right) - 20, b = Math.min(r.bottom, v.bottom) - 70; if (R - l > 90 && b - t > 60) return [l, t, R, b]; } return null; }); if (!spot) { bad.push([w, z, 'no page on screen']); continue; }
      const [l, t] = spot, pts = [[l + 10, t + 12], [l + 40, t + 40], [l + 80, t + 20]];
      for (const tool of ['pen', 'highlight', 'line', 'arrow', 'rect', 'ellipse']) { await page.evaluate(x => setTool(x), tool); await page.mouse.move(...pts[0]); await page.mouse.down(); await page.mouse.move(...pts[1]); await page.mouse.move(...pts[2]); await page.mouse.up(); const e = await painted(page, tool === 'pen' || tool === 'highlight' ? pts : tool === 'rect' || tool === 'ellipse' ? [] : [pts[0], pts[2]]); n++; if (e.none || e.err > 1 || e.type !== tool) bad.push([w, z, tool, e]); }
    }
  }
  lab.ok('ink is under the pen: ' + n + ' marks at 3 sizes, 6 zooms', !bad.length, bad.slice(0, 8)); quiet(lab, page); await page.context().close();
}
export async function inkUnderThePen(lab) { await inkRun(lab); lab.engine = 'webkit'; await inkRun(lab); }
inkUnderThePen.limit = 200000;
/* A pinch, and the + and − buttons, keep the paper where it was: on the first page and on the last. */
const under = page => page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), X = Math.round(v.left + v.width / 2), Y = Math.round(v.top + v.height / 2); for (const p of pages) { const r = p.svg.getBoundingClientRect(); if (r.top <= Y && r.bottom >= Y) return { page: p.num, x: Math.round((X - r.left) * p.baseW / r.width), y: Math.round((Y - r.top) * p.baseH / r.height), scale: +scale.toFixed(2), X, Y }; } return { page: 0 }; });
const moved = (a, b) => a.page === b.page ? { across: Math.round((a.x - b.x) * b.scale), down: Math.round((a.y - b.y) * b.scale) } : 'page ' + a.page + ' became page ' + b.page;
const small = m => typeof m === 'object' && Math.abs(m.across) < 25 && Math.abs(m.down) < 25;
const goTo = async (lab, page, n) => { await page.evaluate(i => { const a = document.getElementById('viewerArea'), r = pages[i - 1].wrap.getBoundingClientRect(), v = a.getBoundingClientRect(); a.scrollTop += r.top + 400 * scale - v.top - v.height / 2; }, n); await lab.wait(250); };
export async function pinchKeepsThePaperUnderTheFingers(lab) {
  for (const n of [1, 6, 11]) for (const [how, stop, flat] of [['fingers still moving as they lift', 0, 0], ['fingers held still before they lift', 400, 0], ['the same, with no glide after', 0, 1]]) {
    const { page } = await paper(lab, { size: 'ipadWide', pages: 12 }); await page.evaluate(f => { closeBuddy(); if (f) startNavMomentum = () => {}; }, flat); await goTo(lab, page, n); const c = await cdpOf(page), was = await under(page), { X, Y } = was;
    await touch(c, 'touchStart', [[X - 100, Y]]); await touch(c, 'touchStart', [[X - 100, Y], [X + 100, Y]]); for (let i = 1; i <= 20; i++) { const d = 100 + 80 * Math.sin(i / 20 * Math.PI / 2); await touch(c, 'touchMove', [[X - d, Y], [X + d, Y]]); await lab.wait(12); } if (stop) await lab.wait(stop); const held = await under(page); await touch(c, 'touchEnd', [[X - 180, Y]]); await lab.wait(25); await touch(c, 'touchEnd', []); await lab.wait(1200); const now = await under(page);
    lab.ok('page ' + n + ', ' + how + ': the words stay under the fingers', small(moved(was, held)) && small(moved(was, now)), { zoomed: was.scale + ' to ' + now.scale, whileHeld: moved(was, held), afterLifting: moved(was, now) }); await page.context().close();
  }
}
pinchKeepsThePaperUnderTheFingers.limit = 140000;
export async function plusAndMinusKeepThePlace(lab) {
  for (const n of [1, 11]) { const { page } = await paper(lab, { size: 'laptop', pages: 12 }); await page.evaluate(() => closeBuddy()); await goTo(lab, page, n); const was = await under(page); await page.click('#zoomInBtn'); await page.click('#zoomInBtn'); await page.click('#zoomInBtn'); await page.click('#zoomInBtn'); await lab.wait(400); const up = await under(page); for (let i = 0; i < 8; i++) await page.click('#zoomOutBtn'); await lab.wait(400); const dn = await under(page);
    lab.ok('page ' + n + ': + four times keeps the place', small(moved(was, up)), { was, up, off: moved(was, up) }); lab.ok('page ' + n + ': then − eight times', small(moved(was, dn)), { dn, off: moved(was, dn) }); await page.context().close(); }
}
/* Pencil, palm and fingers together, as on an iPad. */
export async function pencilPalmAndFingers(lab) {
  const { page } = await paper(lab, { size: 'ipadWide', pages: 4 }); await page.evaluate(() => closeBuddy()); await lab.wait(200); const c = await cdpOf(page), st = () => page.evaluate(() => ({ n: annotations.length, y: Math.round(document.getElementById('viewerArea').scrollTop), z: +scale.toFixed(3), u: undoStack.length }));
  let a = await st(); await touch(c, 'touchStart', [[700, 600]]); for (let i = 1; i < 12; i++) await touch(c, 'touchMove', [[700, 600 - i * 20]]); await touch(c, 'touchEnd', []); await lab.wait(700); let b = await st(); lab.ok('one finger moves the page and leaves no ink', b.n === a.n && b.y > a.y + 150, { a, b });
  await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); a = await st(); await touch(c, 'touchStart', [[500, 600], [640, 600]]); for (let i = 1; i < 12; i++) await touch(c, 'touchMove', [[500, 600 - i * 20], [640, 600 - i * 20]]); await touch(c, 'touchEnd', []); await lab.wait(700); b = await st(); lab.ok('two fingers scroll without zooming much', b.n === a.n && b.y > a.y + 150 && Math.abs(b.z / a.z - 1) < .03, { a, b });
  await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); a = await st();
  // The palm rests first, then the pencil writes, then the palm grows and lifts.
  await touch(c, 'touchStart', [[760, 700, 1, 70]]); const pts = Array.from({ length: 20 }, (_, i) => [420 + i * 8, 400 + 10 * Math.sin(i)]); await penDraw(c, pts.slice(0, 10), { up: false }); await touch(c, 'touchMove', [[762, 690, 1, 75]]); await penDraw(c, pts.slice(9), { down: false }); await touch(c, 'touchEnd', []); await lab.wait(400); b = await st();
  lab.ok('a palm while writing: one stroke, the page still', b.n === a.n + 1 && b.y === a.y && b.z === a.z, { a, b }); const e = await painted(page, pts); lab.ok('…and it is under the pencil', e.err < 1, e);
  // A finger-sized knuckle comes down mid-stroke.
  a = await st(); await penDraw(c, pts.map(p => [p[0], p[1] + 60]).slice(0, 10), { up: false }); await touch(c, 'touchStart', [[700, 650]]); await touch(c, 'touchMove', [[700, 560]]); await penDraw(c, pts.map(p => [p[0], p[1] + 60]).slice(9), { down: false }); await touch(c, 'touchEnd', []); await lab.wait(400); b = await st(); lab.ok('a knuckle mid-stroke changes nothing', b.n === a.n + 1 && b.y === a.y, { a, b });
  // Fast: twenty quick strokes, like writing a sentence.
  a = await st(); for (let i = 0; i < 20; i++) await penDraw(c, [[420 + i * 12, 520], [424 + i * 12, 535], [428 + i * 12, 520]]); b = await st(); await lab.wait(600); lab.ok('twenty quick strokes are twenty strokes and twenty undo steps', b.n === a.n + 20 && b.u === a.u + 20, { a, b });
  for (let i = 0; i < 2; i++) { await touch(c, 'touchStart', [[500, 500], [600, 500]]); await touch(c, 'touchEnd', []); await lab.wait(120); } await lab.wait(300); const d = await st(); lab.ok('a two-finger double tap undoes one', d.n === b.n - 1, { b, d });
  // Out of the page and back: over the toolbar, over the side.
  a = await st(); await penDraw(c, [[420, 300], [420, 150], [420, 20], [600, 20], [600, 300]]); await lab.wait(200); b = await st(); lab.ok('a stroke that leaves the page and comes back is one stroke, and no button is pressed', b.n === a.n + 1 && await page.evaluate(() => view === 'ws' && tool === 'pen'), { a, b });
  await lab.shot(page, 'ink-out-of-page'); quiet(lab, page);
}
pencilPalmAndFingers.limit = 100000;
export async function palms(lab) {
  for (const [name, r, seen] of [['a palm 100 px wide, pencil used before', 50, 1], ['a palm 200 px wide, first time', 100, 0], ['a palm 100 px wide, first time', 50, 0]]) {
    const { page } = await paper(lab, { size: 'ipadWide', pages: 4 }); await page.evaluate(() => closeBuddy()); await lab.wait(200); const c = await cdpOf(page), st = () => page.evaluate(() => ({ n: annotations.length, y: Math.round(document.getElementById('viewerArea').scrollTop), z: +scale.toFixed(3) })); if (seen) { await penDraw(c, [[400, 700], [420, 705]]); await lab.wait(500); }
    const a = await st(), w = Array.from({ length: 12 }, (_, i) => [420 + i * 8, 400 + 10 * Math.sin(i)]); await touch(c, 'touchStart', [[760, 700, 1, r]]); await touch(c, 'touchMove', [[761, 698, 1, r]]); await touch(c, 'touchMove', [[762, 690, 1, r]]); const b0 = await st(); await penDraw(c, w.slice(0, 6), { up: false }); await touch(c, 'touchMove', [[764, 670, 1, r]]); await penDraw(c, w.slice(5), { down: false }); await touch(c, 'touchEnd', []); await lab.wait(500); const b = await st(); lab.ok(name + ': one stroke and the page still', b.n === a.n + 1 && Math.abs(b.y - a.y) < 3 && b.z === a.z, { a, beforePencil: b0, b }); await page.context().close();
  }
}

/* Anything done can be undone, step by step, and done again: 60 mixed steps. */
export async function undoAndRedoOfEverything(lab) {
  const { page } = await paper(lab, { size: 'laptop', pages: 2 }); await page.evaluate(() => closeBuddy()); await lab.wait(300); const o = await at(page, 1, 0, 0), snap = () => page.evaluate(() => JSON.stringify(annotations.map(a => { const b = { ...a }; Object.keys(b).forEach(k => k[0] === '_' && delete b[k]); return b; }))), stat = [await snap()], bad = []; let seed = 7; const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const P = () => [o[0] + 60 + rnd(700), 260 + rnd(420)];
  for (let i = 0; i < 60; i++) {
    const k = rnd(9), before = await page.evaluate(() => undoStack.length), was = await snap(); let what = '';
    if (k < 5) { what = ['pen', 'highlight', 'line', 'rect', 'ellipse'][k]; await page.click('.toolBtn[data-tool="' + what + '"]'); const a = P(); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(a[0] + 30, a[1] + 20, { steps: 3 }); await page.mouse.move(a[0] + 70, a[1] + 10, { steps: 3 }); await page.mouse.up(); }
    else if (k === 5) { what = 'text'; await page.click('.toolBtn[data-tool="text"]'); await page.mouse.click(...P()); await page.keyboard.type('a' + i); await page.keyboard.press('Escape'); }
    else if (k === 6) { what = 'move'; await page.click('.toolBtn[data-tool="select"]'); const m = await page.evaluate(r => { const g = [...document.querySelectorAll('g[data-id]')]; if (!g.length) return null; const q = g[r % g.length].getBoundingClientRect(); return [q.left + 1.5, q.top + 1.5, q.width, q.height]; }, rnd(50)); if (!m) continue; for (const [fx, fy] of [[0, 0], [.5, .5], [.5, 0]]) { await page.mouse.move(m[0] + m[2] * fx, m[1] + m[3] * fy); await page.mouse.down(); await page.mouse.move(m[0] + m[2] * fx + 25, m[1] + m[3] * fy + 15, { steps: 4 }); await page.mouse.up(); if (await snap() !== was) break; } }
    else if (k === 7) { what = 'erase'; await page.click('.toolBtn[data-tool="eraser"]'); const a = P(); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(a[0] + 120, a[1] + 60, { steps: 12 }); await page.mouse.up(); }
    else { what = 'colour'; await page.click('.toolBtn[data-tool="select"]'); const m = await page.evaluate(r => { const g = [...document.querySelectorAll('g[data-id]')]; if (!g.length) return null; selectedId = g[r % g.length].dataset.id; renderAllOverlays(); return 1; }, rnd(50)); if (!m) continue; await page.locator('#colorGroup .swatch').nth(rnd(6)).click(); }
    const now = await snap(), after = await page.evaluate(() => undoStack.length), steps = after - before; if (now !== was && steps < 1) bad.push([i, what, 'changed with no undo step', steps]); if (now === was && steps) bad.push([i, what, 'an undo step for nothing', steps]); if (now !== was) stat.push(now);
  }
  const end = await snap(); await page.click('.toolBtn[data-tool="pen"]'); lab.ok('every change is one step and no step is empty', !bad.length, bad.slice(0, 8)); const N = await page.evaluate(() => undoStack.length); for (let i = 0; i < N; i++) await page.click('#undoBtn'); lab.ok('undone to the very start (' + N + ' steps)', await snap() === stat[0], (await snap()).slice(0, 200)); for (let i = 0; i < N; i++) await page.click('#redoBtn'); lab.ok('and redone to the very end', await snap() === end); quiet(lab, page);
}
undoAndRedoOfEverything.limit = 120000;
/* The eraser: a quick rub across a line of writing takes it, at every zoom; rubbing inside a drawn box leaves the box. */
export async function theEraser(lab) {
  const word = Array.from({ length: 12 }, (_, i) => ({ id: 's' + i, page: 1, color: '#1A1A1A', width: 3, type: 'pen', points: [{ x: 200 + i * 14, y: 190 }, { x: 206 + i * 14, y: 210 }, { x: 211 + i * 14, y: 190 }] }));
  for (const [size, z] of [['phone', 0], ['ipad', 0], ['ipadWide', 0], ['ipadWide', 3]]) for (const [fast, moves] of [['slow', 40], ['quick', 5]]) {
    const { page } = await paper(lab, { size, annotations: [...word, { id: 'flat', page: 1, color: '#1A1A1A', width: 3, type: 'pen', points: [{ x: 200, y: 300 }, { x: 400, y: 300 }] }, { id: 'box', page: 1, color: '#1A1A1A', width: 2, type: 'rect', x: 180, y: 400, w: 200, h: 80 }, { id: 'in', page: 1, color: '#1A1A1A', width: 3, type: 'pen', points: [{ x: 200, y: 440 }, { x: 300, y: 445 }] }] }); await page.evaluate(v => { closeBuddy(); setStylusOnly(false, true); if (v) { const a = document.getElementById('viewerArea').getBoundingClientRect(); zoomAt(a.left + 300, a.top + 200, v / scale); } }, z); await lab.wait(250); await page.evaluate(() => setTool('eraser'));
    const see = async (x, y) => { await page.evaluate(([a, b]) => { const A = document.getElementById('viewerArea'), v = A.getBoundingClientRect(), p = pages[0].svg.getBoundingClientRect(); A.scrollLeft += p.left + a * scale - v.left - v.width / 2; A.scrollTop += p.top + b * scale - v.top - v.height / 2; }, [x, y]); await lab.wait(60); }, ids = () => page.evaluate(() => annotations.map(a => a.id));
    const rub = async (a, b) => { const p = await at(page, 1, ...a), q = await at(page, 1, ...b); await page.mouse.move(...p); await page.mouse.down(); await page.mouse.move(...q, { steps: moves }); await page.mouse.up(); }, what = size + ' ' + (await page.evaluate(() => Math.round(scale * 100))) + '%, ' + fast + ': ';
    await see(280, 200); await rub([192, 200], [372, 201]); const left = (await ids()).filter(i => /^s\d/.test(i)); lab.ok(what + 'a rub along twelve letters takes all twelve', !left.length, left.length + ' left: ' + left);
    await see(300, 300); await rub([300, 285], [303, 315]); lab.ok(what + 'a rub across an underline takes it', !(await ids()).includes('flat')); await see(280, 440); await rub([240, 430], [250, 455]); const k = await ids(); lab.ok(what + 'rubbing out what is in a box leaves the box', k.includes('box'), k); await page.context().close();
  }
}
theEraser.limit = 140000;
/* Typed words: the caret where the page was pressed at every zoom; nothing runs off the paper; the box survives a turn, a zoom and the keyboard. */
export async function typedWords(lab) {
  const { page } = await paper(lab, { size: 'ipad', pages: 2 }); await page.evaluate(() => closeBuddy()); await lab.wait(300); const bad = [];
  for (const z of [.5, 1, 2.4]) for (const [x, y] of [[80, 150 + z * 40], [300, 420 + z * 40], [500, 200 + z * 40], [540, 300 + z * 40], [585, 520 + z * 40], [100, 810]]) {
    await page.evaluate(([v, a, b]) => { const A = document.getElementById('viewerArea'), r = A.getBoundingClientRect(); zoomAt(r.left, r.top, v / scale); const p = pages[0].svg.getBoundingClientRect(); A.scrollLeft += p.left + a * scale - 400; A.scrollTop += p.top + b * scale - 600; setTool('text'); }, [z, x, y]); await lab.wait(80);
    const q = await at(page, 1, x, y); await page.mouse.click(...q); const c = await page.evaluate(() => { const d = document.activeElement; if (!d.classList.contains('annText')) return null; const s = getSelection().getRangeAt(0).cloneRange(); let r = s.getBoundingClientRect(); if (!r.height) { const b = d.getBoundingClientRect(), k = getComputedStyle(d), f = b.width / d.offsetWidth; r = { left: b.left + (parseFloat(k.paddingLeft) + parseFloat(k.borderLeftWidth)) * f, top: b.top + (parseFloat(k.paddingTop) + parseFloat(k.borderTopWidth)) * f, bottom: 0 }; } return [r.left, r.top, scale]; });
    if (!c) { bad.push([z, x, y, 'no box']); continue; } if (Math.abs(c[0] - q[0]) > 3) bad.push([z, x, y, 'caret is ' + Math.round(c[0] - q[0]) + 'px across']);
    await page.keyboard.type('72 / 3 = 24 beads'); const f = await page.evaluate(() => { const g = document.createRange(), d = document.activeElement; g.selectNodeContents(d); const t = g.getBoundingClientRect(), p = pages[0].svg.getBoundingClientRect(); return { off: [Math.round((t.right - p.right) / scale), Math.round((t.bottom - p.bottom) / scale)], lines: Math.round(d.innerText.length && d.scrollHeight / parseFloat(getComputedStyle(d).lineHeight)) }; }); if (f.off[0] > 1 || f.off[1] > 1) bad.push([z, x, y, 'runs off the paper by', f.off]);
    if (z === 1) await lab.shot(page, 'typed-' + x + '-' + y, { clip: { x: 0, y: 380, width: 820, height: 400 } }); await page.keyboard.press('Escape');
  }
  lab.ok('typed words start where the page was pressed, and stay on the paper', !bad.length, bad); quiet(lab, page);
}
typedWords.limit = 100000;
/* The layout changes under a stroke: the panel opens, the tablet turns. */
export async function theLayoutMovesUnderAStroke(lab) {
  const { page } = await paper(lab, { size: 'ipadWide', pages: 2 }); await page.evaluate(() => closeBuddy()); await lab.wait(200); const c = await cdpOf(page);
  await penDraw(c, [[400, 400], [430, 410]], { up: false }); await page.evaluate(() => openBuddy('hints')); await lab.wait(400); await penDraw(c, [[440, 415], [470, 420]], { down: false }); await lab.wait(200);
  const r = await page.evaluate(() => { const a = annotations.at(-1); if (!a) return null; let m = 0; for (let i = 1; i < a.points.length; i++) m = Math.max(m, Math.hypot(a.points[i].x - a.points[i - 1].x, a.points[i].y - a.points[i - 1].y)); return { n: annotations.length, jump: Math.round(m) }; }); lab.note('panel opened mid-stroke', r); quiet(lab, page);
}
