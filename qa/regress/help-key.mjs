/* 🔑 The answer-key check at opening. No AI: the pupil can still work, and the key of a set paper never shows. */
import { clean, down } from '../help-lab.mjs';
// Every page that was ever on the screen, looked at on every frame.
const watch = page => page.evaluate(() => { window.__seen = new Set(); window.__said = []; const t0 = toast; toast = (m, n) => { window.__said.push([m, view === 'ws' ? studentPages().length : 0]); return t0(m, n); }; (function look() { if (view === 'ws') pages.forEach(p => { if (p.wrap.checkVisibility()) window.__seen.add(p.num); }); requestAnimationFrame(look); })(); });
const shown = page => page.evaluate(() => pages.filter(p => p.wrap.checkVisibility()).map(p => p.num).join());
const paused = (lab, page) => lab.until(page, () => view === 'ws' && currentDocId && wsKey.scanPaused, null, 60000);
const setPaper = async (lab, pdf, pageCount) => { const t = await lab.teacher(), id = await lab.worksheet(t, { id: 'oldset', name: 'Old set paper', pdf, pageCount }), w = (await lab.db.collection('tutorWorksheets').doc(id).get()).data(); await lab.db.collection('tutorAssignments').doc(id).set({ ...w, active: true, setBy: 'Mr Chung', guidance: 'method', keyPages: [], keyRows: [], keyScanVersion: 0, createdAt: lab.Timestamp.now() }); };

export async function thePupilsOwnPaperWithNoAi(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid, size: 'ipad' }), good = [lab.ai.chat, lab.ai.gemini]; down(lab); await watch(page);
  await lab.upload(page, { name: 'Maths Homework', pdf: await lab.pdf(3, { key: true }) }); await paused(lab, page);
  lab.ok('the pages show, without the one that calls itself the answer key', await shown(page) === '1,2,3', await shown(page)); lab.ok('“Ready” is said once there is a page to write on', await lab.until(page, () => window.__said.some(m => /^Ready/.test(m[0]) && m[1] > 0)) && await page.evaluate(() => !window.__said.some(m => /^Ready/.test(m[0]) && !m[1])));
  lab.ok('the line says which page is hidden', /Page 4/.test(await lab.text(page, '#keyScanStatus') || '')); await page.click('#keyChip'); lab.ok('the 🔑 window tells the truth about it', /still being checked/.test(await page.locator('#keyPageList .keyRow').nth(3).innerText()) && /part of the worksheet/.test(await page.locator('#keyPageList .keyRow').nth(0).innerText())); await paused(lab, page); await page.click('#keyClose');
  await lab.write(page, 1); [lab.ai.chat, lab.ai.gemini] = good; lab.ai.keyPage = n => ({ kind: n === 4 ? 'key' : 'question', confidence: 0.98 }); await page.evaluate(() => window.dispatchEvent(new Event('online')));
  lab.ok('back online it finishes by itself, with the writing where it was', await lab.until(page, () => !wsKey.scanPending && wsKey.pages.join() === '4' && annotations.length === 1, null, 20000) && await shown(page) === '1,2,3'); clean(lab, page);
}
export async function aSetPaperWithNoAi(lab) {
  await setPaper(lab, await lab.pdf(5, { key: true }), 6); const kid = await lab.student({ level: 'P5', subject: 'math' }); down(lab); const page = await lab.page({ user: kid, size: 'ipad' }); await lab.until(page, () => assignmentsForMe().length === 1); await watch(page);
  await page.evaluate(() => { startAssignment('oldset'); }); await paused(lab, page); await lab.wait(400);
  const s = await page.evaluate(() => [...window.__seen].sort().join()); lab.ok('the pupil has pages to work on; the key and the back half of what nobody checked never show', await shown(page) === '1,2' && s === '1,2', { now: await shown(page), ever: s });
  const line = await lab.text(page, '#keyScanStatus'); lab.ok('the line names the pages held back, and offers no way round', /4, 5, 6/.test(line || '') && !(await page.locator('#keyScanShow').isVisible()), line);
  await page.click('#keyChip'); await lab.wait(300); lab.ok('🔑 does not open for a pupil', !(await page.evaluate(() => !!document.querySelector('#keyModal.open')))); await page.evaluate(() => performSave(true)); const id = await page.evaluate(() => currentDocId);
  await page.click('#backBtn'); await page.evaluate(() => window.__seen.clear()); await page.evaluate(i => openWorksheet(i), id); await paused(lab, page); const again = await page.evaluate(() => [...window.__seen].sort().join()); lab.ok('opened again, the same pages and no others', again === '1,2', again); clean(lab, page);
}
export async function aOnePageSheetTakenForAKey(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); lab.ai.keyPage = () => ({ kind: 'key', confidence: 0.98 }); await lab.upload(page, { name: 'One Pager', pdf: await lab.pdf(1) });
  lab.ok('it is shown, and the check is finished', await lab.until(page, () => view === 'ws' && currentDocId && !wsKey.scanPending && studentPages().length === 1, null, 30000), await shown(page)); clean(lab, page);
}
export async function aPageTheAiIsNotSureOf(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); lab.ai.keyPage = () => ({ kind: 'uncertain', confidence: 0.4 }); await lab.upload(page, { name: 'Blurry' }); await paused(lab, page); lab.ok('it stays hidden, as before', await shown(page) === '');
  await page.click('#keyScanShow'); lab.ok('and “Show my pages” gives the pupil their own paper', await lab.until(page, () => !wsKey.scanPending && studentPages().length === 3, null, 8000), await shown(page)); clean(lab, page);
}
