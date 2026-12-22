/* Ink drawn round something printed is round it on the screen, on paper and in the picture that is marked: turned pages, crop boxes, mixed sizes, both engines, every zoom. */
import * as K from '../r3-kit.mjs';
async function lines(lab, name, count, engine, zooms, opts = {}) {
  const kid = await lab.student(), { page } = await K.open(lab, kid, name, { pages: count, opts: { engine, ...opts } }); await page.evaluate(() => { setColor('#FF0000'); });
  const shapes = ['rect', 'ellipse', 'line'], worst = [], tell = [];
  for (let n = 1; n <= count; n++) {
    const z = zooms[(n - 1) % zooms.length]; await K.zoom(lab, page, z);
    for (let t = 0; t < 3; t++) {
      await K.see(lab, page, n, [0.13, 0.42, 0.69][t]); const s = await K.seen(page, n), mid = s.clip.y + s.clip.height / 2, g = s.green.sort((a, b) => Math.abs(a.y - mid) - Math.abs(b.y - mid))[0];
      if (!g) { lab.note(name, engine, 'page', n, 'target', t, 'not seen', s.clip); continue; } if (s.red.some(r => Math.hypot(r.x - g.x, r.y - g.y) < 6)) continue;
      const a = g.w / 2 + 7; await page.evaluate(k => setTool(k), shapes[t] === 'line' ? 'pen' : shapes[t]); await page.mouse.move(g.x - a, g.y - a); await page.mouse.down();
      if (shapes[t] === 'line') { for (const [x, y] of [[a, -a], [a, a], [-a, a], [-a, -a]]) await page.mouse.move(g.x + x, g.y + y, { steps: 4 }); } else await page.mouse.move(g.x + a, g.y + a, { steps: 5 });
      await page.mouse.up(); await lab.wait(120); const s2 = await K.seen(page, n), r = s2.red.sort((p, q) => Math.hypot(p.x - g.x, p.y - g.y) - Math.hypot(q.x - g.x, q.y - g.y))[0]; tell.push(r ? Math.round(Math.max(Math.abs(r.x - g.x), Math.abs(r.y - g.y)) * 10) / 10 : 999);
    }
    const pics = await K.pictures(page, n), row = {}; for (const [k, u] of Object.entries(pics)) { const m = await K.measure(page, u); row[k] = K.off(m); row[k + 'Size'] = m.W + 'x' + m.H; if (m.green.length !== 3 || row[k].some(v => v > 2)) worst.push([n, k, row[k], m.green.length, m.red.length]); }
    if (n === 1 || n === 2) lab.note(name, engine, 'page', n, row);
  }
  lab.note(name, engine, 'screen offsets px', tell); lab.ok(name + ' ' + engine + ': on the screen the ink is where the hand drew it', tell.length && tell.every(v => v <= 2), tell); lab.ok(name + ' ' + engine + ': the same in print, for the marker and for a hint', !worst.length, worst); K.quiet(lab, page); return page;
}
export async function turnedChrome(lab) { const p = await lines(lab, 'turned.pdf', 4, 'chromium', [0, 2, 0.6, 1.3]); await K.zoom(lab, p, 0.45); await lab.shot(p, 'turned'); }
export async function turnedSafari(lab) { await lines(lab, 'turned.pdf', 4, 'webkit', [0, 2, 0.6, 1.3]); }
export async function boxesAndMixed(lab) { await Promise.all([lines(lab, 'boxes.pdf', 2, 'chromium', [0, 1.7]), lines(lab, 'boxes.pdf', 2, 'webkit', [1.2, 0]), lines(lab, 'mixed.pdf', 5, 'chromium', [0, 0.7, 1.1, 2.2, 0.5])]); }
export async function mixedSafariAndRotatedIpad(lab) { await Promise.all([lines(lab, 'mixed.pdf', 5, 'webkit', [0, 0.7, 1.1, 2.2, 0.5]), lines(lab, 'turned.pdf', 4, 'chromium', [0.9], { size: 'ipad' })]); }
[turnedChrome, turnedSafari, boxesAndMixed, mixedSafariAndRotatedIpad].forEach(f => { f.limit = 200000; });
/* What the printer gets, sheet by sheet. */
export async function thePrintedSheets(lab) {
  const kid = await lab.student(), wallOf = []; for (const [name, n] of [['mixed.pdf', 5], ['turned.pdf', 4], ['boxes.pdf', 2]]) {
    const { page } = await K.open(lab, kid, name, { pages: n }); await page.evaluate(() => { window.print = () => { window.__printed = true; }; }); await page.click('#wsMoreBtn').catch(() => {}); if (!await page.locator('#printBtn').isVisible()) await page.click('#wsMoreBtn'); await page.click('#printBtn'); await page.click('#printPlain'); await lab.until(page, () => window.__printed, null, 30000);
    const out = await page.pdf({ preferCSSPageSize: true, format: 'A4' }), pics = await page.evaluate(async b => { const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b), c => c.charCodeAt(0)) }).promise, r = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 0.5 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; r.push(c.toDataURL('image/jpeg', .7)); } return r; }, out.toString('base64'));
    lab.ok(name + ': one sheet for each page', pics.length === n, pics.length); pics.forEach((u, i) => wallOf.push([name + ' sheet ' + (i + 1), u])); K.quiet(lab, page); await page.context().close(); }
  await lab.shot((await lab.page({ user: null })), 'x'); await K.wall(lab, 'printed', wallOf, 180);
}
