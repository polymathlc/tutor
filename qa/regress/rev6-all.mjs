/* The sixth round, joined: what moves the page is put right once, the first words count as writing, and a paper on its way has the line to itself. */
import { lesson } from '../talk-help.mjs';
import { tool, quiet } from '../view2-kit.mjs';
import { isHome, later } from '../page5-help.mjs';
const top = page => page.evaluate(() => Math.round(pages[0].svg.getBoundingClientRect().top));
const line = (page, on) => page.evaluate(v => { wsKey.scanPending = v; wsKey.scanUnsure = v ? [3] : []; wsKey.scanOpen = v; wsKey.scanHoldFrom = 1; wsKey.manualShown = []; applyKeyVisibility(); }, on);
/* An iPad standing up: the key check ends, the line above the pages goes, and 🔑 folds the toolbar in the same moment. The page was moved for the toolbar twice. */
export async function theKeyCheckAndTheToolbar(lab) {
  for (const engine of ['chromium', 'webkit']) for (const size of ['ipad', [768, 1024]]) {
    const { page } = await lesson(lab, 'tall', { size, start: false, extra: { touch: true, engine } }); await page.evaluate(() => closeBuddy()); await lab.wait(400); await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 300; }); await lab.wait(200);
    const [x, y] = await page.evaluate(() => { setTool('pen'); const r = pages[0].svg.getBoundingClientRect(); return [r.left + 90, r.top + r.height / 2]; }); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 4, y + 8, { steps: 2 }); await page.mouse.up();
    const was = await top(page); await line(page, true); await lab.wait(250); const a = await top(page); await line(page, false); await lab.wait(250); const b = await top(page); lab.ok(engine + ' ' + size + ': the page under her pen has not moved', Math.abs(a - was) <= 2 && Math.abs(b - was) <= 2, { was, a, b }); quiet(lab, page); await page.context().close();
  }
}
/* Her very first answer is typed, at the top of page 1: there is no undo step yet, and she is writing all the same. */
export async function theFirstWordsOfAll(lab) {
  for (const engine of ['chromium', 'webkit']) {
    const { page } = await lesson(lab, 'tall', { size: 'laptop', start: false, extra: { engine } }); await line(page, true); await lab.wait(200); await tool(page, '.toolBtn[data-tool="text"]'); const p = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + 90, r.top + r.height * .2]; }); await page.mouse.click(...p); await page.keyboard.type('72');
    const was = await top(page); lab.ok('(typing, at the top)', await page.evaluate(() => !!editingId && !undoStack.length && document.getElementById('viewerArea').scrollTop === 0)); await line(page, false); await lab.wait(200); lab.ok(engine + ': the box stays where she types', Math.abs(await top(page) - was) <= 1, [was, await top(page)]); await page.keyboard.type('/3'); lab.ok('…and goes on taking letters', await page.evaluate(() => { syncActiveTextEditValue(); return annotations.at(-1).text === '72/3'; })); quiet(lab, page); await page.context().close();
  }
}
/* She looked at her shelf for a minute and presses a paper on a slow line: all her papers with their ink are not read beside it. */
export async function aPaperOnItsWayHasTheLine(lab) {
  const kid = await lab.student(); for (const name of ['First', 'Second']) await lab.worksheet(kid, { name }); const page = await lab.page({ user: kid, size: 'ipadWide' }); await isHome(lab, page); await lab.until(page, () => !_listGoing); await later(page, 61000);
  await page.evaluate(() => { const old = readBodyRaw; readBodyRaw = async d => { await new Promise(r => setTimeout(r, 2500)); return old(d); }; }); const asked = await page.evaluate(() => _listRead.asked); await page.locator('#wsList .wsCard', { hasText: 'First' }).first().locator('button').first().click(); lab.ok('(it is on its way)', await lab.until(page, () => !!wsOpening)); await lab.wait(1300);
  lab.ok('the shelf is not read beside it', await page.evaluate(n => _listRead.asked === n && !!wsOpening, asked)); await lab.wsReady(page); quiet(lab, page);
}
theKeyCheckAndTheToolbar.limit = 120000;
