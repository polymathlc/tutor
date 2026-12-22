import { open, press, finished, seen, saved, clean, marks, four } from '../help.mjs';
/* Write, let it save itself, write once more, press ← : the paper must be on the shelf. (The save and the list are asked for together.) */
const go = marked => async lab => {
  marks(lab, p => four(p)); const { id, page } = await open(lab, { pages: 3, inkOn: [1] }); await lab.write(page, 1, [[80, 420], [200, 425], [300, 420]]); if (marked) { await press(page); await finished(lab, page); }
  await lab.until(page, () => /Saved/.test(document.getElementById('saveBtn').textContent), null, 9000); await lab.wait(1200); await lab.write(page, 1, [[80, 520], [200, 525], [300, 520]]); await page.click('#backBtn'); await lab.wait(4000);
  const n = await page.evaluate(() => worksheets.length); lab.note('on the shelf', n, 'in the database', !!(await saved(lab, id)).ink); await page.evaluate(() => { const h = [...document.querySelectorAll('h2,h3,.shelfHead,.wsCard')].find(x => /worksheet/i.test(x.innerText) && x.checkVisibility()); (h || document.body).scrollIntoView(); }); await lab.shot(page, 'shelf-' + n, { full: true });
  lab.ok('the paper is on the shelf after ←', n === 1, n); clean(lab, page);
};
export const shelfAfterWriting = go(false);
export const shelfAfterMarking = go(true);
export const shelfAfterWritingAgain = go(false);
/* The same steps with the save waited for: this shows the cause, and passes today. */
export async function shelfWhenTheSaveIsWaitedFor(lab) {
  const { page } = await open(lab, { pages: 3, inkOn: [1] }); await lab.write(page, 1, [[80, 420], [200, 425], [300, 420]]); await lab.until(page, () => /Saved/.test(document.getElementById('saveBtn').textContent), null, 9000); await lab.wait(1200); await lab.write(page, 1, [[80, 520], [200, 525], [300, 520]]);
  await page.evaluate(async () => { await performSave(true); }); await page.click('#backBtn'); await lab.wait(4000); lab.ok('on the shelf', (await page.evaluate(() => worksheets.length)) === 1); clean(lab, page);
}
