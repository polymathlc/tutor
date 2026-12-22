import { open, S, tool, tapAt, clean, at } from '../w.mjs';
// Typing, tap a colour, go on typing (iPad: a tap on a button does not close the box).
export async function colourWhileTyping(lab) {
  for (const engine of ['chromium', 'webkit']) for (const how of ['tap', 'click', 'tapNoBlur']) {
    const { page } = await open(lab, { engine, size: 'ipad' }); await page.evaluate(() => closeBuddy()); await tool(page, 'text'); await tapAt(page, 1, 80, 160); await page.keyboard.type('72 / 3 = ');
    // iPad Safari keeps the caret in the box when a button is tapped; desktop engines take it away on mousedown. The third way keeps it.
    if (how === 'tapNoBlur') await page.evaluate(() => document.querySelectorAll('.swatch,.toolBtn').forEach(b => b.addEventListener('mousedown', e => e.preventDefault())));
    if (how === 'click') await page.click('.swatch >> nth=1'); else await page.tap('.swatch >> nth=1');
    const mid = await page.evaluate(() => ({ editing: !!editingId, focus: document.activeElement.className })); await page.keyboard.type('24', { delay: 40 }); await page.keyboard.press('Escape'); const a = await page.evaluate(() => annotations.map(x => [x.text, x.color]));
    lab.note(engine, how, mid, a); if (mid.editing) lab.ok('a colour picked while typing does not send the next letters to the front (' + engine + ', ' + how + ')', a[0]?.[0] === '72 / 3 = 24', a); clean(lab, page); await page.close();
  }
}
