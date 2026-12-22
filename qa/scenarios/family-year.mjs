import { KEYED, noErrors, mistake, CAT, ANN, BEN, THREE, home, be, shelf, doc, setPaper, diag, moveTo, bookIds, roster, who } from '../family-help.mjs';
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

const year = async (lab, moves) => { for (const [i, L] of moves) { const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await lab.until(T, () => currentUser && worksheetsLoaded); await moveTo(lab, T, CAT, i, L); await T.context().close(); } };
/* After January Ann (now P6) presses Start fresh: Ben's old questions must stay. */
export async function startFreshAfterJanuary(lab) {
  await lab.teacher(); const fam = await lab.student({ name: CAT, students: THREE }), M = (id, level, docId) => mistake(lab, fam.uid, { id, level, docId, key: docId + '|1|1', topic: 'T' + id }); await M('annGone', 'P5', 'x'); for (const i of [1, 2, 3]) await M('benGone' + i, 'P6', 'y' + i);
  await year(lab, [[0, 'P4'], [1, 'P6'], [2, 'S1']]); lab.ok('(moved)', await roster(lab, fam.uid) === 'Cat P4,Ann P6,Ben S1'); const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await be(lab, page, BEN); await page.click('#mistakesBtn'); await lab.wait(1200); lab.ok('Ben’s old questions are in Ben’s book', /benGone1/.test(await bookIds(page)), await bookIds(page)); await lab.shot(page, 'fresh-ben-book'); await page.click('#mistBackBtn');
  await be(lab, page, ANN); await page.click('#mistakesBtn'); await lab.wait(1200); await page.click('#mistFresh'); await lab.until(page, () => /freshGo/.test(document.getElementById('freshGo').id) && !/Counting/.test(document.getElementById('freshModal').innerText)); await lab.wait(500); await lab.shot(page, 'fresh-ann'); lab.note('it says', (await page.locator('#freshModal').innerText()).replace(/\s+/g, ' ')); const box = page.locator('#freshModal input[type=checkbox]'); if (await box.count()) await box.first().check(); await page.click('#freshGo'); await lab.wait(3500);
  const left = (await lab.db.collection('users').doc(fam.uid).collection('mistakes').get()).docs.map(d => d.id).join(); lab.ok('Ann’s Start fresh leaves Ben’s questions', /benGone1/.test(left) && /benGone3/.test(left), left || 'nothing left'); noErrors(lab, page);
}
startFreshAfterJanuary.limit = 150000;
/* One stray paper of a level nobody is in (a level chosen wrongly at first and put right): nobody's old papers are named. */
export async function oneStrayPaper(lab) {
  await lab.teacher(); const fam = await lab.student({ name: CAT, students: THREE }), W = (name, level, subject = 'math') => lab.worksheet(fam, { name, level, subject, pageCount: 1, body: KEYED }); await W('AnnStray', 'P4'); await W('AnnOld', 'P5'); const b = await W('BenOld', 'P6'); await year(lab, [[0, 'P4'], [1, 'P6'], [2, 'S1']].reverse()); const d = await doc(lab, b); lab.note('Ben’s paper says', d.child, d.children);
  const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await be(lab, page, BEN); const s = await shelf(page); lab.ok('Ben still has his P6 paper', /BenOld/.test(s), s.replace(/\s+/g, ' ').slice(0, 260)); await lab.shot(page, 'stray-ben', { full: true }); await be(lab, page, ANN); lab.note('Ann’s shelf', (await shelf(page)).replace(/\s+/g, ' ').slice(0, 300)); noErrors(lab, page);
}
oneStrayPaper.limit = 120000;
/* What each has earned goes up with them. */
async function theAdventureGoesUpToo(lab) {
  await lab.teacher(); const fam = await lab.student({ name: CAT, students: THREE }), C = lab.require('./gamification-core'); for (const [n, xp] of [[CAT, 300], [ANN, 700], [BEN, 1100]]) { const k = C.learnerKey(fam.uid, n); await lab.db.collection('tutorGameProfiles').doc(k).set({ ...C.initialProfile({ uid: fam.uid, learnerKey: k }), xp, completed: 9 }); }
  await year(lab, [[0, 'P4'], [1, 'P6'], [2, 'S1']]); const page = await lab.page({ user: fam, size: 'ipadWide', engine: 'webkit' }); await home(lab, page); for (const [n, xp] of [[BEN, 1100], [CAT, 300], [ANN, 700]]) { await be(lab, page, n); lab.ok(n + ' has ' + xp, await lab.until(page, x => (document.getElementById('homeSignedIn').innerText.replace(/,/g, '')).includes(String(x)), xp, 9000)); } await lab.shot(page, 'adventure-ann'); noErrors(lab, page);
}
theAdventureGoesUpToo.limit = 120000;

/* February: Ben, now in Sec 1, deletes last year's paper. His old questions (filed before v1.109) stay his. */
export async function benTidiesLastYearsPaper(lab) {
  await lab.teacher(); const fam = await lab.student({ name: CAT, students: THREE }), b = await lab.worksheet(fam, { name: 'BenOld', level: 'P6', pageCount: 1, body: KEYED }), M = (id, level, docId) => mistake(lab, fam.uid, { id, level, docId, key: docId + '|1|' + id, topic: 'T' + id }); await M('ben1', 'P6', b); await M('ben2', 'P6', b);
  await year(lab, [[0, 'P4'], [1, 'P6'], [2, 'S1']]); const page = await lab.page({ user: fam, size: 'ipad', engine: 'webkit' }); await home(lab, page); await be(lab, page, BEN); const see = async () => { await page.click('#mistakesBtn'); await lab.wait(1300); const x = await bookIds(page); await page.click('#mistBackBtn'); await home(lab, page); return x; }; lab.ok('(Ben has his two questions)', await see() === 'ben1,ben2');
  await page.locator('#wsList .wsCard button', { hasText: 'Delete' }).first().click(); await lab.until(page, () => document.getElementById('delModal').classList.contains('open')); lab.note('the window says', (await page.locator('#delModal').innerText()).replace(/\s+/g, ' ')); await lab.shot(page, 'ben-delete'); const box = page.locator('#delModal input[type=checkbox]'); if (await box.count()) await box.first().check(); await page.locator('#delModal button', { hasText: /Delete/ }).last().click(); await lab.until(page, () => !worksheets.length); await lab.wait(1200); const mine = await see(); lab.ok('Ben still has them', mine === 'ben1,ben2', mine || 'nothing'); await be(lab, page, ANN); const hers = await see(); lab.ok('and Ann has not', hers === '', hers); noErrors(lab, page);
}
benTidiesLastYearsPaper.limit = 120000;
