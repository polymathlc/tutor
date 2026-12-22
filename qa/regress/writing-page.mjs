import { paper, pen, at, box, quiet } from '../look-kit.mjs';
const mid = page => page.evaluate(() => { const v = lessonView(); return { page: v.page, y: Math.round(v.y), scale: +scale.toFixed(2) }; });
const go = (page, n, y) => page.evaluate(([i, b]) => { const a = document.getElementById('viewerArea'), r = pages[i - 1].wrap.getBoundingClientRect(); a.scrollTop += r.top + b * scale - a.getBoundingClientRect().top - a.clientHeight / 2; }, [n, y]);
/* Saving, and any other word that changes in the toolbar, leaves the page exactly where it is under the pencil. */
export async function savingNeverMovesThePage(lab) {
  for (const w of [744, 820, 960, 1024, 1180, 1366]) {
    const { page } = await paper(lab, { size: [w, 820], annotations: [pen(1, 100, 100)] }); await page.evaluate(() => { undoStack.push('[]'); }); const y = () => page.evaluate(() => pages[0].wrap.getBoundingClientRect().top), was = await y(), moved = [];
    for (const [what, f] of [['saving', () => setSaveState('saving')], ['failed', () => setSaveState('failed')], ['saved', () => setSaveState('saved')], ['dirty', () => setSaveState('dirty')], ['workings', () => wsInkSet(true)], ['workings on', () => wsInkSet(false)], ['key', () => { document.getElementById('keyChip').textContent = '🔑 Checking answer-key pages…'; }], ['key done', () => { document.getElementById('keyChip').textContent = '🔑 Answer key'; }], ['pen size', () => setTool('text')], ['pen', () => setTool('pen')]]) { await page.evaluate(f); await lab.wait(50); const now = await y(); if (Math.abs(now - was) > 1) moved.push([what, now - was]); }
    lab.ok(w + ': the page does not move', !moved.length, moved); quiet(lab, page); await page.context().close();
  }
}
/* Turned, or with the panel opened beside it, the same part of the paper is on screen and all of its width. Ink stays on its spot. */
export async function turningKeepsThePlace(lab) {
  const { page } = await paper(lab, { size: 'ipad', pages: 8, annotations: [pen(1, 100, 100), pen(6, 100, 420)] });
  const ink = () => page.evaluate(() => { const c = pages[5].wrap.getBoundingClientRect(), s = pages[5].svg.querySelector('g[data-id] path').getBoundingClientRect(); return [(s.left - c.left) / c.width, (s.top - c.top) / c.height]; }), spot = await ink();
  await page.evaluate(() => closeBuddy()); await lab.wait(200); await go(page, 6, 420); await lab.wait(150); const was = await mid(page);
  for (const [w, h] of [[1180, 820], [820, 1180], [1180, 820]]) { await page.setViewportSize({ width: w, height: h }); await lab.wait(300); const now = await mid(page); lab.ok('turned to ' + w + ': the same place', now.page === 6 && Math.abs(now.y - was.y) < 12, { was, now }); }
  await page.evaluate(() => openBuddy('hints')); await lab.wait(300); const f = await page.evaluate(() => { const a = document.getElementById('viewerArea'); return a.scrollWidth - a.clientWidth; }), now = await mid(page); lab.ok('the panel opened: the page fits beside it, at the same place', f <= 0 && now.page === 6 && Math.abs(now.y - was.y) < 12, { f, was, now });
  await page.click('#zoomInBtn'); await lab.wait(200); await page.click('#fitBtn'); await lab.wait(200); const fit = await mid(page); lab.ok('⤢ Fit keeps the place too', fit.page === 6 && Math.abs(fit.y - was.y) < 20, { was, fit });
  const end = await ink(); lab.ok('ink has not moved on the paper', Math.abs(end[0] - spot[0]) < .002 && Math.abs(end[1] - spot[1]) < .002, { spot, end }); quiet(lab, page);
}
/* Workings off: picking up a tool, or writing, brings them back and says so. Print is what is on the screen, and sharp. */
export async function workingsOffIsNeverADeadPen(lab) {
  const { page } = await paper(lab, { size: 'phone', annotations: [pen(1, 300, 178)] }); await page.evaluate(() => closeBuddy());
  const print = () => page.evaluate(async () => { const got = new Promise(r => { window.print = () => { const i = document.querySelector('#printSheet img'), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const k = c.width / 595, d = x.getImageData(300 * k, 172 * k, 60 * k, 16 * k).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j] < 110) n++; r({ h: i.naturalHeight, ink: n }); }; }); printWorksheet(false); return got; });
  const on = await print(); lab.ok('printed from a phone it is sharp enough for paper', on.h >= 1900, on); lab.ok('the sheet is still there while an iPad draws its preview', await lab.wait(1200) || await page.evaluate(() => document.getElementById('printSheet').classList.contains('printMe'))); await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); lab.ok('and gone once it has printed', await page.evaluate(() => !document.querySelector('.printMe')));
  await page.evaluate(() => wsInkSet(true)); const off = await print(); lab.ok('workings on are printed, workings off are not', on.ink > 100 && off.ink < on.ink / 5, { on, off });
  await page.evaluate(() => setTool('pen')); lab.ok('a tool brings them back, and says so', await page.evaluate(() => !wsInkHidden && document.getElementById('toast').classList.contains('show'))); await page.evaluate(() => { setStylusOnly(false, true); wsInkSet(true); }); await page.mouse.click(...await at(page, 1, 200, 300)); lab.ok('so does writing', await page.evaluate(() => !wsInkHidden)); quiet(lab, page);
}
/* Delete takes off the selected mark, never a locked picture, never while typing. Undo keeps one copy of a photo, not one per stroke. */
export async function deleteAndUndo(lab) {
  const { page } = await paper(lab, { size: 'laptop', annotations: [pen(1, 100, 100)] }); await page.click('.toolBtn[data-tool="select"]'); await page.mouse.click(...await at(page, 1, 130, 101)); await page.keyboard.press('Delete');
  lab.ok('Delete takes it off', await page.evaluate(() => !annotations.length)); await page.click('#undoBtn'); lab.ok('undo brings it back', await page.evaluate(() => annotations.length === 1));
  const r = await page.evaluate(() => { const src = 'data:image/png;base64,' + 'A'.repeat(300000); annotations.push({ id: 'pic', type: 'image', page: 1, x: 10, y: 10, w: 100, h: 100, src }); for (let i = 0; i < 30; i++) { pushUndo(); annotations.push({ id: 's' + i, type: 'pen', page: 1, color: '#000', width: 2, points: [{ x: i, y: 1 }, { x: i, y: 9 }] }); } const size = undoStack.reduce((n, s) => n + s.length, 0); undo(); undo(); redo(); return { size, same: annotations.find(a => a.id === 'pic').src === src, n: annotations.length }; });
  lab.ok('thirty strokes beside a photo do not keep thirty photos', r.size < 200000 && r.same && r.n === 31, r); quiet(lab, page);
}
