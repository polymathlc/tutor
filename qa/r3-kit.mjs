/* Shared by qa/scenarios/r3*.mjs. Where a mark is, in pixels, in any picture of a page: the screen, the print, the marker's picture. */
import fs from 'node:fs';
import path from 'node:path';
import { body, quiet } from './look-kit.mjs';
export { body, quiet };
export { tool, fingers, makePdf } from './view2-kit.mjs';
export const file = n => fs.readFileSync(new URL('./files/r3/' + n, import.meta.url));
export const RED = '#FF0000';
/* Every green square of a picture and the red drawn round it: middles and sizes as fractions of the picture. */
export const measure = (page, url) => page.evaluate(async src => {
  const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
  const W = c.width, H = c.height, d = x.getImageData(0, 0, W, H).data, kind = new Uint8Array(W * H);
  for (let k = 0, j = 0; k < d.length; k += 4, j++) { const r = d[k], g = d[k + 1], b = d[k + 2]; if (g > 150 && r < 110 && b < 110) kind[j] = 1; else if (r > 170 && g < 110 && b < 110) kind[j] = 2; }
  const find = (want, join) => { const seen = new Uint8Array(W * H), out = []; for (let s = 0; s < kind.length; s++) { if (kind[s] !== want || seen[s]) continue; let l = W, t = H, r = 0, b = 0, n = 0; const q = [s]; seen[s] = 1; while (q.length) { const p = q.pop(), px = p % W, py = (p / W) | 0; n++; if (px < l) l = px; if (px > r) r = px; if (py < t) t = py; if (py > b) b = py; for (let dy = -join; dy <= join; dy++) for (let dx = -join; dx <= join; dx++) { const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const m = ny * W + nx; if (kind[m] === want && !seen[m]) { seen[m] = 1; q.push(m); } } } if (n > 12) out.push({ l, t, r: r + 1, b: b + 1, n }); } return out.sort((a, b) => a.t - b.t || a.l - b.l); };
  const box = o => ({ x: (o.l + o.r) / 2 / W, y: (o.t + o.b) / 2 / H, w: (o.r - o.l) / W, h: (o.b - o.t) / H });
  return { W, H, green: find(1, 1).map(box), red: find(2, 2).map(box) };
}, url);
/* The pupil's own view: a picture of the screen, cut to one page of the paper. */
export const seen = async (page, n) => {
  const clip = await page.evaluate(i => { const a = document.getElementById('viewerArea').getBoundingClientRect(), r = pages[i - 1].canvas.getBoundingClientRect(); const x = Math.max(a.left, r.left), y = Math.max(a.top, r.top); return { x, y, width: Math.min(a.right - 14, r.right) - x, height: Math.min(a.bottom, r.bottom) - y }; }, n);
  const png = await page.screenshot({ clip, scale: 'css' }), m = await measure(page, 'data:image/png;base64,' + png.toString('base64'));
  const at = o => ({ x: clip.x + o.x * clip.width, y: clip.y + o.y * clip.height, w: o.w * clip.width, h: o.h * clip.height }); return { green: m.green.map(at), red: m.red.map(at), clip };
};
export const see = async (lab, page, n, y) => { await page.evaluate(([i, f]) => { const a = document.getElementById('viewerArea'), v = a.getBoundingClientRect(), r = pages[i - 1].wrap.getBoundingClientRect(); a.scrollTop += r.top + r.height * f - v.top - v.height / 2; a.scrollLeft += r.right - v.right + 14; }, [n, y]); await lab.wait(350); await page.evaluate(async i => { const p = pages[i - 1]; await ensurePageRaster(p); }, n); await lab.wait(60); };
export const zoom = async (lab, page, s) => { await page.evaluate(k => { if (!k) return fitWidth(); zoomBy(k / scale); }, s); await lab.wait(400); };
/* The pictures a page is made into. */
export const pictures = (page, n) => page.evaluate(async i => { const p = pages[i - 1], u = b => 'data:image/jpeg;base64,' + b; await ensurePageRaster(p); return { print: u(await printPageData(p)), marker: u((await markRenderPage(p, MARK_PAGE_PX)).data), hint: u(compositeJpeg(p, 1400)) }; }, n);
export const off = m => m.red.map(q => { const g = m.green.slice().sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0], r = q; return g ? Math.max(Math.abs(r.x - g.x) * m.W, Math.abs(r.y - g.y) * m.H) / m.W * 595 : 999; }).map(v => Math.round(v * 10) / 10);   // in points of an A4-wide page
export const open = async (lab, kid, name, o = {}) => { const id = await lab.worksheet(kid, { pdf: file(name), name: o.name || name, pageCount: o.pages || 1, body: body(o.annotations || []) }), page = o.page || await lab.page({ user: kid, size: 'laptop', ...o.opts }); await lab.openWs(page, id); await page.evaluate(() => { closeBuddy(); setStylusOnly(false, true); }); await lab.wait(300); return { page, id }; };
/* Pictures side by side in a page of their own, then one shot. items: [[words, dataUrl]] */
export const wall = async (lab, name, items, w = 300) => { const p = await lab.browser.newPage({ viewport: { width: 1400, height: 900 } }); await p.setContent('<body style="margin:8px;background:#ccd;font:13px sans-serif;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start">' + items.map(([t, u]) => `<figure style="margin:0;width:${w}px;background:#fff;border:1px solid #888"><figcaption>${t}</figcaption><img src="${u}" style="width:100%"></figure>`).join('')); await lab.wait(500); const f = path.join(path.dirname(lab.shots[0]?.[1] || '/tmp/x'), name + '.jpg'); await p.screenshot({ path: f, type: 'jpeg', quality: 55, fullPage: true }); lab.shots.push([name, f]); await p.close(); };
export const toasts = page => page.evaluate(() => { if (window.__said) return; window.__said = []; const o = window.toast; const n = document.getElementById('toast'); new MutationObserver(() => { const t = n.textContent; if (t && window.__said.at(-1) !== t) window.__said.push(t); }).observe(n, { childList: true, subtree: true, characterData: true }); });
export const said = page => page.evaluate(() => (window.__said || []).splice(0));
