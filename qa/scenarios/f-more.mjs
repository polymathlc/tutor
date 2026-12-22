import { open, stored, count, at, drag, tapAt, tool, S, clean, settle, scrollTo, pen, slowAck } from '../w.mjs';
const area = page => page.evaluate(() => Math.round(document.getElementById('viewerArea').getBoundingClientRect().top));
// Does the page move under the pencil when the Save button changes its words?
export async function pageJumpsWhenItSaves(lab) {
  for (const [size, shut] of [['ipadWide', false], ['ipadWide', true], ['ipad', true], ['laptop', false], [[1024, 768], false], [[1280, 800], false]]) {
    const { page } = await open(lab, { size }); if (shut) { await page.evaluate(() => closeBuddy()); await lab.wait(300); }
    const tops = {}; const look = async () => { const l = await page.evaluate(() => document.getElementById('saveBtn').textContent); tops[l] = await area(page); }; await look();
    await drag(page, 1, [[80, 160], [200, 170]]); await look();
    // a long slow stroke across the moment it saves
    const [x, y] = await at(page, 1, 80, 260); await page.mouse.move(x, y); await page.mouse.down(); const t = Date.now(); let i = 0; while (Date.now() - t < 4200) { i++; await page.mouse.move(x + i * 1.5, y); await look(); await lab.wait(35); } await page.mouse.up(); await look();
    const jag = await page.evaluate(() => { const p = annotations.at(-1).points; let m = 0; for (let i = 1; i < p.length; i++) m = Math.max(m, Math.abs(p[i].y - p[i - 1].y)); return Math.round(m); });
    lab.ok('a level line stays level while the page saves (' + size + (shut ? ', panel shut' : '') + ')', jag <= 1, { jumpInPageUnits: jag, topOfPageByButton: tops }); if (jag > 1) await lab.shot(page, 'jag-' + size); lab.ok('the page does not move when the button changes', new Set(Object.values(tops)).size === 1, tops); await page.close();
  }
}
pageJumpsWhenItSaves.limit = 200000;
// Typing with the caret in the middle of the words when the page is redrawn (a hint, a mark, an undo elsewhere).
async function caret(lab, engine) {
  const { page } = await open(lab, { engine }); await tool(page, 'text'); await tapAt(page, 1, 80, 160); await page.keyboard.type('72 / 3 = '); await page.evaluate(() => renderAllOverlays()); await lab.wait(100); await page.keyboard.type('24', { delay: 50 }); await page.keyboard.press('Escape');
  lab.ok('words typed after the page is redrawn go on the end (' + (engine || 'chromium') + ')', (await page.evaluate(() => annotations[0]?.text)) === '72 / 3 = 24', await page.evaluate(() => annotations.map(a => a.text)));
  // the way a pupil meets it: a hint is on its way, they start typing
  await tool(page, 'hint'); await tapAt(page, 1, 200, 110); await tool(page, 'text'); await tapAt(page, 1, 80, 420); const say = 'There are seventy two beads in three equal groups'; await page.keyboard.type(say, { delay: 70 }); await lab.wait(400); lab.note('hints', await page.evaluate(() => hints.map(h => [h.pending, h.rungs && h.rungs.length]))); await page.keyboard.press('Escape'); const got = await page.evaluate(() => annotations.at(-1)?.text);
  lab.ok('typing while a hint arrives keeps every letter in order (' + (engine || 'chromium') + ')', got === say, got); await lab.shot(page, 'typed-with-hint'); clean(lab, page);
}
export const caretChromium = lab => caret(lab);
export async function selectWithAFinger(lab) {
  const { page } = await open(lab, { size: 'ipad', annotations: [pen(1, 100, 300, 100, 'keep')] }); await page.evaluate(() => closeBuddy()); await tool(page, 'select'); await lab.wait(400); const c = await page.context().newCDPSession(page), T = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p }); const g = () => page.evaluate(() => annotations[0].points[0]); const g0 = await g(); const [p, q] = await at(page, 1, g0.x + 4.35, 303); await T('touchStart', [{ x: p, y: q }]); lab.note('selected', await page.evaluate(() => [selectedId, !!moving])); for (let i = 1; i <= 10; i++) await T('touchMove', [{ x: p + i * 6, y: q - i * 8 }]); await T('touchEnd', []); await lab.wait(200); const g1 = await g(); lab.ok('a finger drags ink with the select tool', Math.abs(g1.x - g0.x) > 30, { g0, g1 }); await lab.shot(page, 'finger-drag'); clean(lab, page);
}
export async function zoomedInk(lab) {
  const { page } = await open(lab, { size: 'ipad' }); await page.evaluate(() => closeBuddy()); for (let i = 0; i < 5; i++) { await page.click('#zoomInBtn'); await lab.wait(150); } await page.evaluate(() => { const a = document.getElementById('viewerArea'), r = pages[0].svg.getBoundingClientRect(), k = r.width / pages[0].baseW; a.scrollTop = 200 * k - 200; a.scrollLeft = 200 * k - 300; }); await lab.wait(400); await drag(page, 1, [[200, 220], [240, 225]]); const q = await page.evaluate(() => annotations[0]?.points[0]); lab.ok('ink drawn zoomed in lands under the pen', q && Math.abs(q.x - 200) < 1 && Math.abs(q.y - 220) < 1, q || await S(page)); await lab.shot(page, 'zoomed-ink');
  // undo in the middle of a stroke
  const [x, y] = await at(page, 1, 200, 260); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y, { steps: 4 }); await page.keyboard.press('Control+z'); await page.mouse.move(x + 90, y, { steps: 4 }); await page.mouse.up(); lab.note('undo in mid-stroke', await S(page)); await drag(page, 1, [[200, 280], [240, 285]]); lab.ok('writing goes on after it', (await S(page)).n >= 1, await S(page)); clean(lab, page);
}
const printed = page => page.evaluate(() => { window.__printed = null; window.print = () => { window.__printed = [...document.querySelectorAll('#printSheet img')].map(i => { const c = document.createElement('canvas'); c.width = 119; c.height = 168; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 119, 168); const d = x.getImageData(20, 58, 60, 10).data; let m = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 200) m++; return { w: i.naturalWidth, h: i.naturalHeight, inkInBlankSpace: m, src: i.src }; }); }; });
export async function printSharpness(lab) {
  for (const [name, o] of [['phone (3x screen)', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true }], ['laptop', { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }], ['iPad (2x)', { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true }]]) {
    const context = await lab.browser.newContext(o); const { page } = await open(lab, { context, annotations: [pen(1, 120, 310, 200)] }); await printed(page); await page.evaluate(() => printWorksheet(false)); await lab.until(page, () => window.__printed); const p = (await page.evaluate(() => window.__printed))[0]; lab.ok(name + ': an A4 print is at least 120 dots an inch', p.h >= 1400, { px: [p.w, p.h], dpi: Math.round(p.h / 11.7) }); const v = await lab.browser.newPage({ viewport: { width: 900, height: 260 } }); await v.setContent(`<body style="margin:0"><img src="${p.src}" width=1240>`); await lab.shot(v, 'print-' + name, { quality: 70 }); await v.close();
    if (name === 'laptop') { await page.click('#inkToggleBtn'); await lab.wait(200); await printed(page); await page.click('#printBtn'); await page.click('#printPlain'); await lab.until(page, () => window.__printed); const q = (await page.evaluate(() => window.__printed))[0]; lab.ok('with Workings off, the print has no workings', q.inkInBlankSpace === 0, { withWorkings: p.inkInBlankSpace, off: q.inkInBlankSpace }); } await context.close();
  }
}
export async function writeAndReloadAtOnce(lab) {
  const { page, id } = await open(lab); await drag(page, 1, [[80, 160], [200, 170]]); const said = []; page.on('dialog', d => { said.push(d.type() + ': ' + d.message().slice(0, 90)); d.accept(); }); await page.reload(); await lab.signIn(page); await lab.until(page, i => worksheets.some(w => w.id === i), id); await lab.openWs(page, id); await lab.wait(1500); lab.ok('a stroke written just before a reload is still there', (await S(page)).n === 1, { n: (await S(page)).n, said }); lab.note('dialogs', said); clean(lab, page);
}
export async function reopenAtOnce(lab) {
  const { page, id } = await open(lab); await drag(page, 1, [[60, 60], [180, 70]]); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await page.evaluate(i => { openWorksheet(i).catch(() => {}); }, id); await lab.until(page, () => view === 'ws'); await lab.wait(1500); lab.ok('opened again at once, the last stroke is there', (await S(page)).n === 1, await S(page)); clean(lab, page);
}
