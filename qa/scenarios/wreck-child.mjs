import { live, plan, labelled, told } from '../wreck-kit.mjs';
import { KEY, marks, ink, ended } from '../help-marking.mjs';
import { book } from '../practice-help.mjs';
const TWO = [{ name: 'Mei', level: 'P5', subject: 'both' }, { name: 'Jun', level: 'P6', subject: 'math' }];
/* A paper is on its way when the other child is chosen. */
const switched = engine => async lab => {
  marks(lab); const fam = await lab.student({ name: 'Mei', students: TWO }), of = (level, name) => lab.worksheet(fam, { name, level, pageCount: 1, body: { annotations: [ink(1)], hints: [], marking: { items: [] }, chat: [], key: KEY } }), mei = await of('P5', 'Mei paper'); await of('P6', 'Jun paper');
  const page = await lab.page({ user: fam, engine }); await lab.until(page, i => worksheets.some(w => w.id === i), mei); let slow = true; await page.route(/firebasestorage\.googleapis\.com|127\.0\.0\.1:9199/, async r => { if (slow) await lab.wait(2500); return r.fallback().catch(() => {}); });
  await page.evaluate(i => { openWorksheet(i); }, mei); await lab.wait(700); await page.click('#whoAmI'); await lab.wait(300); lab.note('now', await page.evaluate(() => [activeStudent().name, view, document.getElementById('toast').textContent])); await lab.until(page, () => view === 'ws', null, 9000); await lab.wait(800);
  const s = await page.evaluate(() => [activeStudent().name, view, view === 'ws' ? docName : '']); await lab.shot(page, 'after-switching-' + (engine || 'chromium')); lab.ok('Mei’s paper does not open for Jun', s[1] !== 'ws', s); slow = false;
  if (s[1] === 'ws') { await page.evaluate(() => openBuddy('marking')); await page.click('#buddyFoot .footRow .btnPrimary'); await ended(lab, page); await lab.wait(1500); const b = await book(lab, fam.uid); lab.ok('what was wrong on Mei’s paper is in Mei’s book', b.length > 0 && b.every(m => m.child === 'Mei'), b.map(m => [m.child, m.docName, m.level])); }
  lab.ok('no script errors', !page.errors.length, page.errors);
};
export const theOtherChildWasChosen = switched();
export const theOtherChildInSafari = switched('webkit');
/* ← pressed while the next paper is on its way. */
export async function homeWasPressed(lab) {
  const kid = await lab.student(), of = name => lab.worksheet(kid, { name, pageCount: 1, body: { annotations: [ink(1)], hints: [], marking: { items: [] }, chat: [], key: KEY } }), a = await of('One'), b = await of('Two'); const page = await lab.page({ user: kid }); await lab.openWs(page, a); await page.route('https://firebasestorage.googleapis.com/**', async r => { await lab.wait(2500); return r.fallback().catch(() => {}); });
  await page.evaluate(i => { openWorksheet(i); }, b); await lab.wait(500); await page.click('#backBtn'); await lab.wait(400); const v = await page.evaluate(() => view); await lab.wait(6000); lab.note('home pressed while a paper is opening: view then', v, 'six seconds later', await page.evaluate(() => [view, docName]));
  await page.evaluate(() => goHome()); await lab.wait(500); await page.evaluate(i => { openWorksheet(i); }, a); await lab.wait(300); await page.click('#mistakesBtn'); await lab.wait(6000); lab.note('mistake book opened while a paper is opening', await page.evaluate(() => [view, docName]));
}
