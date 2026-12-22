import { livedIn, looker, SCREENS } from '../look.mjs';
/* How much writing-coloured ink is in the right half of a mark's pill, read off the real picture. */
async function inkInPill(lab, page) {
  const box = await page.evaluate(() => { const d = document.querySelector('.markPin'); d.scrollIntoView({ block: 'center' }); const r = d.getBoundingClientRect(); return { x: r.left + r.width * .42, y: r.top + 4, width: r.width * .48, height: r.height - 8 }; });
  await lab.wait(300); const png = await page.screenshot({ clip: box, scale: 'css' });
  const p = await lab.browser.newPage(); await p.setContent('<canvas></canvas>');
  const ink = await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.querySelector('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] < 480) n++; return n; }, 'data:image/png;base64,' + png.toString('base64')); await p.close(); return ink;
}
/* LOOK-10: in Safari's engine the score on the page is painted away from its pill. The page is put up by hand (Firestore
   in the lab's WebKit is slow and sometimes never answers); the marks are drawn by the app's own renderMarksOn. */
export async function marksStandInTheirPillInSafari(lab) {
  for (const [engine, size] of [['chromium', 'ipadWide'], ['webkit', 'ipadWide'], ['webkit', 'phone']]) {
    const page = await lab.page({ size, engine }); await lab.wait(500);
    await page.evaluate(() => {
      const holder = document.getElementById('pagesContainer'); holder.innerHTML = ''; pages = []; const k = innerWidth < 500 ? .6 : 1.23;
      const wrap = document.createElement('div'); wrap.className = 'pageWrap'; wrap.style.width = 595 * k + 'px'; wrap.style.height = 842 * k + 'px'; const canvas = document.createElement('canvas'), svg = el('svg', { viewBox: '0 0 595 842' }); svg.classList.add('overlay'); wrap.append(canvas, svg); holder.appendChild(wrap); scheduleRaster = function () {};
      pages.push({ num: 1, baseW: 595, baseH: 842, wrap, canvas, svg, renderTask: null, page: { getViewport: ({ scale }) => ({ width: 595 * scale, height: 842 * scale, scale }), render: () => ({ promise: Promise.resolve() }) } });
      scale = k; showView('ws'); closeBuddy();
      marking = { items: ['correct', 'wrong', 'partial'].map((v, i) => ({ page: 1, number: String(i + 1), marked: true, verdict: v, marks: ['2/2', '0/2', '1/2'][i], at: { x: 250, y: 150 + i * 130 } })), runAt: 1, running: false }; renderMarksOn(pages[0]);
    });
    await lab.wait(300); const ink = await inkInPill(lab, page), words = await page.evaluate(() => document.querySelector('.markPin').innerText.replace(/\s+/g, ' '));
    await lab.shot(page, 'marks-' + engine + '-' + size, { quality: 65 });
    lab.ok('LOOK-10 ' + engine + ' ' + size + ': the score is inside its pill', ink > 8, { darkDotsWhereTheScoreGoes: ink, words });
    await page.addStyleTag({ content: '.markPin span{opacity:1 !important}' }); await lab.wait(300); lab.note('with opacity:1 on the score there are ' + await inkInPill(lab, page) + ' dark dots in the pill'); await lab.shot(page, 'marks-fixed-' + engine + '-' + size, { quality: 65 });
    await page.addStyleTag({ content: '.markPin{filter:brightness(.97)}' }); await lab.wait(300); lab.note('with the hover filter on as well there are ' + await inkInPill(lab, page)); await lab.shot(page, 'marks-hover-' + engine + '-' + size, { quality: 65 });
    await page.context().close();
  }
}
