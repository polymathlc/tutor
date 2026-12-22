import { askHint, hintDone, clean } from '../h.mjs';
// Safari's engine: does the app sign in, list and open here at all? (diagnosis for the lab)
export async function safariOpens(lab) {
  const kid = await lab.student({}), id = await lab.worksheet(kid, { pageCount: 2 }), t = Date.now();
  const page = await lab.page({ user: kid, engine: 'webkit' }); const ok = await lab.until(page, () => worksheets.length, null, 40000); lab.note('list', ok, Date.now() - t, page.logs.slice(0, 8), page.errors, page.leaks);
  if (ok) { await lab.openWs(page, id); await askHint(lab, page); lab.ok('hint in Safari', await hintDone(lab, page)); await lab.wait(400); await lab.shot(page, 'safari-hint'); } clean(lab, page);
}
