import { makePdf, scan, quiet, biggest, hear, said } from '../files-help.mjs';
/* A 60-page scan, read from beginning to end: what does the tab hold on to? */
export async function sixtyScannedPages(lab) {
  const jpeg = await scan(lab), pdf = makePdf(Array.from({ length: 60 }, () => ({ w: 595, h: 842, jpeg, jw: 1240, jh: 1754 }))); lab.note('file MB', (pdf.length / 1e6).toFixed(1));
  const kid = await lab.student(), id = await lab.worksheet(kid, { pdf, pageCount: 60, name: 'Sixty scans' }), page = await lab.page({ user: kid, size: 'ipad' });
  await lab.until(page, i => worksheets.some(w => w.id === i), id); const t0 = Date.now(); await lab.openWs(page, id); lab.note('opened in ms', Date.now() - t0); await page.evaluate(() => closeBuddy());
  // every decoded picture pdf.js keeps for a page, counted as it comes and goes
  await page.evaluate(() => { window.__held = new Map(); const proto = Object.getPrototypeOf(pages[0].page.objs), res = proto.resolve, clr = proto.clear; proto.resolve = function (id, d) { if (d && d.width && (d.bitmap || d.data)) { const m = window.__held.get(this) || {}; m[id] = d.width * d.height * 4; window.__held.set(this, m); } return res.apply(this, arguments); }; proto.clear = function () { window.__held.delete(this); return clr.apply(this, arguments); }; window.__mb = () => { let n = 0; window.__held.forEach(m => Object.values(m).forEach(v => n += v)); return Math.round(n / 1e6); }; window.__cv = () => Math.round([...document.querySelectorAll('canvas')].reduce((n, c) => n + c.width * c.height * 4, 0) / 1e6); });
  const before = biggest(), rows = []; for (let n = 1; n <= 60; n++) { await page.evaluate(n => { const a = document.getElementById('viewerArea'); a.scrollTop += pages[n - 1].wrap.getBoundingClientRect().top - a.getBoundingClientRect().top; }, n); await lab.until(page, n => pages[n - 1].canvas.width > 20 && !pages[n - 1].renderTask, n, 9000); if (n % 15 === 0) rows.push([n, await page.evaluate(() => [window.__mb(), window.__cv()]), biggest()]); }
  await lab.wait(6000); const end = await page.evaluate(() => [window.__mb(), window.__cv()]), after = biggest(); lab.note('page, [decoded MB, canvas MB], renderer RSS MB', rows, 'at rest', end, 'RSS before/after', before, after);
  await lab.shot(page, 'sixty'); lab.ok('canvases are given back', end[1] < 120, end); lab.ok('the pictures inside pages that are out of sight are given back too', end[0] < 150, end);
  await page.evaluate(() => pages.forEach(p => p.page.cleanup())); await lab.wait(1500); lab.note('after page.cleanup() on every page', await page.evaluate(() => window.__mb()), 'RSS', biggest()); quiet(lab, page);
}
sixtyScannedPages.limit = 200000;
/* Ten papers opened one after another: is the last one's reader put away when the next opens? */
export async function tenPapersOneReader(lab) {
  const kid = await lab.student(), ids = []; for (let i = 0; i < 8; i++) ids.push(await lab.worksheet(kid, { name: 'Paper ' + i, pageCount: 2 }));
  const page = await lab.page({ user: kid }); const w = []; for (const id of ids) { await lab.openWs(page, id); w.push(page.workers().length); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); } await lab.wait(1500);
  lab.note('workers after each paper', w); lab.ok('one or two PDF readers are running, not one for every paper opened', page.workers().length <= 2, page.workers().length); quiet(lab, page);
}
/* A PDF dragged out of a folder onto the app. */
export async function aPdfDroppedOnTheApp(lab) {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'); const file = path.join(os.tmpdir(), 'Dropped paper.pdf'); fs.writeFileSync(file, makePdf([{ w: 595, h: 842 }]));
  const kid = await lab.student(), page = await lab.page({ user: kid, size: 'laptop' }), id = await lab.worksheet(kid, { name: 'Open paper' }), cdp = await page.context().newCDPSession(page); await hear(page); await page.evaluate(() => { window.__alive = 1; });
  const drop = async (x, y) => { const data = { items: [], files: [file], dragOperationsMask: 1 }; for (const type of ['dragEnter', 'dragOver', 'drop']) { await cdp.send('Input.dispatchDragEvent', { type, x, y, data }).catch(e => lab.note(type, e.message)); await lab.wait(150); } await lab.wait(1500); };
  let r = {}; await drop(600, 400); r.home = await page.evaluate(() => ({ alive: !!window.__alive, url: location.href, view: typeof view === 'undefined' ? '' : view, n: typeof worksheets === 'undefined' ? -1 : worksheets.length })).catch(e => e.message); lab.note('on the home screen', r.home, page.url(), page.context().pages().length, await said(page).catch(() => '')); await lab.shot(page, 'drop-home');
  const alive = page.url().startsWith(lab.site); lab.ok('dropped on the shelf: the app is still there', alive, page.url()); if (!alive) { await page.goto(lab.site + '/index.html'); await lab.signIn(page); await hear(page); }
  await page.evaluate(() => loadWorksheets()); await lab.openWs(page, id); await drop(500, 500); lab.note('on the open page', page.url(), page.context().pages().length, await said(page).catch(() => '')); await lab.shot(page, 'drop-page');
}
