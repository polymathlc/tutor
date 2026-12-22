/* Round two, saving: a request that is never answered, the label over the next paper, what the shelf knows, an older version beside this one. */
import { KEYED, COMMIT, FILES, pen, gate, line, ink, on, label, listed, words, said, noErrors, quiet } from '../saving-help.mjs';
import * as M from '../help-marking.mjs';
const card = (page, name) => page.locator('.wsCard', { has: page.locator('h3', { hasText: name }) }).locator('button', { hasText: /^(Open|Carry on)$/ }).first();
const two = async (lab, o = {}) => { const kid = await lab.student(), a = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), b = await lab.worksheet(kid, { name: 'Banana', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid, ...o }); await words(page); await lab.openWs(page, a); await listed(lab, page, b); return { kid, a, b, page }; };
const next = async (lab, page, id) => { await page.click('#backBtn'); await card(page, 'Banana').click(); return lab.until(page, i => view === 'ws' && currentDocId === i, id, 45000); };

/* STORM-1. The iPad changed wifi as the save left: that one request is never answered, every later one is. */
async function oneIsNeverAnswered(lab, o) {
  const { a, b, page } = await two(lab, o); let free = null, n = 0; await page.route(COMMIT, async r => { if (r.request().method() === 'OPTIONS' || n++) return r.fallback().catch(() => {}); await new Promise(go => { free = go; }); return r.fallback().catch(() => {}); });
  const t = Date.now(); await line(lab, page, 140); await on(lab, async () => !!free); lab.ok('another paper opens', await next(lab, page, b), await said(page)); lab.ok('and the stroke is saved by itself', await on(lab, async () => await ink(lab, a) === 1, 50000 - (Date.now() - t)), Math.round((Date.now() - t) / 1000) + ' s'); free(); noErrors(lab, page);
}
export const aSaveThatIsNeverAnswered = lab => oneIsNeverAnswered(lab);
export const theSameInSafari = lab => oneIsNeverAnswered(lab, { engine: 'webkit' });
/* STORM-2. A photo on its way up slowly; the pupil goes on to the next paper and writes there. */
export async function theLabelIsAboutThePaperOnScreen(lab) {
  const { a, b, page } = await two(lab), g = await gate(page, FILES, r => r.method() !== 'GET' && /body/.test(decodeURIComponent(r.url())));
  await page.evaluate(() => { annotations.push({ id: 'photo', page: 1, type: 'image', x: 50, y: 400, w: 200, h: 100, src: 'data:image/png;base64,' + 'A'.repeat(700000) }); setDirty(true); }); lab.ok('(the photo is on its way, and says so)', await g.waiting() && await lab.until(page, () => /⚠/.test(document.getElementById('saveBtn').textContent)));
  lab.ok('the next paper opens', await next(lab, page, b), await said(page)); await line(lab, page, 340); const seen = []; for (let i = 0; i < 18; i++) { seen.push(await label(page)); await lab.wait(500); } lab.ok('it never says ✓ Saved about a stroke the server has not got', !seen.some(t => /✓/.test(t)) && await ink(lab, b) === 0, seen); lab.ok('and says ⚠ after a few seconds', /⚠/.test(seen.at(-1)), seen); lab.ok('with a button that can be pressed', await page.evaluate(() => !document.getElementById('saveBtn').disabled));
  g.open(); lab.ok('both land', await on(lab, async () => await ink(lab, b) === 1 && await ink(lab, a) === 1, 40000)); lab.ok('and then it says so', await quiet(lab, page), await label(page)); noErrors(lab, page);
}
/* STORY-1, MARKS-9. Marked, then straight to the book, the shelf and My progress. */
export async function marksJustMadeCountAtOnce(lab) {
  M.marks(lab); const { page } = await M.start(lab, { pages: 1 }); await M.press(page); await M.ended(lab, page); await page.evaluate(() => document.querySelector('.adv-celebration')?.remove()); await page.click('#mistakesBtn');
  lab.ok('the tracker counts it', await lab.until(page, () => /across 1 marked paper/.test(document.getElementById('lotHost').innerText)), (await lab.text(page, '#lotHost') || '').slice(0, 300)); await page.click('#mistBackBtn'); lab.ok('so does its card', await lab.until(page, () => /\d\/4/.test(document.querySelector('#wsList .wsCard').innerText)), await lab.text(page, '#wsList .wsCard'));
  await page.click('#progressBtn'); lab.ok('and My progress', /Division|objective/i.test(await lab.text(page, '#progressBody')) && !/Nothing to add up yet/.test(await lab.text(page, '#progressBody')), (await lab.text(page, '#progressBody')).slice(0, 200)); noErrors(lab, page);
}
/* STORM-11. v1.107 on the old iPad wrote its whole body over what this device had saved, after this device closed the paper. */
export async function whatAnOlderVersionWroteOver(lab) {
  const was = { ...KEYED, annotations: [pen('was'), pen('rubbed', 180)] }, { page, a } = await two(lab), doc = lab.db.collection('tutorWorksheets').doc(a); await page.click('#backBtn'); await doc.update({ body: JSON.stringify(was), updatedAt: lab.Timestamp.now() }); await lab.openWs(page, a);
  await page.evaluate(() => { annotations = annotations.filter(x => x.id !== 'rubbed'); annotations.push({ id: 'laptop', page: 1, type: 'pen', color: '#1A1A1A', width: 3, points: [{ x: 60, y: 300 }, { x: 200, y: 306 }] }); renderAllOverlays(); setDirty(true); }); await quiet(lab, page); await page.click('#backBtn');
  await doc.update({ body: JSON.stringify({ ...was, annotations: [...was.annotations, pen('pad', 400)] }), updatedAt: lab.Timestamp.now() }); await lab.openWs(page, a); const have = await page.evaluate(() => annotations.map(x => x.id).sort().join());
  lab.ok('both devices’ writing is there, and what was rubbed out stays gone', have === 'laptop,pad,was', have); lab.ok('and it is saved', await on(lab, async () => await ink(lab, a) === 3)); await quiet(lab, page); await page.click('#backBtn');
  // …but a paper cleared over there on purpose stays clear.
  await doc.update({ body: JSON.stringify(KEYED), attempts: 2, updatedAt: lab.Timestamp.now() }); await lab.openWs(page, a); lab.ok('↻ Practise again on the old one is not undone', await page.evaluate(() => annotations.length) === 0); await page.click('#backBtn');
  await page.click('#signOutBtn'); await lab.until(page, () => !currentUser); lab.ok('nothing of it is left after signing out', await page.evaluate(() => !Object.keys(localStorage).some(k => /landed/.test(k)))); noErrors(lab, page);
}
/* STORM-12. Site data blocked. */
export async function aBrowserThatKeepsNothing(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid, init: () => { for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); } });
  await words(page); await listed(lab, page, id); await page.evaluate(i => { openWorksheet(i); }, id); lab.ok('the worksheet opens', await lab.until(page, () => view === 'ws' && pages.length && !!currentDocId, null, 15000), await said(page)); await line(lab, page, 140); lab.ok('it saves', await quiet(lab, page) && await ink(lab, id) === 1); noErrors(lab, page);
}
