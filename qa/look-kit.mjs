// Shared by qa/regress/look*.mjs and writing*.mjs. Not a scenario file.
export const LONG = 'Muhammad Danish Iskandar bin Abdul Rahman Al-Farouqi';
export const KEYED = { scanVersion: 2, scanned: true, pages: [], rows: [] };
export const body = (annotations = []) => ({ annotations, hints: [], marking: { items: [] }, chat: [], key: KEYED });
export const pen = (page, x, y, id = 'p' + page + '-' + x + '-' + y) => ({ id, page, color: '#1A1A1A', width: 3, type: 'pen', points: Array.from({ length: 20 }, (_, i) => ({ x: x + i * 3, y: y + (i % 4) })) });
export async function paper(lab, { size = 'ipadWide', annotations = [], pages = 1, pdf, name = 'Division practice', init, kid, touch } = {}) {
  kid = kid || await lab.student({ name: 'Caius Tan' });
  const id = await lab.worksheet(kid, { pageCount: pages, pdf, name, body: body(annotations) });
  const page = await lab.page({ user: kid, size, init, touch }); await lab.openWs(page, id);
  return { page, id, kid };
}
// The screen point of a point of the paper.
export const at = (page, n, x, y) => page.evaluate(([i, a, b]) => { const r = pages[i - 1].svg.getBoundingClientRect(), k = r.width / pages[i - 1].baseW; return [r.left + a * k, r.top + b * k]; }, [n, x, y]);
export const box = (page, sel) => page.evaluate(s => { const n = [...document.querySelectorAll(s)].find(x => x.checkVisibility()); if (!n) return null; const r = n.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; }, sel);
// Can a finger land on it? The middle of the control is the control, and it is on the screen.
export const free = (page, sel) => page.evaluate(s => { const n = [...document.querySelectorAll(s)].find(x => x.checkVisibility()); if (!n) return { free: false, why: 'not shown' }; const r = n.getBoundingClientRect(), h = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return { free: !!h && (h === n || n.contains(h)), why: h ? '#' + (h.id || h.className) : 'off the screen', at: [r.left, r.top, r.right, r.bottom].map(Math.round) }; }, sel);
// An iPad's on-screen keyboard: innerHeight stays, the visual viewport shrinks. Pass `keyboardInit` as `init`, then `keyboard(page, px)`.
export const keyboardInit = () => { const l = {}, fake = { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener: (t, f) => (l[t] = l[t] || []).push(f), removeEventListener() {} }; Object.defineProperty(window, 'visualViewport', { value: fake, configurable: true }); window.__kb = k => { fake.width = innerWidth; fake.height = innerHeight - k; (l.resize || []).forEach(f => f()); }; };
export const keyboard = async (page, px) => { await page.evaluate(k => __kb(k), px); await page.waitForTimeout(150); };
export const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
