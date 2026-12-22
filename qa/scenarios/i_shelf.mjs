import { open, press, finished, seen, saved, clean, marks, four } from '../help.mjs';
/* Mark, then ← to the shelf: the paper must be on it. */
async function go(lab, { stroke, wait, release, cm }) {
  lab.release = release || 'classic'; marks(lab, p => four(p)); const { id, page } = await open(lab, { pages: 4, inkOn: [1, 2] });
  await page.evaluate(() => { const q = firebase.firestore.Query.prototype, g = q.get; window.__q = []; q.get = function () { const t = performance.now(), me = this; return g.apply(this, arguments).then(s => { window.__q.push([Math.round(t), Math.round(performance.now()), s.size, s.metadata.fromCache, s.metadata.hasPendingWrites, savingNow]); return s; }, e => { window.__q.push(['ERR', String(e)]); throw e; }); }; });
  if (cm) { await page.locator('label:has(#cmToggle), #cmToggle').first().click(); await page.evaluate(() => scrollToPage(2)); await lab.until(page, () => /Page 1 checked/.test(document.getElementById('cmStatus').textContent), null, 20000); }
  if (stroke) await lab.write(page, 2, [[80, 420], [200, 425], [300, 420]]); await press(page); await finished(lab, page); await lab.wait(wait); await page.evaluate(() => { window.__q = []; });
  await page.click('#backBtn'); await lab.wait(1200); const a = await page.evaluate(() => ({ n: worksheets.length, q: window.__q })); await lab.wait(4000); const b = await page.evaluate(async () => { const s = await db.collection(COLLECTION).where('ownerUid', '==', currentUser.uid).get(); return { n: worksheets.length, again: s.size, cache: s.metadata.fromCache }; });
  lab.note({ stroke, wait, release, cm }, a, b, await saved(lab, id)); lab.ok('the paper is on the shelf', a.n === 1, a); if (a.n !== 1) await lab.shot(page, 'empty-shelf'); clean(lab, page);
}
export const a1 = lab => go(lab, { stroke: true, wait: 500 });
export const a2 = lab => go(lab, { stroke: true, wait: 0 });
export const a3 = lab => go(lab, { stroke: false, wait: 500 });
export const a4 = lab => go(lab, { stroke: true, wait: 2300 });
export const a5 = lab => go(lab, { stroke: true, wait: 500, release: 'published' });
export const a6 = lab => go(lab, { stroke: true, wait: 500, release: 'published', cm: true });
export const a7 = lab => go(lab, { stroke: true, wait: 2300 });
