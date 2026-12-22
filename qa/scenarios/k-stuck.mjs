import { KEYED, pen, line, ids, until, words, said, label, saved, noErrors, draw } from '../storm-help.mjs';
const COMMITS = /:8080\/.*:commit/;
/* One save hangs on the line. Everything else on the line is fine. */
async function hung(lab, engine) {
  const kid = await lab.student(), a = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), b = await lab.worksheet(kid, { name: 'Banana', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid, engine }); await words(page); await lab.openWs(page, a); await lab.until(page, i => worksheets.some(w => w.id === i), b); await lab.wait(1500);
  let held = 0; await page.route(COMMITS, async r => { if (r.request().method() === 'OPTIONS' || held++) return r.fallback(); await new Promise(go => { page.free = go; }); return r.fallback().catch(() => {}); });   // only the first is held
  await lab.write(page, 1, [[60, 140], [240, 150]]); lab.ok('(the save is stuck, and says so)', await lab.until(page, () => /⚠/.test(document.getElementById('saveBtn').textContent), null, 14000)); return { kid, a, b, page };
}
export async function readsWhileASaveHangs(lab) {
  const { b, page } = await hung(lab); lab.note(await page.evaluate(async i => { const t = performance.now(), out = {}, go = async (n, p) => { try { await Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('8 s')), 8000))]); out[n] = Math.round(performance.now() - t); } catch (e) { out[n] = e.message; } }; await Promise.all([go('doc', db.collection(COLLECTION).doc(i).get()), go('url', storage.ref('tutor-worksheets/' + i + '.pdf').getDownloadURL()), go('list', db.collection(COLLECTION).where('ownerUid', '==', currentUser.uid).get())]); return out; }, b)); page.free(); noErrors(lab, page);
}
/* ← and the same paper opened again: the pupil writes on, and the button says ✓ Saved about writing that is nowhere. */
export async function reopenedWhileASaveHangs(lab, which = 'b') {
  const x = await hung(lab), page = x.page, id = x[which]; await page.click('#backBtn'); await lab.wait(1500); await page.locator('.wsCard', { has: page.locator('h3', { hasText: which === 'b' ? 'Banana' : 'Apple' }) }).locator('button', { hasText: /^(Open|Carry on)$/ }).first().click();
  const open = await lab.until(page, i => view === 'ws' && currentDocId === i && wsEpoch > 1 && !wsOpening, id, 45000); lab.note('open', open, await said(page), page.logs.slice(-3), await page.evaluate(() => [view, currentDocId, wsEpoch, savingNow, saveStuck])); if (!open) { lab.ok('it opens', false); return; }
  await lab.write(page, 1, [[60, 340], [240, 350]]); const seen = []; for (let i = 0; i < 14; i++) { seen.push([await label(page), (await ids(lab, id)).length, await page.evaluate(() => annotations.length)].join(' ')); await lab.wait(1000); }
  lab.ok('the button never says ✓ Saved about a stroke the server has not got', !seen.some(t => { const m = /✓ Saved (\d+) (\d+)/.exec(t); return m && +m[1] < +m[2]; }), seen); await lab.shot(page, 'says-saved-' + which); page.free(); await lab.wait(1500); lab.ok('it lands in the end', await until(lab, async () => (await ids(lab, id)).length === (which === 'b' ? 1 : 2), 30000), await ids(lab, id)); noErrors(lab, page);
}
reopenedWhileASaveHangs.limit = 140000;
export const theSamePaperReopenedWhileASaveHangs = Object.assign(lab => reopenedWhileASaveHangs(lab, 'a'), { limit: 140000 });
