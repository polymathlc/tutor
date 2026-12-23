/* The teacher's side of a paper the class has. */
import { open, said, mine, card, tap, set, reach, keyed } from '../help-teacher.mjs';
const shown = p => p.evaluate(() => studentPages().map(x => x.num).join());

/* TEACH-3, TEACH-9 and the live half of TEACH-10. */
export async function theClassFollowsTheTeacher(lab) {
  await lab.teacher(); const id = await mine(lab, 'Beads paper', []), kid = await lab.student({ level: 'P5' });
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Beads paper'); lab.ok('it is set', await set(lab, T, 'Beads paper'), await said(T));
  lab.ok('the card says so without a reload', await lab.until(T, () => /take it off/.test(document.querySelector('#wsList .wsCard').innerText)), await card(T, 'Beads paper').innerText());
  const P = await open(lab, kid); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P); lab.ok('the pupil has all four pages', await shown(P) === '1,2,3,4', await shown(P));
  await tap(T, 'Beads paper', 'Open'); await lab.wsReady(T); await T.click('#keyChip').catch(() => T.evaluate(() => openKeyModal())); await T.locator('#keyPageList input').nth(3).check();
  lab.ok('an answer page hidden now goes from the copy that is open', await lab.until(P, () => !studentPages().some(x => x.num === 4)), await shown(P));
  lab.ok('…off the screen too', await P.evaluate(() => getComputedStyle(pages[3].wrap).display === 'none'));
  await T.click('#keyClose'); lab.ok('…and its answers follow once they are read', await lab.until(P, () => wsKey.rows.length === 12, null, 20000), await P.evaluate(() => wsKey.rows.length));
  await T.locator('#keyChip').click(); await T.locator('#keyPageList input').nth(3).uncheck();
  lab.ok('the teacher can show it again on their own copy', await shown(T) === '1,2,3,4'); lab.ok('…and the pupil who has it open gets it back', await lab.until(P, () => studentPages().length === 4), await shown(P));
  await T.locator('#keyPageList input').nth(3).check(); await T.click('#keyClose'); await lab.until(T, () => wsKey.rows.length && !dirty && !savingNow, null, 20000); await T.click('#backBtn'); await reach(lab, T, 'Beads paper');
  await tap(T, 'Beads paper', 'Level for the class'); await T.locator('#pushGradeGrid > *').first().click(); const want = await T.evaluate(() => pushGrade); await T.click('#pushGo');
  lab.ok('a new class level reaches the copy that is open', await lab.until(P, w => wsMeta.guidance === w && wsMeta.guidanceLocked, want), await P.evaluate(() => wsMeta.guidance));
  const late = await open(lab, await lab.student({ level: 'P5' })); await reach(lab, late, 'Beads paper'); await tap(late, 'Beads paper', 'Start it'); await lab.wsReady(late);
  lab.ok('a pupil who starts later never has the answer page', await shown(late) === '1,2,3', await shown(late));
  lab.ok('no script errors', ![...T.errors, ...P.errors, ...late.errors].length, [...T.errors, ...P.errors, ...late.errors]);
}
/* TEACH-10 (the shelf) and the safe part of TEACH-12. */
export async function aPaperSetWhileTheAppIsOpen(lab) {
  await lab.teacher(); const P = await open(lab, await lab.student({ level: 'P5', subject: 'math' }));
  const assign = async (id, name, level) => { await mine(lab, name, [4], { id, level }); await lab.db.collection('tutorAssignments').doc(id).set({ name, level, subject: 'math', guidance: 'method', guidanceLocked: true, storagePath: 'tutor-worksheets/' + id + '.pdf', pageCount: 4, active: true, keyPages: [4], keyRows: keyed([4]).key.rows, keyScanVersion: 2, keyPath: '', keyName: '', createdAt: lab.Timestamp.now() }); };
  await assign('five', 'Five paper', 'P5'); await assign('six', 'Six paper', 'P6');
  await P.evaluate(() => { assignmentsAt = 0; document.dispatchEvent(new Event('visibilitychange')); });
  lab.ok('it is on the shelf when the pupil comes back to the tab', await reach(lab, P, 'Five paper'));
  lab.ok('another class’s answers are not kept in the page', await P.evaluate(() => assignments.length === 2 && !assignments.find(a => a.id === 'six').keyRows && assignments.find(a => a.id === 'five').keyRows.length === 1));
  await lab.db.collection('tutorAssignments').doc('five').update({ active: false }); await P.click('#mistakesBtn'); await P.evaluate(() => { assignmentsAt = 0; }); await P.click('#brandHome');
  lab.ok('…and off it again when it is withdrawn', await lab.until(P, () => !document.querySelector('#wsList .setCard')));
  await P.evaluate(() => { const c = db.collection.bind(db); db.collection = n => n === 'tutorAssignments' ? { where: () => ({ get: async () => { throw new Error('offline'); } }) } : c(n); assignments = [{ id: 'x', name: 'Kept', level: 'P5', subject: 'math' }]; return loadAssignments(); });
  lab.ok('a read that fails keeps the list there was', await P.evaluate(() => assignments.length === 1 && assignmentsLoaded));
}
/* TEACH-11. */
export async function aKeyReadThatFails(lab) {
  await lab.teacher(); await mine(lab, 'Key work'); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Key work'); await tap(T, 'Key work', 'Open'); await lab.wsReady(T);
  await T.click('#keyChip'); await T.click('#keyReread'); lab.ok('the window shows the new count by itself', await lab.until(T, () => /12 answers/.test(document.getElementById('keyState').innerText), null, 20000), await lab.text(T, '#keyState'));
  lab.ai.chat = () => { throw lab.ai.fail(500, {}); }; lab.ai.gemini = () => { throw lab.ai.fail(500, {}); }; await T.evaluate(() => { window.__said.length = 0; }); await T.click('#keyReread');
  lab.ok('a failed read says so', await lab.until(T, () => !wsKey.reading && window.__said.some(m => /could not/i.test(m)), null, 30000), await said(T));
  lab.ok('…and keeps the answers it had', await T.evaluate(() => wsKey.rows.length) === 12, await T.evaluate(() => wsKey.rows.length));
}
/* TEACH-18. */
export async function aPaperForNobody(lab) {
  await lab.teacher(); const id = await mine(lab, 'Loose paper', [4], { level: '' }); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Loose paper'); await set(lab, T, 'Loose paper');
  lab.ok('it names only what is missing', await lab.until(T, () => window.__said.some(m => /no level, so/.test(m))), await said(T));
  await tap(T, 'Loose paper', 'Rename'); await T.selectOption('#wsNameLevel', 'P5'); await T.click('#wsNameGo');
  lab.ok('the level can be chosen on the card', await lab.until(T, () => assignments[0].level === 'P5' && worksheets[0].level === 'P5' && worksheetSetState(worksheets[0]) === 'set'), await said(T));
  const a = (await lab.db.collection('tutorAssignments').doc(id).get()).data(); lab.ok('…for the class, with nothing else touched', a.level === 'P5' && a.name === 'Loose paper' && a.active && a.keyPages.length === 1, a);
  await tap(T, 'Loose paper', 'take it off'); await lab.until(T, () => document.querySelector('#delModal.open')); await T.click('#delNo');
  lab.ok('taking a paper from the class asks first', (await lab.db.collection('tutorAssignments').doc(id).get()).data().active === true);
  await tap(T, 'Loose paper', 'take it off'); await T.locator('#delYes:enabled').click(); lab.ok('…and yes does it', await lab.until(T, () => !assignments.length));
  lab.ok('no script errors', !T.errors.length, T.errors);
}
