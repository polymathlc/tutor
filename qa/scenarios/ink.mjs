import { KINDS, kindsPdf, see, sits, strike, quiet, printing, sheets, hear, said } from '../files-help.mjs';
/* Every kind of page: the ink is where it was written, on the screen, in the marking's picture, the hint's, the board's, on paper. */
export async function inkOnEveryKindOfPage(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid, size: 'ipadWide' }); await hear(page);
  await lab.upload(page, { pdf: kindsPdf(), name: 'Every kind' }); await lab.wsReady(page); await lab.until(page, () => !wsKey.scanPending, null, 30000); lab.note(await said(page));
  lab.ok('nine pages', await page.evaluate(() => pages.length) === 9 && await page.evaluate(() => studentPages().length) === 9, await page.evaluate(() => [pages.length, studentPages().length]));
  for (let n = 1; n <= KINDS.length; n++) { await strike(lab, page, n); if ([2, 3, 4, 9].includes(n)) await lab.shot(page, 'kind-' + n); }
  lab.ok('27 strokes', await page.evaluate(() => annotations.length) === 27, await page.evaluate(() => annotations.length));
  for (let n = 1; n <= KINDS.length; n++) {
    const pics = await page.evaluate(async n => { const p = pages[n - 1]; const mark = (await markPagePicture(p)).data; await ensurePageRaster(p); const hint = pageJpegForModel(p, 1400, .85, null), whole = compositeJpeg(p, 1400); const c = await wbRenderPage(p, true), board = c.toDataURL('image/jpeg', .9), print = await printPageData(p); return { mark, hint, whole, board, print }; }, n);
    for (const [k, v] of Object.entries(pics)) { const r = await see(page, v); lab.ok(KINDS[n - 1][0] + ', ' + k + ': ink in its boxes', k === 'hint' ? r.spots.every(s => s.ink) : sits(r), r); if (k === 'mark') { const w = KINDS[n - 1][1]; lab.ok(KINDS[n - 1][0] + ': the shape of the page is kept', Math.abs(r.w / r.h - w.w / w.h) < .01, [r.w, r.h]); } }
  }
  await page.evaluate(() => performSave(true)); await printing(page); await page.click('#printBtn'); await lab.shot(page, 'print-dialog'); await page.click('#printPlain'); await lab.until(page, () => window.__printed, null, 40000);
  const p = await sheets(page); lab.ok('nine pages on nine sheets, printed upright', p.n === 9, p.n); const q = await sheets(page, { landscape: true }); lab.ok('nine pages on nine sheets, printer set to landscape', q.n === 9, q.n); const l = await sheets(page, { format: 'Letter' }); lab.note('letter paper', l.n);
  quiet(lab, page);
}
inkOnEveryKindOfPage.limit = 200000;
/* The first page is upright and the next lies on its side: can all of it be seen? */
export async function mixedSizesFit(lab) {
  const { makePdf } = await import('../files-help.mjs'); const pdf = makePdf([{ w: 595, h: 842 }, { w: 842, h: 595, title: 'Landscape page' }, { w: 842, h: 1191, title: 'A3 page' }]);
  for (const size of ['ipad', 'phone', 'laptop']) {
    const kid = await lab.student(), id = await lab.worksheet(kid, { pdf, name: 'Mixed' }), page = await lab.page({ user: kid, size }); await lab.openWs(page, id); await page.evaluate(() => closeBuddy()); await lab.wait(300);
    await page.evaluate(() => { const a = document.getElementById('viewerArea'); a.scrollTop += pages[1].wrap.getBoundingClientRect().top - a.getBoundingClientRect().top - 40; }); await lab.wait(700); await lab.shot(page, 'mixed-' + size);
    const r = await page.evaluate(() => { const a = document.getElementById('viewerArea').getBoundingClientRect(); return pages.map(p => { const b = p.wrap.getBoundingClientRect(); return [Math.round(b.left - a.left), Math.round(a.right - b.right)]; }).concat([[document.getElementById('viewerArea').scrollWidth, Math.round(a.width)]]); });
    lab.ok(size + ': the wide pages are not cut off at the left where nothing can scroll', r.slice(0, 3).every(x => x[0] >= 0), r); lab.note(size, r);
    await page.context().close();
  }
}
