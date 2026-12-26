/* Exploring: "on an iPad Pro the app suddenly cannot scroll with one finger". */
const module_exports = {};
import { paper } from '../look-kit.mjs';

async function kit(lab, page) {
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    window.__ev = [];
    for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel'])
      window.addEventListener(t, e => { window.__ev.push(t + ':' + (e.pointerType || '') + ':' + (e.target && (e.target.id || (e.target.getAttribute && e.target.getAttribute('class')) || e.target.tagName)) + ':' + e.defaultPrevented); }, true);
    window.__scrollers = () => [...document.querySelectorAll('*')].filter(n => n.scrollHeight > n.clientHeight + 4 && n.checkVisibility() && /auto|scroll/.test(getComputedStyle(n).overflowY)).map(n => (n.id || n.className || n.tagName) + ':' + n.scrollTop + '/' + (n.scrollHeight - n.clientHeight));
  });
  const st = () => page.evaluate(() => ({ view: typeof view !== 'undefined' ? view : '?', tool: typeof tool !== 'undefined' ? tool : '?', stylusOnly: typeof stylusOnly !== 'undefined' ? stylusOnly : '?', pencilSeen: typeof pencilSeen !== 'undefined' ? pencilSeen : '?',
    nav: typeof nav !== 'undefined' ? nav.mode : '?', pts: typeof nav !== 'undefined' ? nav.pts.size : '?', rej: typeof rejectedTouches !== 'undefined' ? [...rejectedTouches] : '?', pen: typeof penPointerId !== 'undefined' ? penPointerId : '?',
    act: typeof activePointerId !== 'undefined' ? activePointerId : '?', editing: typeof editingId !== 'undefined' ? editingId : '?', appInert: document.getElementById('app').inert,
    modals: [...document.querySelectorAll('.modalBack.open')].map(n => n.id), bodyCls: document.body.className, htmlTop: document.scrollingElement.scrollTop }));
  const scrollers = () => page.evaluate(() => window.__scrollers());
  async function drag(x, y, dy = -360, r = 10) {
    await page.evaluate(() => { window.__ev = []; });
    const pt = yy => ({ x, y: yy, radiusX: r, radiusY: r, id: 1 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(y)] });
    for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt(y + dy * i / 12)] }); await lab.wait(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await lab.wait(500);
    return page.evaluate(() => window.__ev.slice(0, 8).join(' '));
  }
  async function pen(x, y) {
    for (const [type, yy] of [['mousePressed', y], ['mouseMoved', y + 15], ['mouseMoved', y + 30], ['mouseReleased', y + 30]]) { await cdp.send('Input.dispatchMouseEvent', { type, x, y: yy, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' }); await lab.wait(20); }
    await lab.wait(200);
  }
  const hit = (x, y) => page.evaluate(([a, b]) => { const e = document.elementFromPoint(a, b); return e ? (e.tagName + '#' + e.id + '.' + (e.getAttribute('class') || '')) : 'none'; }, [x, y]);
  const top = () => page.evaluate(() => Math.round(document.getElementById('viewerArea').scrollTop));
  // a point on the page itself in the viewer: the middle column, first spot whose hit is the overlay
  const spot = () => page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), x = Math.round(v.left + v.width / 2); for (let y = Math.round(v.bottom - 60); y > v.top + 40; y -= 20) { const e = document.elementFromPoint(x, y); if (e && e.closest && e.closest('svg.overlay')) return [x, y]; } return [x, Math.round(v.top + v.height / 2)]; });
  async function tryWs(label) {
    const [x, y] = await spot();
    await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); await lab.wait(300);
    const t0 = await top(), ev = await drag(x, y), t1 = await top();
    lab.ok(label + ': one finger moves the worksheet', t1 > t0 + 100, { t0, t1, at: [x, y], hit: await hit(x, y), ev, st: await st(), scrollers: await scrollers() });
    return t1 - t0;
  }
  return { cdp, st, drag, pen, hit, top, spot, tryWs, scrollers };
}

for (const [label, size] of [['portrait', [1024, 1366]], ['landscape', [1366, 1024]]]) {
  module_exports[label] = async lab => {
    const { page } = await paper(lab, { size, touch: true, pages: 4 });
    await lab.wait(1500);
    const k = await kit(lab, page);
    lab.note('state at open', await k.st());
    await lab.shot(page, label + '-open');
    await k.tryWs(label + ' fresh');
    // a grid of what is under a finger across the viewer
    const grid = await page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), out = {}; for (let y = v.top + 10; y < v.bottom; y += 60) for (let x = v.left + 20; x < v.right; x += 120) { const e = document.elementFromPoint(x, y), k = e ? e.tagName + '#' + e.id + '.' + (e.getAttribute('class') || '') : 'none'; out[k] = (out[k] || 0) + 1; } return out; });
    lab.note('under a finger in the viewer', grid);
    const [x, y] = await k.spot();
    await k.pen(x - 100, y - 200);
    lab.note('after a pencil stroke', await k.st(), await page.evaluate(() => annotations.length));
    await k.tryWs(label + ' after a pencil');
    await page.evaluate(() => { openBuddy('marking'); runMarking(); });
    await lab.until(page, () => !marking.running, null, 40000); await lab.wait(1500);
    await lab.shot(page, label + '-marked');
    await k.tryWs(label + ' after marking');
    for (const t of ['select', 'text', 'hint', 'highlight', 'eraser']) {
      await page.evaluate(t => setTool(t), t);
      await k.tryWs(label + ' tool ' + t);
    }
    await page.evaluate(() => setTool('pen'));
    await page.evaluate(() => closeBuddy()); await lab.wait(400);
    await k.tryWs(label + ' panel closed');
    // home and the mistake book
    await page.evaluate(() => { leaveWorksheet ? leaveWorksheet().then(() => showView('home')) : showView('home'); }); await lab.wait(1500);
    lab.note('home scrollers', await k.scrollers(), await k.st());
    await lab.shot(page, label + '-home');
    const hs = await page.evaluate(() => { const r = document.querySelector('main, #homeView, #app').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(Math.min(r.bottom, innerHeight) - 120)]; });
    const before = await k.scrollers(), evh = await k.drag(hs[0], hs[1], -300), after = await k.scrollers();
    lab.ok(label + ' home: one finger scrolls something', JSON.stringify(before) !== JSON.stringify(after) || !before.length, { before, after, hit: await k.hit(hs[0], hs[1]), evh });
    lab.ok('no script errors', !page.errors.length, page.errors);
  };
}
export const portrait = module_exports.portrait, landscape = module_exports.landscape;
