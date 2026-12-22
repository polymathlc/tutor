import { KEYED, line, ids, until, words, said, label, saved, noErrors, draw, crash, set, busy } from '../storm-help.mjs';
import * as M from '../help-marking.mjs';
import * as P from '../practice-help.mjs';
const quietClean = lab => {};   // the tidy-up line answers {} for what it has no stand-in for

/* The marks come back, and the line dies before the book is written. The tab is then closed. */
export async function theLineDiesAsTheMarksLand(lab) {
  M.marks(lab); const { kid, id, page } = await M.start(lab, { pages: 1 }); await words(page); const n = await line(page, /:8080\//);
  const d = M.door(); M.marks(lab, async p => { await d; return M.four(p); }); await page.evaluate(() => { runMarking(); }); await until(lab, () => lab.asked.length > 0); n.set('dead'); d.open();
  await lab.until(page, () => marking.items.length === 4 && marking.runAt); await lab.wait(35000); await lab.shot(page, 'marks-line-dead'); lab.note('35 s later', await busy(page), await said(page), await label(page), await page.evaluate(() => [_markFiling, document.getElementById('markProgress').classList.contains('on')]));
  lab.ok('nothing still says it is working on the mistake book', !await page.evaluate(() => document.getElementById('markProgress').classList.contains('on')), await lab.text(page, '#markProgress'));
  await page.close(); const p2 = await lab.page({ user: kid }); await lab.openWs(p2, id); await lab.wait(3000); const st = await p2.evaluate(() => marking.items.filter(i => i.verdict === 'wrong').length), book = await P.book(lab, kid.uid);
  lab.ok('every wrong answer on the marked paper is in the book', st > 0 ? book.length === st : book.length === 0, { wrongOnPaper: st, inBook: book.length }); noErrors(lab, p2);
}
theLineDiesAsTheMarksLand.limit = 170000;
/* The same with a line that is refused, then good again: nobody reloads anything. */
export async function oneMistakeRefused(lab) {
  M.marks(lab, p => JSON.stringify({ questions: [1, 2, 3, 4].map(q => M.row(p, q, { verdict: 'wrong', marks: '0/2' })) })); const { kid, id, page } = await M.start(lab, { pages: 1 }); await words(page);
  await page.evaluate(() => { const c = Object.getPrototypeOf(db.collection('x').doc('y')), real = c.set; let k = 0; c.set = function (d, o) { if (/mistakes\//.test(this.path) && d.key && ++k === 2) return Promise.reject(Object.assign(new Error('unavailable'), { code: 'unavailable' })); return real.call(this, d, o); }; });
  await page.evaluate(() => runMarking()); await M.ended(lab, page); await lab.wait(2500); const b = await P.book(lab, kid.uid); lab.note('in the book', b.length, await said(page));
  lab.ok('four wrong answers, four in the book (or the pupil is told)', b.length === 4 || (await said(page)).some(t => /could not/i.test(t)), { n: b.length, said: await said(page) }); await lab.shot(page, 'one-refused');
  await page.click('#backBtn'); await lab.wait(1000); await lab.openWs(page, id); await lab.wait(3000); lab.note('after reopening', (await P.book(lab, kid.uid)).length); noErrors(lab, page);
}
/* A question already sorted and tidied, marked again while the line is down. */
export async function markedAgainWithTheLineDown(lab) {
  M.marks(lab, p => JSON.stringify({ questions: [1, 2, 3, 4].map(q => M.row(p, q, { verdict: 'wrong', marks: '0/2' })) })); const { kid, id, page } = await M.start(lab, { pages: 1 }); await words(page);
  await page.evaluate(() => runMarking()); await M.ended(lab, page); await until(lab, async () => (await P.book(lab, kid.uid)).length === 4); await lab.wait(3000);
  const col = lab.db.collection('users').doc(kid.uid).collection('mistakes'), b = await P.book(lab, kid.uid); for (const m of b) await col.doc(m.id).update({ cleared: true, blocks: [{ type: 'text', text: 'SET OUT ' + m.number }], imagePath: 'x/' + m.number + '.jpg', clean: { v: 1, state: 'done' } });
  await page.click('#mistakesBtn').catch(() => {}); await page.evaluate(() => { showView('mistake'); loadMistakes(); }); await lab.until(page, () => mistakes.length === 4 && mistakes.every(m => m.cleared)); await page.evaluate(() => showView('ws'));
  // The book is looked at once with no internet, then marking runs while the line is only good enough for the AI.
  await page.context().setOffline(true); await page.evaluate(() => loadMistakes(true)); await lab.wait(11000); lab.note('in memory after looking offline', await page.evaluate(() => mistakes.length)); await page.context().setOffline(false);
  const n = await line(page, /:8080\//); n.set('refuse'); await page.evaluate(() => { runMarking({ mode: 'all' }); }); await lab.until(page, () => marking.runAt && !marking.running, null, 30000); await lab.wait(15000); n.set('ok'); await lab.wait(12000);
  const c = await P.book(lab, kid.uid); lab.ok('what was sorted is still sorted, with its pictures', c.length === 4 && c.every(m => m.cleared && m.blocks.length && m.imagePath), c.map(m => [m.number, m.cleared, m.blocks.length, m.imagePath])); noErrors(lab, page);
}
markedAgainWithTheLineDown.limit = 180000;
/* The teacher's copy of the book, after a look with no internet. */
export async function theMirrorAfterALookOffline(lab) {
  const kid = await lab.student(); for (let i = 0; i < 3; i++) await P.mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i }); const page = await lab.page({ user: kid }); await P.openBook(lab, page, 3); await page.evaluate(() => { mistakeMirrorSync(); }); await lab.wait(3500);
  const row = async () => { const r = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data(); return Object.fromEntries(Object.entries(r).filter(([k]) => /mist/i.test(k)).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])); }; lab.note('mirror', await row());
  await page.context().setOffline(true); await page.evaluate(() => loadMistakes()); await lab.wait(12000); await page.evaluate(() => { mistakeMirrorSync(); }); await page.context().setOffline(false); await lab.wait(9000); lab.note('mirror after', await row(), await page.evaluate(() => mistakes.length)); noErrors(lab, page);
}
