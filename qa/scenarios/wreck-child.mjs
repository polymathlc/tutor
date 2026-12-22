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
  await page.evaluate(i => { openWorksheet(i); }, b); await lab.wait(500); await page.click('#backBtn'); await lab.wait(400); const v = await page.evaluate(() => view); await lab.wait(6000); const w = await page.evaluate(() => [view, docName]); await lab.shot(page, 'home-then'); lab.ok('← pressed while a paper is opening: the shelf stays', v === 'home' && w[0] === 'home', [v, w]);
  await page.evaluate(() => goHome()); await lab.wait(500); await page.evaluate(i => { openWorksheet(i); }, a); await lab.wait(300); await page.click('#mistakesBtn'); await lab.wait(6000); lab.ok('the mistake book stays too', await page.evaluate(() => view === 'mistake'), await page.evaluate(() => [view, docName]));
}
/* Mei presses ✅ Mark my work and hands the iPad to Jun, who taps the name at the top. */
const handedOver = engine => Object.assign(async lab => {
  marks(lab, async p => { await lab.wait(3500); const { four } = await import('../help-marking.mjs'); return four(p); }); const fam = await lab.student({ name: 'Mei', students: TWO });
  const mei = await lab.worksheet(fam, { name: 'Mei paper', level: 'P5', pageCount: 2, body: { annotations: [ink(1), ink(2)], hints: [], marking: { items: [] }, chat: [], key: KEY } }); await lab.worksheet(fam, { name: 'Jun paper', level: 'P6', pageCount: 1, body: { annotations: [ink(1)], hints: [], marking: { items: [] }, chat: [], key: KEY } });
  const page = await lab.page({ user: fam, engine }); await lab.openWs(page, mei); await page.evaluate(() => openBuddy('marking')); await page.click('#buddyFoot .footRow .btnPrimary'); await lab.until(page, () => marking.running); await lab.wait(800); await page.click('#whoAmI'); await lab.wait(500);
  lab.note('Jun is chosen', await page.evaluate(() => [activeStudent().name, view, marking.running])); lab.ok('the marking goes on behind', await ended(lab, page) && await page.evaluate(() => marking.items.length === 8), await page.evaluate(() => marking.items.length)); await lab.wait(2500);
  const b = await book(lab, fam.uid); lab.ok('Mei’s mistakes are in Mei’s book', b.length > 0 && b.every(m => m.child === 'Mei'), b.map(m => [m.child, m.docName, m.level, m.number]));
  await page.click('#mistakesBtn'); await lab.wait(1500); lab.ok('Jun’s book does not hold them', !await page.evaluate(() => document.querySelectorAll('#mistList .mistCard').length), await page.evaluate(() => [activeStudent().name, document.querySelectorAll('#mistList .mistCard').length])); await lab.shot(page, 'juns-book'); await page.click('#mistBackBtn'); await page.click('#whoAmI'); await lab.wait(500); await page.click('#mistakesBtn'); await lab.wait(1500); lab.ok('and Mei’s does', await page.evaluate(() => document.querySelectorAll('#mistList .mistCard').length > 0), await page.evaluate(() => [activeStudent().name, document.querySelectorAll('#mistList .mistCard').length])); await lab.shot(page, 'meis-book');
  lab.ok('no script errors', !page.errors.length, page.errors);
}, { limit: 90000 });
export const markedAndHandedOver = handedOver(); export const markedAndHandedOverInSafari = handedOver('webkit');
