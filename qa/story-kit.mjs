/* Mei Lin's week: small helpers for qa/scenarios/story*.mjs */
export function diary(lab, page, tag) {
  const d = { page, fails: [], n: 0 };
  d.step = async (name, fn, shot = true) => {
    const t = Date.now();
    try { const v = await fn(); lab.note('[' + tag + '] ' + name + ' (' + (Date.now() - t) + ' ms)' + (v !== undefined ? ' → ' + (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 900) : '')); if (shot) await lab.shot(d.page, tag + '-' + String(++d.n).padStart(2, '0') + '-' + name.slice(0, 26)); return v; }
    catch (e) { d.fails.push(name); lab.ok('STEP ' + tag + ' ' + name, false, String(e.message).split('\n').slice(0, 4).join(' | ')); await lab.shot(d.page, tag + '-' + String(++d.n).padStart(2, '0') + '-STUCK-' + name.slice(0, 20)); }
  };
  return d;
}
export const spy = page => page.evaluate(() => { if (window.__said) return; window.__said = []; const t0 = toast; window.toast = toast = (m, n) => { window.__said.push(String(m)); return t0(m, n); }; });
export const said = page => page.evaluate(() => { const s = window.__said || []; window.__said = []; return s; });
export const seen = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].filter(n => n.checkVisibility()).map(n => n.innerText.trim().replace(/\s+/g, ' ')).join(' ¦ '), sel);
export const spot = (page, n, x, y) => page.evaluate(([i, xx, yy]) => { const a = document.getElementById('viewerArea'), r0 = pages[i - 1].svg.getBoundingClientRect(), v = a.getBoundingClientRect(); a.scrollTop += r0.top + yy * r0.height / pages[i - 1].baseH - v.top - v.height / 3; const r = pages[i - 1].svg.getBoundingClientRect(), k = r.width / pages[i - 1].baseW; return [r.left + xx * k, r.top + yy * k, k]; }, [n, x, y]);
export const drag = async (page, n, a, b) => { const [x, y, k] = await spot(page, n, a[0], a[1]); await page.waitForTimeout(150); const [x1, y1] = await spot(page, n, a[0], a[1]); await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x1 + (b[0] - a[0]) * k, y1 + (b[1] - a[1]) * k, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150); };
export const tapAt = async (page, n, x, y) => { await spot(page, n, x, y); await page.waitForTimeout(150); const [a, b] = await spot(page, n, x, y); await page.touchscreen.tap(a, b); };
export const press = (page, words, root = '') => page.locator(root + ' button:visible', { hasText: words }).first().click({ timeout: 6000 });
export const PAPER = [
  '<h2>P5 Mathematics &mdash; Whole Numbers Practice</h2><p>Name: ____________________ &nbsp; Class: ________</p><p style="margin:26px 0 130px"><b>1)</b> 3 equal groups contain 72 beads. How many beads are in each group? <span style="float:right">(2)</span></p><p style="margin:26px 0 130px"><b>2)</b> A baker packs 144 buns equally into 6 boxes. How many buns are in each box? <span style="float:right">(2)</span></p><p style="margin:26px 0 60px"><b>3)</b> Mei has 4 times as many stickers as Ali. They have 95 stickers altogether. How many stickers does Mei have? <span style="float:right">(3)</span></p>',
  '<h2>Page 2</h2><p style="margin:26px 0 130px"><b>4)</b> 5 pens cost $12.50. What is the cost of 8 pens? <span style="float:right">(3)</span></p><p style="margin:26px 0 130px"><b>5)</b> Find the value of 48 &minus; 6 &times; 5 + 2. <span style="float:right">(2)</span></p><p style="margin:26px 0 60px"><b>6)</b> Round 47 652 to the nearest hundred. <span style="float:right">(1)</span></p>',
  '<h2>Page 3</h2><p style="margin:26px 0 130px"><b>7)</b> A tank is 2/5 full. It holds 60 litres when full. How much water is in it? <span style="float:right">(2)</span></p><p style="margin:26px 0 130px"><b>8)</b> Arrange 0.45, 0.405 and 0.54 from the smallest. <span style="float:right">(2)</span></p>'];
export const SCI = ['<h2>P5 Science &mdash; The Water Cycle</h2><p style="margin:26px 0 150px"><b>1)</b> Water droplets formed on the outside of a cold can. Explain how they formed. <span style="float:right">(2)</span></p><p style="margin:26px 0 150px"><b>2)</b> Name the process when a puddle dries up on a hot day. <span style="float:right">(1)</span></p>', '<h2>Page 2</h2><p style="margin:26px 0 150px"><b>3)</b> State two things that make water evaporate faster. <span style="float:right">(2)</span></p>'];
