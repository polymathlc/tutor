import * as save from './a-save.mjs';
import { open, count, drag, S, at, tool, tapAt, scrollTo, clean, pen, body } from '../w.mjs';
const safari = fn => async lab => { lab.engine = 'webkit'; try { await fn(lab); } finally { lab.engine = null; } };
export const reloadInSafari = safari(save.strokeDuringSaveThenReload);
export const switchInSafari = safari(save.strokeDuringSaveThenSwitch);
export const typingInSafari = safari(save.typingAfterAPause);
// The next worksheet is slow to arrive; the pupil goes on writing on the page still in front of them.
export async function writingWhileTheNextOneOpens(lab) {
  const kid = await lab.student(); const other = await lab.worksheet(kid, { name: 'Fractions', body: body() }); const { page, id } = await open(lab, { kid });
  await page.route(/127\.0\.0\.1:9199\/.*alt=media/, async r => { await lab.wait(4000); r.continue().catch(() => {}); });
  await page.click('#filesBtn'); await lab.wait(300); await page.locator('#filesPanel').getByText('Fractions').first().click(); await lab.wait(900); await lab.shot(page, 'opening-next'); lab.note('while the next one is on its way', await S(page), 'side bar open?', await page.locator('#filesPanel').isVisible());
  await drag(page, 1, [[80, 160], [200, 170]]); await lab.wait(300); await drag(page, 1, [[80, 220], [200, 230]]); const wrote = (await S(page)).n; await lab.until(page, i => currentDocId === i, other, 20000); await lab.wait(4000); lab.ok('what was written while the next worksheet opened is saved', await count(lab, id) === wrote, { wrote, server: await count(lab, id) });
}
export async function saveButtonOnAniPadInSafari(lab) {
  for (const size of ['ipad', 'ipadWide']) { const { page } = await open(lab, { size, engine: 'webkit' }); const top = () => page.evaluate(() => [document.getElementById('saveBtn').textContent, Math.round(document.getElementById('viewerArea').getBoundingClientRect().top)]); const a = await top(); await drag(page, 1, [[80, 160], [200, 170]]); const b = await top(); lab.ok('Safari: the page stays put when the Save button changes (' + size + ')', a[1] === b[1], [a, b]); await page.close(); }
}
export async function headerOnAniPad(lab) {
  for (const engine of ['chromium', 'webkit']) for (const size of ['ipad', [768, 1024], [834, 1194], 'ipadWide']) { const { page } = await open(lab, { size, engine }); const r = await page.evaluate(() => { const b = id => { const n = document.getElementById(id); if (!n || !n.checkVisibility()) return null; const q = n.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.right)]; }; const who = [...document.querySelectorAll('header *')].find(n => !n.children.length && /Caius Tan/.test(n.textContent)), logo = [...document.querySelectorAll('header img, header svg, header .logo, #brandHome *')].map(n => n.getBoundingClientRect()).find(q => q.width > 30 && q.width < 60); return { signOut: b('signOutBtn'), who: who && [Math.round(who.getBoundingClientRect().left), who.scrollWidth, who.clientWidth], logo: logo && [Math.round(logo.left), Math.round(logo.right)], wide: innerWidth }; }); lab.ok(engine + ' ' + size + ': Sign out is inside the screen and the name clear of the logo', r.signOut && r.signOut[1] <= r.wide && (!r.who || !r.logo || r.who[0] >= r.logo[1]), r); if (engine === 'webkit' && size === 'ipad') await lab.shot(page, 'header-safari'); await page.close(); }
}
// The interface only the owner sees now.
export async function newLook(lab) {
  lab.release = 'published'; for (const size of ['ipad', 'ipadWide', 'phone']) { const { page, id } = await open(lab, { size, annotations: [pen(1, 80, 100)] }); await lab.wait(500); await lab.shot(page, 'new-' + size); await page.evaluate(() => closeBuddy()); await lab.wait(300); const top = () => page.evaluate(() => [document.getElementById('saveBtn').textContent, Math.round(document.getElementById('viewerArea').getBoundingClientRect().top)]); const a = await top(); await drag(page, 1, [[80, 160], [200, 170]]); const b = await top(); lab.ok('new look: the page stays put when the Save button changes (' + size + ')', a[1] === b[1], [a, b]); lab.ok('it draws and saves', (await S(page)).n === 2 && await lab.until(page, () => !dirty, null, 8000), await S(page)); clean(lab, page); await page.close(); }
}
