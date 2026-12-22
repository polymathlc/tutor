import { quiet, hear, said, makePdf, kindsPdf, see } from '../files-help.mjs';
import { newBoard, line, saved, closeBoard } from '../practice-help.mjs';
const KEYED = { scanVersion: 2, scanned: true, pages: [], rows: [] }, body = a => ({ annotations: a, hints: [], marking: { items: [] }, chat: [], key: KEYED });
/* Saved as a picture: what is it called, and is everything in it where it was drawn? */
export async function aBoardSavedAsAPicture(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await newBoard(lab, page); await line(page, 120); await line(page, 300, 500); await saved(lab, page);
  const go = async t => { await page.fill('#wbTitle', t); await page.press('#wbTitle', 'Enter'); await lab.wait(200); const [d] = await Promise.all([page.waitForEvent('download', { timeout: 9000 }), page.locator('.wbBar button', { hasText: 'Save picture' }).click()]); return [d.suggestedFilename(), (await import('node:fs')).readFileSync(await d.path())]; };
  for (const t of ['Fractions homework', '分数练习', '🐼', 'a/b\\c:d']) { const [n, b] = await go(t); lab.ok('"' + t + '" has a name of its own', /^[^.].*\.png$/.test(n), n); lab.note(t, '→', n, b.length); }
  await lab.shot(page, 'board'); quiet(lab, page);
}
/* A box dragged round a question on a page that is turned, onto a board, ink and all. */
async function cutFromATurnedPage(lab) {
  const st = (p, x, y) => ({ id: 's' + p + x, page: p, type: 'pen', color: '#ff0000', width: 3, points: [{ x: x - 15, y: y - 5 }, { x, y }, { x: x + 15, y: y + 5 }] });
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Kinds', pdf: kindsPdf(), pageCount: 9, body: body([st(4, .25 * 595, .2 * 842), st(8, .25 * 500, .2 * 700)]) }), page = await lab.page({ user: kid }); await lab.openWs(page, id); await hear(page);
  for (const n of [4, 8]) {
    await page.evaluate(n => { const a = document.getElementById('viewerArea'); a.scrollTop += pages[n - 1].wrap.getBoundingClientRect().top - a.getBoundingClientRect().top + 40; }, n); await lab.wait(500); await page.click('#wsBoardBtn'); const r = await page.evaluate(n => { const b = pages[n - 1].wrap.getBoundingClientRect(); return [b.left + .25 * b.width, b.top + .2 * b.height, b.width]; }, n);
    await page.mouse.move(r[0] - .12 * r[2], r[1] - .1 * r[2]); await page.mouse.down(); await page.mouse.move(r[0] + .12 * r[2], r[1] + .1 * r[2], { steps: 6 }); if (n === 4) await lab.shot(page, 'snip-turned'); await page.mouse.up(); await lab.until(page, () => document.querySelector('.modalBack.open'), null, 5000); await lab.wait(300); if (n === 4) await lab.shot(page, 'snip-choose');
    const pic = await page.evaluate(async () => { const i = document.querySelector('.modalBack.open img'); return i ? i.src : ''; }); lab.note('picture shown', pic.slice(0, 30)); await page.keyboard.press('Escape'); await lab.wait(300);
    const cut = await page.evaluate(async ([n, r]) => { const parts = [{ page: pages[n - 1], x0: .13 * pages[n - 1].baseW, y0: .1 * pages[n - 1].baseH, x1: .37 * pages[n - 1].baseW, y1: .3 * pages[n - 1].baseH }]; return (await wbCapture(parts, true, wsEpoch)).src; }, [n, r]);
    const mid = await page.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; const g = [0, 0, 0], r = [0, 0, 0]; for (let y = 0; y < c.height; y++) for (let q = 0; q < c.width; q++) { const k = (y * c.width + q) * 4; if (d[k + 1] > d[k] + 60 && d[k + 1] > d[k + 2] + 60) { g[0] += q; g[1] += y; g[2]++; } else if (d[k] > d[k + 1] + 70 && d[k] > d[k + 2] + 70) { r[0] += q; r[1] += y; r[2]++; } } return [[g[0] / g[2] / c.width, g[1] / g[2] / c.height], [r[0] / r[2] / c.width, r[1] / r[2] / c.height]]; }, cut); lab.ok('page ' + n + ': the ink is in its box on the board', Math.abs(mid[0][0] - mid[1][0]) < .03 && Math.abs(mid[0][1] - mid[1][1]) < .03, mid);
  }
  quiet(lab, page);
}
/* Papers of scanned pages opened one after another: what does the tab weigh? */
async function sixScannedPapersInARow(lab) {
  const { scan, biggest } = await import('../files-help.mjs'); const jpeg = await scan(lab), pdf = makePdf(Array.from({ length: 10 }, () => ({ w: 595, h: 842, jpeg, jw: 1240, jh: 1754 }))), kid = await lab.student(), ids = []; for (let i = 0; i < 6; i++) ids.push(await lab.worksheet(kid, { name: 'Scan ' + i, pdf, pageCount: 10, body: body([]) }));
  const page = await lab.page({ user: kid, size: 'ipad' }), row = []; for (const id of ids) { await lab.openWs(page, id); for (let n = 1; n <= 10; n++) { await page.evaluate(n => { const a = document.getElementById('viewerArea'); a.scrollTop += pages[n - 1].wrap.getBoundingClientRect().top - a.getBoundingClientRect().top; }, n); await lab.until(page, n => pages[n - 1].canvas.width > 20 && !pages[n - 1].renderTask, n, 9000); } row.push([page.workers().length, biggest()]); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); }
  lab.note('[workers, renderer MB] after each paper', row); lab.ok('the readers of closed papers are gone', page.workers().length <= 2, page.workers().length); quiet(lab, page);
}

/* An iPhone photo (HEIC) that this browser cannot show, and a picture that is broken: on the page and on a board. */
export async function photosThatCannotBeShown(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { pageCount: 1, body: body([]) }), page = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(page, id); await hear(page);
  for (const [name, type] of [['IMG_0123.HEIC', 'image/heic'], ['broken.png', 'image/png']]) {
    await page.evaluate(([name, type]) => { const f = new File([new Uint8Array(2000)], name, { type }), d = new DataTransfer(); d.items.add(f); const a = document.getElementById('viewerArea'), r = a.getBoundingClientRect(); for (const t of ['dragover', 'drop']) a.dispatchEvent(new DragEvent(t, { dataTransfer: d, bubbles: true, cancelable: true, clientX: r.left + 200, clientY: r.top + 200 })); }, [name, type]); await lab.wait(1200); const n = await page.evaluate(() => annotations.length); const words = await said(page); lab.ok(name + ': no empty box is left on the page, and it says why', n === 0 && /could not|cannot/i.test(words), [n, words]); await lab.shot(page, 'pic-' + name); await page.evaluate(() => { annotations = []; renderAllOverlays(); });
  }
  await page.evaluate(() => performSave(true)); await page.click('#backBtn'); await newBoard(lab, page); await said(page); await page.locator('.wbHost input[type=file]').setInputFiles({ name: 'IMG_0123.HEIC', mimeType: 'image/heic', buffer: Buffer.alloc(2000) }); await lab.wait(1500); const w = await said(page); lab.ok('the board says it could not take the photo', /could not|cannot|picture/i.test(w), [w, await page.evaluate(() => wb.inst.board().items.length)]); quiet(lab, page);
}
