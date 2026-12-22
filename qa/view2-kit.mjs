/* Shared by qa/regress/view2*.mjs. Not a scenario file. PDFs made by hand, a finger, a pencil, and the sheets a printer would get. */
import fs from 'node:fs';
export { paper, at, box, free, pen, quiet, body, keyboardInit, keyboard } from './look-kit.mjs';
export const fixture = name => fs.readFileSync(new URL('./files/' + name, import.meta.url));
/* pages: [{ w, h, title, lines }], each with a frame round it, in points. */
export function makePdf(pages) {
  const obj = [null, null], add = b => obj.push(b) && obj.length, font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'), kids = [];
  for (const [i, { w, h, title, lines = [] }] of pages.entries()) {
    let s = `BT /F 16 Tf 40 ${h - 40} Td (${title || 'Page ' + (i + 1)}) Tj ET\n1 w 6 6 ${w - 12} ${h - 12} re S\n`; for (const [n, t] of lines.entries()) s += `BT /F 12 Tf 40 ${h - 70 - n * 20} Td (${t}) Tj ET\n`;
    const c = add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`); kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /Font << /F ${font} 0 R >> >> /Contents ${c} 0 R >>`));
  }
  obj[0] = '<< /Type /Catalog /Pages 2 0 R >>'; obj[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`;
  let out = '%PDF-1.4\n'; const at = obj.map((b, i) => { const n = out.length; out += (i + 1) + ' 0 obj\n' + b + '\nendobj\n'; return n; }), x = out.length;
  return Buffer.from(out + `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('') + `trailer << /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`, 'latin1');
}
export const fingers = async page => { const c = await page.context().newCDPSession(page); return (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] ?? i + 1, radiusX: 10, radiusY: 10 })) }); };
export const sheets = async (page, o = {}) => (( await page.pdf({ format: 'A4', ...o })).toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
/* The point of the paper at the middle of the screen. */
export const under = page => page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), X = Math.round(v.left + v.width / 2), Y = Math.round(v.top + v.height / 2), p = pages.find(q => { const r = q.svg.getBoundingClientRect(); return r.top <= Y && r.bottom >= Y; }); if (!p) return { page: 0, X, Y }; const r = p.svg.getBoundingClientRect(); return { page: p.num, x: (X - r.left) * p.baseW / r.width, y: (Y - r.top) * p.baseH / r.height, scale, X, Y }; });
export const drift = (a, b) => a.page && a.page === b.page ? Math.round(Math.hypot(a.x - b.x, a.y - b.y) * b.scale) : 999;
export const goTo = async (lab, page, n, y = 400) => { await page.evaluate(([i, b]) => { const a = document.getElementById('viewerArea'), v = a.getBoundingClientRect(); a.scrollTop += pages[i - 1].wrap.getBoundingClientRect().top + b * scale - v.top - v.height / 2; }, [n, y]); await lab.wait(120); };
export const top = page => page.evaluate(() => Math.round(document.getElementById('viewerArea').scrollTop));
export const still = async (lab, page) => { let a = await top(page); for (let i = 0; i < 20; i++) { await lab.wait(120); const b = await top(page); if (b === a) return b; a = b; } return a; };
/* A tool of the worksheet, wherever it is: on the bar or behind ⋯. */
export const tool = async (page, sel) => { if (!await page.locator(sel).isVisible()) await page.click('#wsMoreBtn'); await page.click(sel); };
