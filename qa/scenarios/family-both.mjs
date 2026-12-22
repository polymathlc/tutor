import { noErrors, line, savedQuiet, on, words, said, press, ended, marks, Q, R, until, book, mistake, KEY, ink, KEYED, CAT, ANN, BEN, THREE, home, be, shelf, doc, setPaper, bookIds, who } from './family-help.mjs';
import { go, status } from '../live-help.mjs';
import { ask, consults, join, linked } from '../class-help.mjs';
/* Ann on the iPad and Ben on the laptop, both in a live lesson. */
export async function twoLessonsAtOnce(lab) {
  const fam = await lab.student({ name: CAT, students: THREE }), a = await lab.worksheet(fam, { name: 'AnnOld', pageCount: 1, body: KEYED, extra: { child: ANN } }), b = await lab.worksheet(fam, { name: 'BenOld', level: 'P6', pageCount: 1, body: KEYED, extra: { child: BEN } });
  const A = await lab.page({ user: fam, size: 'ipad' }), B = await lab.page({ user: fam, size: 'laptop' }); await Promise.all([home(lab, A), home(lab, B)]); await be(lab, A, ANN); await be(lab, B, BEN); await words(A); await lab.openWs(A, a); await lab.openWs(B, b); await A.evaluate(() => openBuddy('live')); await B.evaluate(() => openBuddy('live')); lab.ok('(Ann’s lesson starts)', await go(lab, A), await status(A)); lab.ok('(Ben’s lesson starts)', await go(lab, B), await status(B)); await lab.wait(6000);
  lab.note('Ann now', await status(A), (await said(A)).slice(-2)); lab.note('Ben now', await status(B)); await lab.shot(A, 'ann-after-ben'); lab.ok('Ann’s lesson goes on beside her brother’s', await A.evaluate(() => liveTutor.phase === 'live'), await status(A)); noErrors(lab, A); noErrors(lab, B);
}
twoLessonsAtOnce.limit = 120000;
/* Both call the teacher at once; then the child is changed in the middle of a call. */
export async function twoCallsAtOnce(lab) {
  const t = await lab.teacher(), fam = await lab.student({ name: CAT, students: THREE }), a = await lab.worksheet(fam, { name: 'AnnOld', pageCount: 1, body: KEYED, extra: { child: ANN } }), b = await lab.worksheet(fam, { name: 'BenOld', level: 'P6', pageCount: 1, body: KEYED, extra: { child: BEN } });
  const T = await lab.page({ user: t, size: 'laptop' }), A = await lab.page({ user: fam, size: 'ipad' }), B = await lab.page({ user: fam, size: 'laptop' }); await Promise.all([home(lab, A), home(lab, B)]); await be(lab, A, ANN); await be(lab, B, BEN); await lab.openWs(A, a); await lab.openWs(B, b); lab.ok('(Ann asks)', await ask(lab, A)); lab.ok('(Ben asks)', await ask(lab, B)); await lab.wait(2500); lab.note((await consults(lab)).map(c => [c.studentName, c.status, c.level])); await lab.shot(T, 'two-calls'); const s = await T.evaluate(() => [...document.querySelectorAll('.consultAlert')].map(x => x.innerText).join(' || ')); lab.ok('the teacher sees both, by name', /Ann/.test(s) && /Ben/.test(s), s);
  await join(T, 'Ann'); lab.ok('Ann is linked', await linked(lab, A)); lab.ok('Ben still waits', await B.evaluate(() => TutorConsult.state().student.status) === 'waiting'); noErrors(lab, A); noErrors(lab, B); noErrors(lab, T);
}
twoCallsAtOnce.limit = 120000;
/* The child is changed in the middle of everything. */
export async function changedInTheMiddle(lab) {
  lab.ai.times.chatFirst = 1500; marks(lab, () => R([Q('1', 'wrong', '0/2'), Q('2', 'correct', '2/2', { y: 2 })])); const fam = await lab.student({ name: CAT, students: THREE }), a = await lab.worksheet(fam, { name: 'AnnOld', pageCount: 1, body: { ...KEYED, annotations: [ink(1)] }, extra: { child: ANN } }); for (const i of [1, 2, 3]) await mistake(lab, fam.uid, { id: 'annq' + i, number: '' + i, ago: i, level: 'P5', child: ANN, docId: 'x' }); await mistake(lab, fam.uid, { id: 'benq', level: 'P6', child: BEN, docId: 'y', question: 'Ben’s question' });
  const page = await lab.page({ user: fam, size: 'ipadWide', engine: 'webkit' }); await home(lab, page); await words(page); await be(lab, page, ANN); const sw = async () => { const w = page.locator('#whoAmI'); if (await w.isVisible()) { await w.click({ timeout: 4000 }); return true; } return false; };
  // marking
  await lab.openWs(page, a); await page.evaluate(() => openBuddy('marking')); await press(page); await lab.wait(300); lab.note('name in the header while marking?', await sw()); await lab.wait(300); await home(lab, page); lab.ok('home, as Ben', await who(page) === BEN && await page.evaluate(() => view) === 'home', await who(page)); await lab.shot(page, 'mid-marking'); lab.ok('Ann’s marks are filed as Ann’s', await until(async () => (await book(lab, fam.uid)).some(m => m.docId === a && m.child === ANN), 25000), (await book(lab, fam.uid)).map(m => [m.id, m.child])); lab.ok('the paper is saved with its marks', await until(async () => (await lab.saved(a)).score?.attempted), await lab.saved(a).then(x => x.score)); lab.note(await said(page)); await page.evaluate(() => { window.__said = []; });
  // practising, in the book
  await be(lab, page, ANN); await page.click('#quickPracBtn'); await lab.until(page, () => document.querySelector('#qpModal.open #qpGo')); await lab.wait(800); await lab.shot(page, 'qp-ann'); await page.click('#qpGo'); await lab.wait(1500); await lab.shot(page, 'practice-ann'); lab.note('view', await page.evaluate(() => [view, document.querySelector('.modalBack.open')?.id, document.getElementById('whoAmI').checkVisibility()]));
  const typed = page.locator('textarea:visible, input[type=text]:visible').first(); if (await typed.count()) await typed.fill('24 beads'); const did = await sw().catch(e => 'covered'); await lab.wait(1200); await lab.shot(page, 'practice-then-ben'); lab.note('changed in practice?', did, await who(page), await page.evaluate(() => view)); if (did === true) { const t = await page.evaluate(() => document.body.innerText); lab.ok('Ann’s practice is not left up for Ben', !/3 equal groups contain 72 beads/.test(t), t.slice(0, 600)); }
  noErrors(lab, page);
}
changedInTheMiddle.limit = 200000;
