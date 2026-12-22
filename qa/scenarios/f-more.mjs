import { livedIn, looker, SCREENS } from '../look.mjs';
/* How much writing-coloured ink is in the right half of a mark's pill, read off the real picture. */
async function inkInPill(lab, page) {
  const box = await page.evaluate(() => { const d = document.querySelector('.markPin'); d.scrollIntoView({ block: 'center' }); const r = d.getBoundingClientRect(); return { x: r.left + r.width * .42, y: r.top + 4, width: r.width * .48, height: r.height - 8 }; });
  await lab.wait(300); const png = await page.screenshot({ clip: box, scale: 'css' });
  const p = await lab.browser.newPage(); await p.setContent('<canvas></canvas>');
  const ink = await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.querySelector('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] < 480) n++; return n; }, 'data:image/png;base64,' + png.toString('base64')); await p.close(); return ink;
}
/* LOOK-10: in Safari's engine the score on the page is painted away from its pill */
export async function marksStandInTheirPillInSafari(lab) {
  const { kid, id } = await livedIn(lab);
  for (const [engine, size] of [['chromium', 'ipadWide'], ['webkit', 'ipadWide'], ['webkit', 'phone']]) {
    const page = await lab.page({ user: kid, size, engine }); await lab.until(page, () => worksheets.length > 0 && !document.querySelector('#onboardModal.open'), null, 60000); if (await page.evaluate(() => !!document.querySelector('#onboardModal.open'))) { lab.note('the welcome questions came up for a pupil who has answered them'); await page.context().close(); continue; } await lab.openWs(page, id); await lab.wait(3200);
    const ink = await inkInPill(lab, page), words = await page.evaluate(() => document.querySelector('.markPin').innerText);
    await lab.shot(page, 'marks-' + engine + '-' + size, { quality: 65 });
    lab.ok('LOOK-10 ' + engine + ' ' + size + ': the score is inside its pill', ink > 8, { darkDotsWhereTheScoreGoes: ink, words });
    if (engine === 'webkit') { await page.addStyleTag({ content: '.markPin span{opacity:1 !important}' }); await lab.wait(300); const after = await inkInPill(lab, page); lab.note('with opacity:1 on the score there are ' + after + ' dark dots in the pill'); await lab.shot(page, 'marks-fixed-' + engine + '-' + size, { quality: 65 }); await page.evaluate(() => { document.querySelector('.markPin').style.filter = 'brightness(.97)'; }); await lab.wait(200); lab.note('with the hover filter there are ' + await inkInPill(lab, page)); }
    await page.context().close();
  }
}
marksStandInTheirPillInSafari.limit = 280000;
