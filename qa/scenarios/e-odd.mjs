import { KEYED, pen, line, ids, until, words, said, label, saved, noErrors, draw, crash, busy, old } from '../storm-help.mjs';
import * as M from '../help-marking.mjs';
import * as P from '../practice-help.mjs';
const copies = page => page.evaluate(() => Object.keys(localStorage).filter(k => /unsaved/.test(k)));

/* A private window that has neither localStorage nor IndexedDB. */
export async function aWindowThatKeepsNothing(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 });
  const page = await lab.page({ user: kid, init: () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); Object.defineProperty(window, 'indexedDB', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); } });
  await words(page); await lab.until(page, () => worksheets.length === 1); await page.evaluate(i => { openWorksheet(i); }, id); const opened = await lab.until(page, () => view === 'ws' && pages.length && !!currentDocId, null, 15000); lab.ok('the worksheet opens', opened, { said: await said(page), console: page.logs.slice(-6) }); await lab.shot(page, 'private-open'); if (!opened) return;
  await lab.write(page, 1, [[60, 140], [240, 150]]); lab.ok('it saves', await saved(lab, page)); lab.ok('and it is there', (await ids(lab, id)).length === 1);
  await page.context().setOffline(true); await lab.write(page, 1, [[60, 240], [240, 250]]); await lab.until(page, () => /⚠/.test(document.getElementById('saveBtn').textContent), null, 9000);
  const s = (await said(page)).filter(t => /offline|Could not save/i.test(t)); lab.ok('nobody is told it is kept on this device', s.length && !s.some(t => /kept on this device/.test(t)), s); await lab.shot(page, 'private-offline');
  await page.context().setOffline(false); lab.ok('it saves when the line is back', await until(lab, async () => (await ids(lab, id)).length === 2, 40000));
  await page.click('#backBtn'); await P.newBoard(lab, page); await P.line(page, 200); lab.ok('a whiteboard works', await P.saved(lab, page)); await page.context().setOffline(true); await P.line(page, 260); await lab.wait(7000); lab.ok('and says to keep the page open', /keep this page open/i.test(await lab.text(page, '#wbStatus') || ''), await lab.text(page, '#wbStatus')); await page.context().setOffline(false); noErrors(lab, page);
}
/* localStorage full to the brim by the other apps on the address. */
export async function aFullDevice(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await words(page); await lab.openWs(page, id);
  await page.evaluate(() => { let n = 1 << 20, k = 0; while (n > 0) { try { localStorage.setItem('other' + (k++), 'x'.repeat(n)); } catch { n = n >> 1; } } }); const asks = []; page.on('dialog', d => { asks.push(d.message()); d.dismiss().catch(() => {}); });
  await page.context().setOffline(true); await lab.write(page, 1, [[60, 140], [240, 150]]); await lab.until(page, () => /⚠/.test(document.getElementById('saveBtn').textContent), null, 9000); const s = (await said(page)).filter(t => /offline|Could not/i.test(t));
  lab.ok('it does not claim a copy', !(await copies(page)).length && s.length && !s.some(t => /kept on this device/.test(t)), { s, k: await copies(page) }); await lab.shot(page, 'full-device');
  await page.evaluate(() => { signOut(); }); await lab.wait(9000); lab.ok('signing out asks first, and No keeps them in', asks.some(t => /lose it/.test(t)) && await page.evaluate(() => !!currentUser), asks);
  await page.context().setOffline(false); lab.ok('it saves when the line is back', await until(lab, async () => (await ids(lab, id)).length === 1, 40000)); noErrors(lab, page);
}
/* The iPad's clock is wrong: everything a pupil does in a lesson. */
const clock = (name, days) => Object.assign(async lab => {
  M.marks(lab); const kid = await lab.student(), id = await M.paper(lab, kid, { pages: 1 });
  const page = await lab.page({ user: kid, init: `(() => { const off = ${days} * 864e5, R = Date; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } D.UTC = R.UTC; D.parse = R.parse; window.Date = D; })()` }); await words(page);
  await lab.openWs(page, id); await lab.write(page, 1, [[60, 400], [240, 410]]); lab.ok('it saves', await saved(lab, page)); const n = (await ids(lab, id)).length;
  const right = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(right, id); await lab.write(right, 1, [[60, 500], [240, 510]]); await saved(lab, right); await lab.write(page, 1, [[60, 600], [240, 610]]); await saved(lab, page); lab.ok('beside a device whose clock is right', (await ids(lab, id)).length === n + 2, await ids(lab, id));
  await page.evaluate(() => { openBuddy('marking'); runMarking(); }); lab.ok('it marks', await lab.until(page, () => marking.runAt && !marking.running, null, 30000)); await saved(lab, page); await until(lab, async () => (await P.book(lab, kid.uid)).length > 0, 8000); lab.note('book', (await P.book(lab, kid.uid)).length);
  await lab.wait(1500); await lab.shot(page, name + '-marked'); await page.click('#backBtn'); await lab.wait(1500); await lab.shot(page, name + '-home'); lab.note((await lab.text(page, '#wsList') || '').slice(0, 300));
  await right.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); lab.ok('the other device shows the marks', await lab.until(right, () => marking.items.length > 0, null, 8000));
  await right.evaluate(() => { openBuddy('marking'); runMarking({ mode: 'all' }); }); await lab.until(right, () => !marking.running && marking.runAt, null, 30000); await saved(lab, right); const at = (await lab.saved(id)).body.marking.runAt; await lab.openWs(page, id); lab.ok('the later marking stands', await page.evaluate(() => marking.runAt) === at, [await page.evaluate(() => marking.runAt), at]);
  lab.note('said', (await said(page)).slice(-8)); noErrors(lab, page); noErrors(lab, right);
}, { limit: 150000 });
export const aClockAWeekFast = clock('fast', 7);
export const aClockAYearSlow = clock('slow', -365);

/* v1.107 on the iPad, this version on the laptop. */
export async function theLaptopWroteAndWasClosedThenTheOldPadSaved(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: { ...KEYED, annotations: [pen('was')] }, pageCount: 1 });
  const pad = await lab.page({ user: kid, path: old(lab) }); await lab.openWs(pad, id); const lap = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(lap, id); await draw(lap, 'laptop', 300); lab.ok('the laptop says saved', await saved(lab, lap)); await lap.close();
  await draw(pad, 'pad', 400); await lab.until(pad, () => /✓/.test(document.getElementById('saveBtn').textContent), null, 10000); await lab.wait(500); lab.note('on the server after the old one saved', await ids(lab, id));
  const lap2 = await lab.page({ user: kid, context: lap.context(), signIn: false }).catch(() => null) || await lab.page({ user: kid, size: 'laptop' }); await lab.signIn(lap2).catch(() => {}); await lab.openWs(lap2, id); await lab.wait(3000); lab.ok('the laptop’s stroke is still somewhere', (await ids(lab, id)).includes('laptop'), await ids(lab, id)); lab.note('pad errors', pad.errors);
}
/* The old version after the new one put the body in Storage under a new name, and the other way round. */
export async function heavyPapersBetweenVersions(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), lap = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(lap, id);
  await lap.evaluate(() => { annotations.push({ id: 'photo', page: 1, type: 'image', x: 50, y: 400, w: 200, h: 100, src: 'data:image/png;base64,' + 'A'.repeat(700000) }); setDirty(true); }); await saved(lab, lap); const pad = await lab.page({ user: kid, path: old(lab) }); await lab.openWs(pad, id); lab.ok('the old one opens it', (await pad.evaluate(() => annotations.length)) === 1);
  const have = new Set(['photo']); for (let i = 0; i < 6; i++) { const p = i % 2 ? pad : lap, s = (i % 2 ? 'pad' : 'lap') + i; await draw(p, s, 100 + i * 40); have.add(s); await lab.until(p, () => /✓/.test(document.getElementById('saveBtn').textContent) && !dirty, null, 12000); await lab.wait(300); lab.note(i, await ids(lab, id)); }
  await draw(lap, 'last', 700); have.add('last'); await saved(lab, lap); const now = await ids(lab, id); lab.ok('every stroke of both is there while the laptop has it open', [...have].every(x => now.includes(x)), now); noErrors(lab, lap);
}
heavyPapersBetweenVersions.limit = 180000;
