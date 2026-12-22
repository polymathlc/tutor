import { open, press, finished, seen, book, saved, clean, marks, four, row } from '../help.mjs';
/* While a paper is being marked the pupil types a question in 💬 Ask, scrolls the marks and presses 📊 My report. */
export async function markAsIGo(lab) {
  lab.release = 'published'; marks(lab, p => four(p)); const { kid, id, page } = await open(lab, { pages: 4, inkOn: [1, 2] }); await lab.wait(600);
  await lab.shot(page, 'published-marking'); await page.locator('label:has(#cmToggle), #cmToggle').first().click(); lab.note(await lab.text(page, '#cmStatus'));
  await page.evaluate(() => scrollToPage(2)); lab.ok('page 1 checked', await lab.until(page, () => /Page 1 checked/.test(document.getElementById('cmStatus').textContent), null, 20000), await lab.text(page, '#cmStatus')); await lab.shot(page, 'cm-page1');
  await page.evaluate(() => scrollToPage(3)); await lab.until(page, () => /Page 2 checked/.test(document.getElementById('cmStatus').textContent), null, 20000);
  lab.ok('nothing filed or saved', !(await book(lab, kid)).length && !(await seen(page)).items.length); await page.click('#cmReview'); await lab.wait(700); await lab.shot(page, 'cm-review'); lab.note('layers', await page.locator('.cmLayer').count());
  await lab.write(page, 2, [[80, 420], [200, 425], [300, 420]]); await lab.wait(500); lab.ok('a new stroke takes page 2’s feedback off', (await page.locator('.cmLayer').count()) === 1, await lab.text(page, '#cmStatus'));
  await page.evaluate(() => scrollToPage(3)); await lab.wait(700); await press(page); await lab.wait(200); lab.note('mid', await lab.text(page, '#cmStatus')); lab.ok('ends', await finished(lab, page)); await lab.wait(500); const s = await seen(page); lab.note(s, 'asks', lab.asked.map(a => a.p)); await lab.shot(page, 'cm-after-batch');
  lab.ok('16 questions once', s.items.length === 16); lab.ok('4 mistakes', (await book(lab, kid)).length === 4); lab.ok('no provisional layers left', (await page.locator('.cmLayer').count()) === 0);
  await page.click('#backBtn'); await lab.wait(1000); lab.ok('off after leaving', !(await page.evaluate(() => ContinuousMarking.enabled))); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await lab.wait(400); await lab.shot(page, 'cm-reopened'); clean(lab, page);
}
