/* Shared by qa/regress/store2*.mjs: PDFs made by hand, and a picture of a scanned page. Not a scenario file. */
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
export const scan = async (lab, w = 1240, h = 1754, n = 1) => { const p = await lab.browser.newPage({ viewport: { width: w, height: h } }); await p.setContent('<body style="margin:0;background:#fbfaf6;font:34px Georgia;padding:90px">' + Array.from({ length: 12 }, (_, i) => `<p>${i + 1}. Scanned question ${i + 1}: how many beads are in each group?</p>`).join('') + '<h1>sheet ' + n + '</h1></body>'); const b = await p.screenshot({ type: 'jpeg', quality: 60 }); await p.close(); return b; };
