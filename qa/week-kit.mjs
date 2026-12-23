/* Shared by qa/scenarios/week-*.mjs: Mei, Primary 4, on an iPad in Safari's engine. Not a scenario file. */
export { quiet, poll, book, mistake, btn } from './practice-help.mjs';
export { tool, free, box } from './view2-kit.mjs';
/* Playwright's Safari has no finger of its own that can be dragged: the page is given the events an iPad gives it. */
export const hands = () => { const s = Element.prototype.setPointerCapture; Element.prototype.setPointerCapture = function (i) { try { s.call(this, i); } catch { /* a made-up pointer */ } }; };
export async function drag(page, kind, n, pts) {
  await page.evaluate(([i, y]) => { const a = document.getElementById('viewerArea'), v = a.getBoundingClientRect(), r = pages[i - 1].svg.getBoundingClientRect(); a.scrollTop += r.top + y * r.height / pages[i - 1].baseH - v.top - v.height / 3; }, [n, pts[0][1]]); await page.waitForTimeout(150);
  await page.evaluate(async ([k, i, ps]) => {
    const svg = pages[i - 1].svg, id = 40 + Math.floor(Math.random() * 1000), r0 = svg.getBoundingClientRect(), s = r0.width / pages[i - 1].baseW, all = [];
    ps.forEach((p, j) => { if (!j) return all.push(p); const q = ps[j - 1]; for (let t = 1; t <= 8; t++) all.push([q[0] + (p[0] - q[0]) * t / 8, q[1] + (p[1] - q[1]) * t / 8]); });
    let on = svg; const fire = (type, p, up) => { const o = { pointerId: id, pointerType: k, isPrimary: true, bubbles: true, cancelable: true, composed: true, button: type === 'pointermove' ? -1 : 0, buttons: up ? 0 : 1, pressure: up ? 0 : .5, width: k === 'pen' ? 1 : 22, height: k === 'pen' ? 1 : 22, clientX: r0.left + p[0] * s, clientY: r0.top + p[1] * s }; on.dispatchEvent(new PointerEvent(type, o)); };
    on = document.elementFromPoint(r0.left + ps[0][0] * s, r0.top + ps[0][1] * s) || svg; fire('pointerdown', all[0]); for (const p of all.slice(1)) { fire('pointermove', p); await new Promise(r => setTimeout(r, 8)); } fire('pointerup', all.at(-1), true);
  }, [kind, n, pts]); await page.waitForTimeout(150);
}
export const tapPage = async (page, n, x, y) => { const p = await page.evaluate(([i, yy]) => { const a = document.getElementById('viewerArea'), v = a.getBoundingClientRect(); let r = pages[i - 1].svg.getBoundingClientRect(); a.scrollTop += r.top + yy * r.height / pages[i - 1].baseH - v.top - v.height / 3; r = pages[i - 1].svg.getBoundingClientRect(); return { l: r.left, t: r.top, k: r.width / pages[i - 1].baseW }; }, [n, y]); await page.waitForTimeout(150); await page.touchscreen.tap(p.l + x * p.k, p.t + y * p.k); };
export const toastNow = page => page.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; });
export const said = (lab, page) => page.evaluate(() => { window.__said = []; const t0 = toast; window.toast = toast = (m, n) => { window.__said.push(String(m)); return t0(m, n); }; });
export const heard = page => page.evaluate(() => window.__said.splice(0));
/* What is on the screen, in words. */
export const read = async (lab, page, sel, name = sel) => lab.note(name + ': ' + String(await lab.text(page, sel)).replace(/\s*\n\s*/g, ' / ').slice(0, 1800));
export const P4 = [
  '<h2>P4 Mathematics Practice 1 &nbsp; Whole Numbers</h2><p>Name: ____________ &nbsp; Class: P4</p>' + ['Which is the largest number? &nbsp; (1) 4209 &nbsp; (2) 4290 &nbsp; (3) 4029 &nbsp; (4) 4092 &nbsp; ( &nbsp; )', 'Find the value of 72 &divide; 3.', '3 equal groups contain 72 beads. How many beads are in each group?', 'A book costs $14. A pen costs $3 less. How much do they cost altogether?'].map((q, i) => `<p style="margin:18px 0 120px"><b>${i + 1})</b> ${q} <span style="float:right">(2)</span></p>`).join(''),
  '<h2>P4 Mathematics Practice 1 &nbsp; page 2</h2>' + ['Ali had 96 stickers. He gave 1/4 of them away. How many had he left?', 'Round 3478 to the nearest hundred.', 'What is the area of a square of side 6 cm?', 'Mei bought 5 pens at $2 each. How much did she pay?'].map((q, i) => `<p style="margin:18px 0 120px"><b>${i + 5})</b> ${q} <span style="float:right">(2)</span></p>`).join('')];
/* A day later: the page and the server both live `d` days ahead. */
const real = Date.now; export const server = d => { Date.now = () => real() + d * 86400000; };
export const ahead = d => `(() => { const off = ${d} * 86400000, R = Date; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } window.Date = D; })()`;
