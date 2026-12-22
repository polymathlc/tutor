import { KINDS, kindsPdf, see, sits, quiet, printing, sheets, hear, said, makePdf } from '../files-help.mjs';
import { pen } from '../look-kit.mjs';
import { mistake, openBook } from '../practice-help.mjs';
const KEYED = { scanVersion: 2, scanned: true, pages: [], rows: [] }, body = a => ({ annotations: a, hints: [], marking: { items: [] }, chat: [], key: KEYED });
/* One page of the worksheet is one sheet of paper, whatever its shape and however the printer is set. */
export async function onePageOneSheet(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid, size: 'laptop' }); await printing(page);
  const shapes = { 'A4': [{ w: 595, h: 842 }, { w: 595, h: 842 }], 'a phone scan (1:2.15)': [{ w: 400, h: 860 }, { w: 400, h: 860 }], 'legal paper': [{ w: 612, h: 1008 }, { w: 612, h: 1008 }], 'all landscape': [{ w: 842, h: 595 }, { w: 842, h: 595 }], 'a 16:9 photo scan': [{ w: 450, h: 800 }, { w: 450, h: 800 }] };
  for (const [k, p] of Object.entries(shapes)) {
    const id = await lab.worksheet(kid, { name: k, pdf: makePdf(p), pageCount: 2, body: body([]) }); await page.evaluate(() => loadWorksheets()); await lab.openWs(page, id); const n = {};
    for (const [way, o] of [['upright', {}], ['sideways', { landscape: true }]]) { await page.evaluate(() => { window.__printed = null; }); await page.click('#printBtn'); await page.click('#printPlain'); await lab.until(page, () => window.__printed, null, 20000); const s = await sheets(page, o); n[way] = s.n; if (way === 'upright' && k !== 'A4') await paperShot(lab, page, s.buf, k); }
    lab.ok(k + ': two pages, two sheets', n.upright === 2 && (k !== 'all landscape' || n.sideways === 2), n); await page.click('#backBtn'); await lab.until(page, () => view === 'home');
  }
  // the style that would do it
  await page.addStyleTag({ content: '@media print { .printPage { width: 100%; height: calc(100vh - 2px); object-fit: contain; } }' }); const id = await lab.worksheet(kid, { name: 'fixed', pdf: makePdf([{ w: 400, h: 860 }, { w: 842, h: 595 }, { w: 595, h: 842 }]), pageCount: 3, body: body([]) }); await page.evaluate(() => loadWorksheets()); await lab.openWs(page, id); const n = []; for (const o of [{}, { landscape: true }]) { await page.evaluate(() => { window.__printed = null; }); await page.click('#printBtn'); await page.click('#printPlain'); await lab.until(page, () => window.__printed, null, 20000); const s = await sheets(page, o); n.push(s.n); if (!o.landscape) await paperShot(lab, page, s.buf, 'with-the-style'); } lab.note('with height: calc(100vh - 2px) and object-fit: contain, three pages make', n);
  lab.note('pictures still in the page after printing', await page.evaluate(() => { const i = [...document.querySelectorAll('#printSheet img')]; return [i.length, Math.round(i.reduce((n, x) => n + x.src.length, 0) / 1000) + ' KB']; }));
  quiet(lab, page);
}
async function paperShot(lab, page, buf, name) {
  await page.evaluate(async b64 => { const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)) }).promise, box = document.createElement('div'); box.id = 'paperShow'; box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#667;display:flex;gap:12px;padding:12px;flex-wrap:wrap;align-items:flex-start'; for (let i = 1; i <= Math.min(6, d.numPages); i++) { const p = await d.getPage(i), v = p.getViewport({ scale: .45 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: x, viewport: v }).promise; box.append(c); } document.body.append(box); }, buf.toString('base64'));
  await lab.shot(page, 'paper-' + name); await page.evaluate(() => document.getElementById('paperShow').remove());
}
/* Print pressed again because nothing seems to happen. */
export async function printPressedTwice(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Long', pageCount: 12, body: body([]) }), page = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(page, id); await page.evaluate(() => { window.__counts = []; window.print = () => window.__counts.push([...document.querySelectorAll('#printSheet img')].map(i => i.alt.replace('Page ', '')).join()); });
  await page.click('#printBtn'); await page.click('#printPlain'); await lab.wait(350); await page.click('#printBtn'); await page.click('#printPlain'); await lab.until(page, () => window.__counts.length >= 2, null, 40000); const r = await page.evaluate(() => window.__counts); lab.ok('each print has every page once, in order', r.every(x => x === '1,2,3,4,5,6,7,8,9,10,11,12'), r); quiet(lab, page);
}
/* An upright paper with one wide page in it: is the first page whole when it opens? */
export async function oneWidePageInside(lab) {
  const pdf = makePdf([{ w: 595, h: 842, lines: ['1. The first question of the paper, which starts here at the left and goes on to the right.'] }, { w: 595, h: 842 }, { w: 842, h: 595, title: 'A wide page' }]);
  for (const size of ['ipad', 'phone', 'laptop']) {
    const kid = await lab.student(), id = await lab.worksheet(kid, { pdf, name: 'One wide page', body: body([]) }), page = await lab.page({ user: kid, size }); await lab.openWs(page, id); await page.evaluate(() => closeBuddy()); await lab.wait(700); await lab.shot(page, 'wide-inside-' + size);
    const r = await page.evaluate(() => { const a = document.getElementById('viewerArea').getBoundingClientRect(), b = pages[0].wrap.getBoundingClientRect(); return { left: Math.round(b.left - a.left), cut: Math.round(b.right - a.right), width: Math.round(b.width) }; }); lab.ok(size + ': page 1 is whole on the screen when the paper opens', r.left >= 0 && r.cut <= 0, r);
    await page.click('#fitBtn', { timeout: 3000 }).catch(() => lab.note(size, 'no Fit button in reach')); await lab.wait(300); const f = await page.evaluate(() => { const a = document.getElementById('viewerArea').getBoundingClientRect(), b = pages[0].wrap.getBoundingClientRect(); return [Math.round(b.left - a.left), Math.round(b.right - a.right)]; }); lab.ok(size + ': and after ⤢ Fit', f[0] >= 0 && f[1] <= 0, f); await page.context().close();
  }
}
/* A photo pasted onto pages that lie on their side or are turned: where it is on the screen is where the marking and the paper have it. */
async function aPhotoOnATurnedPage(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Kinds', pdf: kindsPdf(), pageCount: 9, body: body([]) }), page = await lab.page({ user: kid }); await lab.openWs(page, id); await hear(page);
  const pic = await lab.browser.newPage({ viewport: { width: 600, height: 300 } }); await pic.setContent('<body style="margin:0;background:#ff0000">'); const png = (await pic.screenshot()).toString('base64'); await pic.close();
  for (const n of [2, 4, 6, 8, 9]) {
    await page.evaluate(n => { const a = document.getElementById('viewerArea'); a.scrollTop += pages[n - 1].wrap.getBoundingClientRect().top - a.getBoundingClientRect().top - 10; }, n); await lab.wait(300);
    await page.evaluate(b => { const f = new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'photo.png', { type: 'image/png' }), d = new DataTransfer(); d.items.add(f); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, png); await lab.until(page, n => annotations.some(a => a.type === 'image' && a.page === n), n, 5000);
    const r = await page.evaluate(async n => { const a = annotations.filter(x => x.type === 'image' && x.page === n).pop(); if (!a) return null; await lab_wait(200); const img = pages[n - 1].svg.querySelector('[data-id="' + a.id + '"] img').getBoundingClientRect(), w = pages[n - 1].wrap.getBoundingClientRect(); const seen = [(img.left - w.left) / w.width, (img.top - w.top) / w.height, (img.right - w.left) / w.width, (img.bottom - w.top) / w.height]; const m = await markPagePicture(pages[n - 1]); const i = new Image(); i.src = 'data:image/jpeg;base64,' + m.data; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, b = [1, 1, 0, 0]; for (let y = 0; y < c.height; y += 2) for (let q = 0; q < c.width; q += 2) { const k = (y * c.width + q) * 4; if (d[k] > 200 && d[k + 1] < 70 && d[k + 2] < 70) { b[0] = Math.min(b[0], q / c.width); b[1] = Math.min(b[1], y / c.height); b[2] = Math.max(b[2], q / c.width); b[3] = Math.max(b[3], y / c.height); } } return { seen: seen.map(v => +v.toFixed(3)), marked: b.map(v => +v.toFixed(3)) }; async function lab_wait(ms) { return new Promise(r => setTimeout(r, ms)); } }, n);
    lab.ok(KINDS[n - 1][0] + ': the photo is in the same place for the marking', r && r.seen.every((v, i) => Math.abs(v - r.marked[i]) < .012), r);
  }
  await lab.shot(page, 'photo-on-page'); quiet(lab, page);
}

/* A practice sheet with everything on it a real book has: what comes out of the printer? */
async function thePracticeSheetOnPaper(lab) {
  const kid = await lab.student(); await mistake(lab, kid.uid, { id: 'a', number: '1' }); await mistake(lab, kid.uid, { id: 'b', number: '2', subject: 'science', question: '小明每天早上七点起床，然后去学校上课。为什么？', answer: '因为他要上学。', ago: 1 });
  await mistake(lab, kid.uid, { id: 'c', number: '3', pic: '<b>3.</b> The figure shows a rectangle.<div style="width:300px;height:900px;border:2px solid #000"></div>', ago: 2 }); await mistake(lab, kid.uid, { id: 'd', number: '4', type: 'mcq', question: 'Which is the largest number?', options: [{ label: '1', text: '12' }, { label: '2', text: '21' }], option: '2', answer: '(2) 21', ago: 3 }); await mistake(lab, kid.uid, { id: 'e', number: '5', question: ('A very long question with many words in it that goes on and on. ').repeat(60), ago: 4 });
  const page = await lab.page({ user: kid, size: 'laptop' }); await openBook(lab, page, 5); await page.evaluate(() => { window.print = () => { window.__printed = 1; }; }); await page.check('#mwsKey'); await page.locator('#mistTools button', { hasText: 'Worksheet from all' }).click(); lab.ok('it prints', await lab.until(page, () => window.__printed)); const s = await sheets(page); lab.note('sheets', s.n); await paperShot(lab, page, s.buf, 'practice'); quiet(lab, page);
}
/* The report of a marked paper, on paper. */
async function theReportOnPaper(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Marked', pageCount: 5, body: body([1, 2, 3, 4, 5].map(n => pen(n, 80, 200))) }), page = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(page, id); await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await lab.until(page, () => !marking.running && marking.items.length === 20, null, 40000);
  await page.evaluate(() => { window.print = () => { window.__printed = 1; }; openReport(); }); await lab.wait(400); await page.click('#repPrint'); const s = await sheets(page); lab.note('sheets', s.n); await paperShot(lab, page, s.buf, 'report'); quiet(lab, page);
}
/* The same ink test in Safari's engine, on four kinds of page. */
async function safariInk(lab) {
  const { strike } = await import('../files-help.mjs'); const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Kinds', pdf: kindsPdf(), pageCount: 9, body: body([]) }), page = await lab.page({ user: kid, engine: 'webkit' }); await lab.openWs(page, id);
  for (const n of [2, 4, 8, 9]) { await strike(lab, page, n); const pics = await page.evaluate(async n => { const p = pages[n - 1]; await ensurePageRaster(p); return { mark: (await markPagePicture(p)).data, print: await printPageData(p), whole: compositeJpeg(p, 1400) }; }, n); for (const [k, v] of Object.entries(pics)) { const r = await see(page, v); lab.ok('Safari, ' + KINDS[n - 1][0] + ', ' + k, sits(r), r); } }
  quiet(lab, page);
}
