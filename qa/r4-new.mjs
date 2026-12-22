// Shared by the r4 new-look scenarios. Not a scenario file.
import { goTo } from './view2-kit.mjs';
export { goTo };
/* The owner publishes, or takes it back: what the NEXT load of this page is told. */
export const swap = (page, release) => page.addInitScript(r => {
  const prev = window.fetch.bind(window), rel = 'projects/mathgen--app/databases/(default)/documents/polymathInterfaceReleases/';
  window.fetch = (input, init = {}) => { const url = String(input && input.url || input);
    if (url.startsWith('https://firestore.googleapis.com/v1/')) {
      if (url.includes(':batchGet')) return Promise.resolve(r === 'owner' ? Response.json([{ missing: rel + 'preview', readTime: 't' }]) : Response.json({ error: { status: 'PERMISSION_DENIED' } }, { status: 403 }));
      if (url.endsWith('/preview')) return Promise.resolve(Response.json({ error: { status: 'PERMISSION_DENIED' } }, { status: 403 }));
      if (r !== 'published') return Promise.resolve(Response.json({ error: { status: 'NOT_FOUND' } }, { status: 404 }));
      return Promise.resolve(Response.json({ name: url.slice(36), createTime: 't', updateTime: 't', fields: { published: { booleanValue: true } } })); }
    return prev(input, init); };
}, release);
export const look = page => page.evaluate(() => studyUpdated() ? 'new' : 'classic');
/* Everything that can be pressed now, by id or by what it says. */
export const controls = (page, sel = 'body') => page.evaluate(s => { const out = new Set(); document.querySelectorAll(s + ' :is(button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button])').forEach(n => { if (!n.checkVisibility({ visibilityProperty: true })) return; const r = n.getBoundingClientRect(); if (r.width < 2) return; out.add(n.id ? '#' + n.id : n.dataset.tool ? 'tool:' + n.dataset.tool : n.dataset.bpane ? 'tab:' + n.dataset.bpane : (n.innerText || n.getAttribute('aria-label') || n.title || n.className || '').replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 40)); }); return [...out].filter(Boolean).sort(); }, sel);
export const goOn = async (page) => { await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); document.querySelector('.bTab[data-bpane="marking"]').click(); }); await page.locator('label[for=cmToggle]').click(); };
export const status = page => page.evaluate(() => { const s = document.getElementById('cmStatus'); return s && !s.hidden ? s.textContent : ''; });
export const pins = page => page.evaluate(() => [...document.querySelectorAll('.cmLayer')].filter(l => !l.hidden).map(l => ({ page: pages.find(p => p.wrap === l.parentElement)?.num, pins: [...l.querySelectorAll('.cmPin')].map(b => b.title), note: l.querySelector('.cmNote')?.hidden ? '' : l.querySelector('.cmNote')?.innerText.replace(/\s+/g, ' ') })));
export const checked = (lab, page, n, ms = 15000) => lab.until(page, k => !!pages[k - 1].wrap.querySelector('.cmLayer'), n, ms);
/* An answer typed in a box, the way a pupil does it. Leaves the box open unless done. */
export async function type(lab, page, n, x, y, text, done = true) {
  await page.evaluate(() => setTool('text')); await goTo(lab, page, n, y);
  const b = await page.evaluate(i => { const r = pages[i - 1].svg.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / pages[i - 1].baseW }; }, n);
  await page.mouse.click(b.x + x * b.k, b.y + y * b.k); await lab.wait(200); await page.keyboard.type(text, { delay: 15 }); if (done) { await page.evaluate(() => commitActiveTextEdit()); } await lab.wait(120);
}
