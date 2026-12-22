import { KEYED, noErrors, mistake, CAT, ANN, BEN, THREE, home, be, shelf, doc, setPaper, diag, moveTo, bookIds, roster, who } from './family-help.mjs';
const names = { [CAT]: 'Cat', [ANN]: 'Ann', [BEN]: 'Ben' };
async function look(lab, page, tag, shots) {
  const out = {}; for (const n of [CAT, ANN, BEN]) { lab.ok(tag + ': can be ' + names[n], await be(lab, page, n)); const s = await shelf(page); await page.click('#mistakesBtn'); await lab.until(page, () => view === 'mistake'); await lab.wait(900); const b = await bookIds(page); if (shots) await lab.shot(page, tag + '-book-' + names[n]); await page.click('#mistBackBtn'); await home(lab, page); out[n] = { papers: ['CatOld', 'AnnOld', 'AnnGone', 'BenOld', 'BenScience', 'CatNew'].filter(x => s.includes(x)).join(), book: b }; if (shots) await lab.shot(page, tag + '-home-' + names[n], { full: true });
    await page.click('#progressBtn'); await lab.wait(500); out[n].prog = (await page.locator('#progressBody').innerText()).replace(/\s+/g, ' ').slice(0, 420); if (shots) await lab.shot(page, tag + '-prog-' + names[n]); await page.click('#progClose'); }
  lab.note(tag, out); return out;
}
/* Three children, October to February, with records from before v1.109: no child on papers or mistakes, some of papers since deleted. */
export async function januaryForThree(lab) {
  const t = await lab.teacher(); for (const [id, level, subject] of [['a5', 'P5', 'math'], ['a6', 'P6', 'math'], ['a4', 'P4', 'science'], ['as', 'S1', 'math']]) await setPaper(lab, id, { name: 'Set ' + level, level, subject });
  const fam = await lab.student({ name: CAT, students: THREE }); const W = (name, level, subject, x) => lab.worksheet(fam, { name, level, subject, pageCount: 1, body: KEYED, extra: diag(level, x, 1, 2, subject) });
  const c = await W('CatOld', 'P3', 'science', 'Magnets'), a = await W('AnnOld', 'P5', 'math', 'Ratio'), b = await W('BenOld', 'P6', 'math', 'Circles');
  const M = (id, level, subject, docId, x = {}) => mistake(lab, fam.uid, { id, level, subject, docId, key: docId + '|1|1', topic: 'T' + id, docName: id, ...x });
  await M('catOnShelf', 'P3', 'science', c); await M('catPaperGone', 'P3', 'science', 'gonec'); await M('annOnShelf', 'P5', 'math', a); await M('annPaperGone', 'P5', 'math', 'gonea'); await M('benOnShelf', 'P6', 'math', b); await M('benPaperGone', 'P6', 'math', 'goneb'); await M('benNamedGone', 'P6', 'math', 'goned', { child: BEN });
  const page = await lab.page({ user: fam, size: 'ipad', engine: 'webkit' }); await home(lab, page); const before = await look(lab, page, 'december', false);
  lab.ok('(December: each has their own)', before[BEN].book === 'benNamedGone,benOnShelf,benPaperGone' && before[ANN].book === 'annOnShelf,annPaperGone', before);
  const T = await lab.page({ user: t, size: 'laptop' }); await moveTo(lab, T, CAT, 0, 'P4'); await T.evaluate(() => closePeople && closePeople()).catch(() => {}); await T.reload(); await lab.until(T, () => currentUser && worksheetsLoaded); await moveTo(lab, T, CAT, 1, 'P6'); await lab.shot(T, 'teacher-family-row'); await T.reload(); await lab.until(T, () => currentUser && worksheetsLoaded); await moveTo(lab, T, CAT, 2, 'S1'); lab.ok('(all moved)', await roster(lab, fam.uid) === 'Cat P4,Ann P6,Ben S1', await roster(lab, fam.uid));
  await page.reload(); await home(lab, page); const after = await look(lab, page, 'january', true);
  for (const n of [CAT, ANN, BEN]) { lab.ok('January: ' + names[n] + '’s shelf has all it had', after[n].papers === before[n].papers, [before[n].papers, after[n].papers]); lab.ok('January: ' + names[n] + '’s mistake book has all it had, and nobody else’s', after[n].book === before[n].book, [before[n].book, after[n].book]); }
  noErrors(lab, page); noErrors(lab, T);
}
januaryForThree.limit = 240000;
/* One child on the sign-in goes up from P5; then a brother joins the sign-in in P5. */
export async function aBrotherJoins(lab) {
  const t = await lab.teacher(), one = await lab.student({ name: 'Dan Lee', students: [{ name: 'Dan Lee', level: 'P5', subject: 'math' }] }), ref = lab.db.collection('studentProfiles').doc(one.uid);
  const a = await lab.worksheet(one, { name: 'DanOld', level: 'P5', pageCount: 1, body: KEYED, extra: diag('P5', 'Ratio', 1, 2) }); await mistake(lab, one.uid, { id: 'danOne', docId: a, level: 'P5' });
  const page = await lab.page({ user: one, size: 'ipad' }); await home(lab, page); const T = await lab.page({ user: t, size: 'laptop' }); await moveTo(lab, T, 'Dan Lee', 0, 'P6'); await page.reload(); await home(lab, page); lab.ok('(Dan in P6 has his P5 paper)', /DanOld/.test(await shelf(page)));
  lab.note('is there a way for a parent or the teacher to add a brother?', await T.evaluate(() => [...document.querySelectorAll('#peopleModal button, .centreModal button')].map(b => b.textContent.trim()).filter(Boolean)));
  await ref.update({ 'tutorOnboard.students': [{ name: 'Dan Lee', level: 'P6', subject: 'math' }, { name: 'Eli Lee', level: 'P5', subject: 'math' }] }); await page.reload(); await home(lab, page); await be(lab, page, 'Dan Lee'); await lab.shot(page, 'dan'); const d = await shelf(page); lab.ok('Dan still has his old paper', /DanOld/.test(d), d.slice(0, 300)); lab.ok('and his mistake', await page.evaluate(() => loadMistakes(true).then(() => myMistakes().length)) === 1);
  await be(lab, page, 'Eli Lee'); const e = await shelf(page); lab.ok('Eli does not have it', !/DanOld/.test(e), e.slice(0, 300)); await lab.shot(page, 'eli'); lab.note('named', (await doc(lab, a)).child); noErrors(lab, page);
}
aBrotherJoins.limit = 120000;
