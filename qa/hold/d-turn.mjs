import { open, stored, count, at, drag, tapAt, tool, S, clean, settle, scrollTo, pen, body } from '../w.mjs';
// Where a point of ink sits, against the printed words under it, on the screen.
const inkSpot = page => page.evaluate(() => { const p = pages[0], c = p.canvas.getBoundingClientRect(), s = p.svg.querySelector('g[data-id] path').getBoundingClientRect(); return { x: (s.left - c.left) / c.width, y: (s.top - c.top) / c.height, blank: !p.canvas.width, ratio: +(p.canvas.width / c.width).toFixed(2) }; });
const seen = page => page.evaluate(() => { const a = document.getElementById('viewerArea').getBoundingClientRect(), mid = a.top + a.height / 2; for (const p of pages) { const r = p.wrap.getBoundingClientRect(); if (r.top <= mid && r.bottom >= mid) return { page: p.num, y: Math.round((mid - r.top) / r.height * p.baseH) }; } return null; });
export async function zoomAndTurn(lab) {
  const { page } = await open(lab, { pages: 10, size: 'ipad', annotations: [pen(1, 100, 100), pen(7, 100, 300)] }); await page.click('#buddyClose'); await lab.wait(400);
  const a = await inkSpot(page); for (const s of ['#zoomInBtn', '#zoomInBtn', '#zoomInBtn', '#zoomOutBtn', '#fitBtn']) { await page.click(s); await lab.wait(350); const b = await inkSpot(page); if (Math.abs(a.x - b.x) > .002 || Math.abs(a.y - b.y) > .002 || b.blank) lab.ok('ink stays on its spot after ' + s, false, [a, b]); } lab.note('spot', a, await inkSpot(page));
  await page.locator('#zoomInBtn').hover(); await page.mouse.down(); await lab.wait(1500); await page.mouse.up(); lab.note('held +', await S(page)); await lab.shot(page, 'zoomed'); await page.click('#fitBtn'); await lab.wait(300);
  await scrollTo(page, 7, 300); await lab.wait(300); const before = await seen(page); for (const [w, h] of [[1180, 820], [820, 1180]]) { await page.setViewportSize({ width: w, height: h }); await lab.wait(900); const now = await seen(page); lab.note('turned to ' + w, before, now, 'zoom', (await S(page)).scale); lab.ok('turning the iPad keeps the same part of the paper on screen (' + w + ')', now && now.page === before.page && Math.abs(now.y - before.y) < 250, { before, now }); }
  await lab.shot(page, 'after-turning'); clean(lab, page);
}
export async function panelAndPage(lab) {
  const { page } = await open(lab, { size: 'ipadWide' }); await page.click('#buddyClose'); await lab.wait(400); const fits = () => page.evaluate(() => { const a = document.getElementById('viewerArea'); return { page: Math.round(pages[0].wrap.offsetWidth), room: a.clientWidth, over: a.scrollWidth - a.clientWidth }; });
  lab.note('panel shut', await fits()); await lab.shot(page, 'panel-shut'); await page.click('#fitBtn'); await lab.wait(300); lab.note('fit', await fits()); await page.click('#buddyFab').catch(() => {}); await lab.wait(500); const f = await fits(); await lab.shot(page, 'panel-open-again'); lab.ok('a fitted page still fits when the helper panel is opened', f.over <= 0, f); clean(lab, page);
}
