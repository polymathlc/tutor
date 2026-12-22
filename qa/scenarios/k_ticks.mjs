import { open, press, finished, clean, marks, four, row } from '../help.mjs';
/* The ticks on the page: the marks must be drawn INSIDE the chip. Painted twice, once as it is and once with nothing see-through: same picture, or it is wrong. */
const ticks = engine => async lab => {
  marks(lab, p => four(p)); const { page } = await open(lab, { pages: 2, engine, size: 'ipad' }); await press(page); await finished(lab, page); await lab.wait(6500); await page.mouse.move(5, 5);
  const clip = await page.evaluate(() => { const r = document.querySelector('g[data-mark="0"] .markPin').getBoundingClientRect(); return { x: Math.round(r.x - 120), y: Math.round(r.y - 110), width: 260, height: 160 }; });
  await lab.shot(page, 'ticks-' + engine, { clip, quality: 90 }); const a = await page.screenshot({ clip }); await page.addStyleTag({ content: '.markPin span{opacity:1!important}' }); await lab.wait(300); await lab.shot(page, 'ticks-' + engine + '-solid', { clip, quality: 90 }); const b = await page.screenshot({ clip });
  // the marks are 95% opaque: a hair's difference in Chromium is fine, a jump of the words is not
  const diff = await page.evaluate(async ([a, b]) => { const px = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }; const p = await px(a), q = await px(b); let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) > 60) n++; return n; }, [a.toString('base64'), b.toString('base64')]);
  lab.ok('the marks sit inside their tick (' + engine + ')', diff < 8, diff + ' pixels jump'); clean(lab, page);
};
export const ticksSafari = ticks('webkit');
export const ticksChromium = ticks('chromium');
