/* PDFs made by hand, of every shape a real worksheet comes in, and a way to see where the ink lands. Not a scenario file. */
import fs from 'node:fs';
import { execSync } from 'node:child_process';
export const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
export const fixture = name => fs.readFileSync(new URL('./files/' + name, import.meta.url));
/* pages: [{ w, h: the page as it is SEEN; rot: /Rotate; crop: [x, y] the crop box starts here; jpeg, jw, jh: a scan; lines: [...]; boxes: false }]
   Everything is drawn in the coordinates of the page as it is seen, whatever /Rotate and /CropBox say, as a scanner's file does. */
export const SPOTS = [[0.25, 0.2], [0.72, 0.5], [0.3, 0.85]];
export function makePdf(pages) {
  const obj = [null, null]; const add = b => obj.push(b) && obj.length;   // object numbers start at 1; 1 = catalog, 2 = pages
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'), kids = [];
  for (const [i, p] of pages.entries()) {
    const { w, h, rot = 0, crop = [0, 0] } = p, [ox, oy] = crop, turned = rot === 90 || rot === 270, uw = turned ? h : w, uh = turned ? w : h;
    const cm = { 0: [1, 0, 0, 1, 0, 0], 90: [0, 1, -1, 0, h, 0], 180: [-1, 0, 0, -1, w, h], 270: [0, -1, 1, 0, 0, w] }[rot]; cm[4] += ox; cm[5] += oy;
    let s = 'q ' + cm.join(' ') + ' cm\n', res = '/Font << /F ' + font + ' 0 R >>';
    if (p.jpeg) { const im = add([`<< /Type /XObject /Subtype /Image /Width ${p.jw} /Height ${p.jh} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`, p.jpeg, '\nendstream']); res += ` /XObject << /I ${im} 0 R >>`; s += `q ${w} 0 0 ${h} 0 0 cm /I Do Q\n`; }
    s += `BT /F ${p.size || 16} Tf 40 ${h - 40} Td (${p.title || 'Page ' + (i + 1)}) Tj ET\n`;
    for (const [n, t] of (p.lines || []).entries()) s += `BT /F ${p.size || 12} Tf 40 ${h - 70 - n * (p.gap || 20)} Td (${t.replace(/[()\\]/g, '\\$&')}) Tj ET\n`;
    if (p.boxes !== false) for (const [fx, fy] of SPOTS) s += `0 0.7 0 RG 2 w ${fx * w - 30} ${h - fy * h - 16} 60 32 re S\n`;
    s += `0 0 0 RG 1 w 6 6 ${w - 12} ${h - 12} re S Q\n`;
    const c = add([`<< /Length ${s.length} >>\nstream\n`, s, '\nendstream']);
    const media = crop[0] || crop[1] ? `/MediaBox [0 0 ${uw + ox * 2} ${uh + oy * 2}] /CropBox [${ox} ${oy} ${ox + uw} ${oy + uh}]` : `/MediaBox [0 0 ${uw} ${uh}]`;
    kids.push(add(`<< /Type /Page /Parent 2 0 R ${media}${rot ? ' /Rotate ' + rot : ''} /Resources << ${res} >> /Contents ${c} 0 R >>`));
  }
  obj[0] = '<< /Type /Catalog /Pages 2 0 R >>'; obj[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`;
  const out = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')], at = []; let len = out[0].length; const put = b => { b = Buffer.isBuffer(b) ? b : Buffer.from(b, 'latin1'); out.push(b); len += b.length; };
  obj.forEach((b, i) => { at.push(len); put((i + 1) + ' 0 obj\n'); (Array.isArray(b) ? b : [b]).forEach(put); put('\nendobj\n'); });
  const x = len; put(`xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('') + `trailer << /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
  return Buffer.concat(out);
}
export const KINDS = [
  ['A4', { w: 595, h: 842 }], ['A4 landscape', { w: 842, h: 595 }], ['A3', { w: 842, h: 1191 }], ['rotated 90', { w: 595, h: 842, rot: 90 }], ['rotated 180', { w: 595, h: 842, rot: 180 }],
  ['rotated 270, landscape', { w: 842, h: 595, rot: 270 }], ['cropped', { w: 500, h: 700, crop: [60, 90] }], ['cropped and rotated 90', { w: 500, h: 700, crop: [60, 90], rot: 90 }], ['phone scan', { w: 400, h: 860 }]];
export const kindsPdf = () => makePdf(KINDS.map(([title, p]) => ({ title, ...p })));
/* Runs in the page: where the green boxes and the red ink are on a picture, as fractions of it. */
export const see = (page, src) => page.evaluate(async ([src, spots]) => {
  let c; if (typeof src === 'number') c = pages[src - 1].canvas; else { const i = new Image(); i.src = src.startsWith('data:') ? src : 'data:image/jpeg;base64,' + src; await i.decode(); c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); }
  const W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, R = { w: W, h: H, spots: [] };
  for (const [fx, fy] of spots) {
    const g = [1e9, 1e9, -1, -1], r = [1e9, 1e9, -1, -1], hit = (b, x, y) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); };
    for (let y = Math.max(0, Math.floor((fy - .13) * H)); y < Math.min(H, (fy + .13) * H); y++) for (let x = Math.max(0, Math.floor((fx - .2) * W)); x < Math.min(W, (fx + .2) * W); x++) { const k = (y * W + x) * 4, a = d[k], b = d[k + 1], e = d[k + 2]; if (b > a + 60 && b > e + 60) hit(g, x, y); else if (a > b + 70 && a > e + 70) hit(r, x, y); }
    const mid = b => b[2] < 0 ? null : [(b[0] + b[2]) / 2 / W, (b[1] + b[3]) / 2 / H].map(v => +v.toFixed(4)); R.spots.push({ box: mid(g), ink: mid(r) });
  }
  return R; }, [src, SPOTS]);
/* The ink is in every box, to within a hair. */
export const sits = r => r.spots.every(s => s.box && s.ink && Math.abs(s.box[0] - s.ink[0]) < .012 && Math.abs(s.box[1] - s.ink[1]) < .012);
/* A red line through each printed box, with the mouse, aimed at where the box is SEEN on the screen's own picture. */
export async function strike(lab, page, n) {
  await page.evaluate(() => { setTool('pen'); color = '#ff0000'; });
  for (const i of SPOTS.keys()) {
    await page.evaluate(([n, f]) => { const a = document.getElementById('viewerArea'), r = pages[n - 1].wrap.getBoundingClientRect(), b = a.getBoundingClientRect(); a.scrollTop += r.top + f[1] * r.height - b.top - b.height / 2; a.scrollLeft += r.left + f[0] * r.width - b.left - b.width / 2; }, [n, SPOTS[i]]);
    await lab.until(page, k => { const p = pages[k - 1]; return p.canvas.width > 20 && !p.renderTask; }, n, 9000); await lab.wait(180);
    const m = (await see(page, n)).spots[i].box; if (!m) { lab.note('no box seen on page', n, i); continue; }
    const r = await page.evaluate(n => { const r = pages[n - 1].canvas.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, pages[n - 1].baseW]; }, n), k = r[2] / r[4], x = r[0] + m[0] * r[2], y = r[1] + m[1] * r[3];
    await page.mouse.move(x - 20 * k, y - 6 * k); await page.mouse.down(); await page.mouse.move(x, y, { steps: 5 }); await page.mouse.move(x + 20 * k, y + 6 * k, { steps: 5 }); await page.mouse.up(); await lab.wait(60);
  }
}
export const hear = page => page.evaluate(() => { window.__said = []; const t = toast; toast = (m, n) => { if (m) window.__said.push(m); return t(m, n); }; });
export const said = page => page.evaluate(() => window.__said.splice(0).join(' | '));
export const biggest = () => { try { return Math.max(...execSync('ps -eo rss,args | grep -E "type=renderer" | grep -v grep').toString().trim().split('\n').map(l => parseInt(l, 10))) / 1024 | 0; } catch { return 0; } };
export const scan = async (lab, w = 1240, h = 1754, n = 1) => { const p = await lab.browser.newPage({ viewport: { width: w, height: h } }); await p.setContent('<body style="margin:0;background:#fbfaf6;font:34px Georgia;padding:90px">' + Array.from({ length: 12 }, (_, i) => `<p>${i + 1}. Scanned question ${i + 1}: how many beads are in each group?</p>`).join('') + '<h1>sheet ' + n + '</h1></body>'); const b = await p.screenshot({ type: 'jpeg', quality: 60 }); await p.close(); return b; };
/* What the printer would get, as a PDF; and how many sheets that is. */
export const printing = page => page.evaluate(() => { window.print = () => { window.__printed = [...document.querySelectorAll('#printSheet img')].map(i => i.src); }; });
export const sheets = async (page, o = {}) => { const b = await page.pdf({ format: 'A4', ...o }); return { buf: b, n: (b.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length }; };
