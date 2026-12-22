import { setup, tab, askHint, hintDone, clean } from '../h.mjs';
export async function safariOpens(lab) {
  const kid = await lab.student({}), id = await lab.worksheet(kid, { pageCount: 2 }), t = Date.now();
  const page = await lab.page({ user: kid, engine: 'webkit' }); lab.note('list', await lab.until(page, () => worksheets.length, null, 40000), Date.now() - t, page.logs.slice(0, 8));
  if (await page.evaluate(() => worksheets.length)) { await lab.openWs(page, id); await askHint(lab, page); lab.ok('hint in Safari', await hintDone(lab, page)); await lab.wait(400); await lab.shot(page, 'safari-hint'); } clean(lab, page);
}
export async function safariAgain(lab) { return safariOpens(lab); }
