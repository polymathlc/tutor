/* 👆 ONE FINGER SCROLLS AGAIN (v1.115.0). On an iPad Pro one finger stopped moving the worksheet: the
   "Write with my finger" tip came up for children who were only flicking the page and switched one-finger
   scrolling off for good. And with 💡, 🎤 or 🖱️ in hand one finger never moved the page at all. */
import { paper, quiet } from '../look-kit.mjs';

async function finger(lab, page) {
  const cdp = await page.context().newCDPSession(page);
  const spot = () => page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), x = Math.round(v.left + v.width / 2); for (let y = Math.round(v.bottom - 80); y > v.top + 40; y -= 20) { const e = document.elementFromPoint(x, y); if (e && e.closest && e.closest('svg.overlay')) return [x, y]; } return null; });
  const top = () => page.evaluate(() => Math.round(document.getElementById('viewerArea').scrollTop));
  const pt = (x, y) => ({ x, y, radiusX: 10, radiusY: 10, id: 1 });
  async function drag(dy = -360) {
    await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); await lab.wait(250);
    const [x, y] = await spot(), t0 = await top();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(x, y)] });
    for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt(x, y + dy * i / 12)] }); await lab.wait(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await lab.wait(450);
    return (await top()) - t0;
  }
  async function tap() {
    const [x, y] = await spot();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(x, y)] }); await lab.wait(60);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await lab.wait(300);
  }
  return { drag, tap };
}

/* A device the tip had switched to finger-writing is put back to scrolling, once. */
export async function anIPadTheTipSwitchedScrollsAgain(lab) {
  const init = () => { try { localStorage.setItem('tutorStylusOnly', '0'); localStorage.setItem('tutorFingerTip', '1'); } catch (e) { /* none */ } };
  const { page } = await paper(lab, { size: [1024, 1366], touch: true, pages: 4, init });
  const f = await finger(lab, page);
  lab.ok('pencil-only mode is back on', await page.evaluate(() => stylusOnly === true && localStorage.getItem('tutorStylusOnly') === '1'));
  const moved = await f.drag();
  lab.ok('one finger moves the worksheet', moved > 150, moved);
  lab.ok('…and draws nothing', await page.evaluate(() => annotations.length === 0));
  await page.evaluate(() => setStylusOnly(false, true)); await page.reload(); await lab.wait(3000);
  lab.ok('a choice made since is kept', await page.evaluate(() => stylusOnly === false));
  quiet(lab, page);
}

/* 💡 🎤 🖱️ are taps: one finger moves the page with them in hand, and a still tap is still theirs. */
export async function oneFingerScrollsWithEveryTapTool(lab) {
  const { page } = await paper(lab, { size: [1366, 1024], touch: true, pages: 4 });
  const f = await finger(lab, page);
  for (const t of ['pen', 'select', 'hint', 'speak']) {
    await page.evaluate(t => setTool(t), t);
    const moved = await f.drag();
    lab.ok('with ' + t + ' one finger moves the worksheet', moved > 150, moved);
  }
  await page.evaluate(() => { window.__asked = 0; askHintAt = function () { window.__asked++; }; setTool('hint'); });
  await f.drag();
  lab.ok('a drag with 💡 asks for no hint', await page.evaluate(() => window.__asked === 0));
  await f.tap();
  lab.ok('a still tap with 💡 asks for one', await page.evaluate(() => window.__asked === 1), await page.evaluate(() => window.__asked));
  quiet(lab, page);
}
