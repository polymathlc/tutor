import * as save from '../later/a-save.mjs';
import { open, count, drag, S, at, tool, tapAt, scrollTo, clean, pen, body } from '../w.mjs';
const safari = fn => async lab => { lab.engine = 'webkit'; try { await fn(lab); } finally { lab.engine = null; } };
export const reloadInSafari = safari(save.strokeDuringSaveThenReload);
export const switchInSafari = safari(save.strokeDuringSaveThenSwitch);
export const typingInSafari = safari(save.typingAfterAPause);
// The next worksheet is slow to arrive; the pupil goes on writing on the page still in front of them.
export async function writingWhileTheNextOneOpens(lab) {
  const kid = await lab.student(); const other = await lab.worksheet(kid, { name: 'Fractions', body: body() }); const { page, id } = await open(lab, { kid });
  await page.route(/127\.0\.0\.1:9199\/.*alt=media/, async r => { await lab.wait(2000); r.continue().catch(() => {}); });
  await page.click('#filesBtn'); await lab.wait(300); await page.locator('#filesPanel').getByText('Fractions').first().click(); await lab.wait(900); await lab.shot(page, 'opening-next'); lab.note('while the next one is on its way', await S(page), 'side bar open?', await page.locator('#filesPanel').isVisible());
  await drag(page, 1, [[80, 160], [200, 170]]); await lab.wait(300); await drag(page, 1, [[80, 220], [200, 230]]); const wrote = (await S(page)).n; await lab.until(page, i => currentDocId === i, other, 20000); await lab.wait(4000); lab.ok('what was written while the next worksheet opened is saved', await count(lab, id) === wrote, { wrote, server: await count(lab, id) });
}
export async function saveButtonOnAniPadInSafari(lab) {
  for (const size of ['ipad', 'ipadWide']) { const { page } = await open(lab, { size, engine: 'webkit' }); const top = () => page.evaluate(() => [document.getElementById('saveBtn').textContent, Math.round(document.getElementById('viewerArea').getBoundingClientRect().top)]); const a = await top(); await drag(page, 1, [[80, 160], [200, 170]]); const b = await top(); lab.ok('Safari: the page stays put when the Save button changes (' + size + ')', a[1] === b[1], [a, b]); await page.close(); }
}
export async function headerOnAniPad(lab) {
  for (const engine of ['chromium', 'webkit']) for (const size of ['ipad', [768, 1024], [834, 1194], 'ipadWide']) { const { page } = await open(lab, { size, engine }); const r = await page.evaluate(() => { const b = id => { const n = document.getElementById(id); if (!n || !n.checkVisibility()) return null; const q = n.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.right)]; }; const who = [...document.querySelectorAll('header *')].find(n => !n.children.length && /Caius Tan/.test(n.textContent)), logo = [...document.querySelectorAll('header img, header svg, header .logo, #brandHome *')].map(n => n.getBoundingClientRect()).find(q => q.width > 30 && q.width < 60); return { signOut: b('signOutBtn'), who: who && [Math.round(who.getBoundingClientRect().left), who.scrollWidth, who.clientWidth], logo: logo && [Math.round(logo.left), Math.round(logo.right)], wide: innerWidth }; }); lab.ok(engine + ' ' + size + ': Sign out is inside the screen and the name clear of the logo', r.signOut && r.signOut[1] <= r.wide && (!r.who || !r.logo || r.who[0] >= r.logo[1]), r); if (engine === 'webkit' && size === 'ipad') await lab.shot(page, 'header-safari'); await page.close(); }
}
// At which widths, and in which fonts, does the page move when the Save button changes its words?
export async function jumpWidths(lab) {
  const { page } = await open(lab, { size: 'laptop', touch: true }); await page.evaluate(() => { document.getElementById('stylusBtn').hidden = false; });
  for (const font of ['', '"Liberation Sans", Arial, sans-serif']) { await page.evaluate(f => { let s = document.getElementById('qaFont'); if (!s) { s = document.createElement('style'); s.id = 'qaFont'; document.head.append(s); } s.textContent = f ? '#app *{font-family:' + f + ' !important}' : ''; }, font);
    const bad = [], head = []; for (let w = 640; w <= 1480; w += 10) { await page.setViewportSize({ width: w, height: 900 }); const r = await page.evaluate(() => { const b = document.getElementById('saveBtn'), was = b.textContent, t = {}; for (const l of ['Save', 'Saving…', '✓ Saved', '⚠ Not saved']) { b.textContent = l; t[l] = Math.round(document.getElementById('viewerArea').getBoundingClientRect().top); } b.textContent = was; const o = document.getElementById('signOutBtn').getBoundingClientRect(); return { t: new Set(Object.values(t)).size > 1 && t, cut: o.width && o.right > innerWidth + 1 ? Math.round(o.right - innerWidth) : 0 }; }); if (r.t) bad.push(w); if (r.cut) head.push(w); }
    lab.note('font', font || 'as served', 'page moves at widths', bad.join(' ') || 'none', '| Sign out cut off at', head.join(' ') || 'none'); lab.ok('no width makes the page move (' + (font ? 'Arial-like' : 'as served') + ')', !bad.length); lab.ok('Sign out always fits (' + (font ? 'Arial-like' : 'as served') + ')', !head.length); }
}

// The same toolbar holds the worksheet's name, so its length decides whether a device is on the edge.
export async function jumpByName(lab) {
  const { page } = await open(lab, { size: 'laptop', touch: true }); await page.evaluate(() => { document.getElementById('stylusBtn').hidden = false; const s = document.createElement('style'); s.textContent = '#app *{font-family:"Liberation Sans",Arial,sans-serif !important}'; document.head.append(s); });
  const names = ['Fractions', 'P5 Division', 'Nanyang 2024 SA2', 'P6 Maths Prelim 2025', 'Rosyth P5 Science 2024 WA3', 'Nan Hua Primary P6 Maths Prelim 2025 Paper 2']; const out = {};
  for (const w of [744, 768, 810, 820, 834, 1024, 1080, 1112, 1133, 1180, 1194, 1366]) { await page.setViewportSize({ width: w, height: 900 }); out[w] = await page.evaluate(ns => { const b = document.getElementById('saveBtn'), t = document.getElementById('wsTitle'), was = [b.textContent, t.textContent]; const n = ns.filter(x => { t.textContent = x; return new Set(['Save', '✓ Saved', 'Saving…'].map(l => { b.textContent = l; return Math.round(document.getElementById('viewerArea').getBoundingClientRect().top); })).size > 1; }).length; b.textContent = was[0]; t.textContent = was[1]; return n + ' of ' + ns.length; }, names); }
  lab.note('paper names that make the page move, by screen width (Arial-like letters)', out);
}
