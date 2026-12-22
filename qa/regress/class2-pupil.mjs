/* 🙋 The pupil's side: the paper a question is about, a new name, the live tutor, and the counts the teacher reads. */
import { open, said, mine, card, tap, set, reach } from '../help-teacher.mjs';
import { on } from '../saving-help.mjs';
import { clean, consults, pb, join, linked, ask, pupil } from '../class-help.mjs';

/* CLASS-4: the form stays up while the pupil goes home and opens another paper. */
export async function theQuestionIsAboutItsOwnPaper(lab) {
  await lab.teacher(); const a = await pupil(lab, 'Aisha Rahman', { pages: 2 }), other = await lab.worksheet(a.kid, { name: 'Ribbons paper', pageCount: 2 }); await a.P.evaluate(() => loadWorksheets()); await ask(lab, a.P); await pb(a.P, 'Leave a question').click(); await a.P.evaluate(() => pages[1].wrap.scrollIntoView()); await lab.wait(300);
  const r = await a.P.evaluate(() => { const b = pages[1].wrap.getBoundingClientRect(); return [b.x, Math.max(b.y, 140)]; }); await a.P.mouse.click(r[0] + 200, r[1] + 200); await a.P.fill('#consultPanel textarea', 'Why do we divide here?'); const img = await a.P.evaluate(() => TutorConsult._internals.S.pick.img.length);
  await a.P.click('#backBtn'); await a.P.evaluate(i => { openWorksheet(i); }, other); await lab.until(a.P, i => view === 'ws' && currentDocId === i && pages.length, other); lab.ok('the form names the paper it is about', /Aisha paper/.test(await lab.text(a.P, '#consultPanel')), await lab.text(a.P, '#consultPanel')); await pb(a.P, 'Send to').click(); lab.ok('it is sent', await on(lab, async () => (await consults(lab))[0].status === 'question'));
  const c = (await consults(lab))[0], f = (await lab.db.collection('tutorConsults').doc(c.id).collection('frames').doc('question').get()).data(); lab.ok('…about the paper it was made on', c.worksheetName === 'Aisha paper' && c.worksheetId === a.id && c.question.ws === a.id && c.question.page === 2, [c.worksheetName, c.question]); lab.ok('…with that page’s picture', f.img.length === img, [f.img.length, img]); clean(lab, a.P);
}

/* CLASS-10: the machine does not listen to a talk between two people. */
export async function theLiveTutorDuringAConsult(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await a.P.evaluate(() => { startLiveTutor(); }); lab.ok('(live tutoring starts while she waits)', await lab.until(a.P, () => liveActive())); await join(T, 'Aisha'); await linked(lab, a.P); lab.ok('it stops when the teacher joins', await lab.until(a.P, () => !liveActive()));
  await a.P.evaluate(() => { openBuddy('live'); return startLiveTutor(); }); lab.ok('and does not start during the call', !await a.P.evaluate(() => liveActive())); lab.ok('…with a sentence', /talking with Mr Chung/.test(await a.P.evaluate(() => document.getElementById('buddy').innerText)), await a.P.evaluate(() => document.getElementById('buddy').innerText.slice(0, 300)));
  await T.locator('#consultRoom .cEnd').click(); await lab.until(a.P, () => TutorConsult.state().student.status === 'ended'); await a.P.evaluate(() => { startLiveTutor(); }); lab.ok('afterwards it starts again', await lab.until(a.P, () => liveActive())); clean(lab, T, a.P);
}

/* CLASS-14, EXTRAS-4, 5, 6, and the pages on a card. */
export async function whatTheCardsAndCountersSay(lab) {
  await lab.teacher(); await mine(lab, 'Beads paper'); const kid = await lab.student({ level: 'P5' }), use = async () => (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data().tutorUsage || {}, T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Beads paper'); await set(lab, T, 'Beads paper'); lab.ok('the teacher’s card counts every page', /4 pages/.test(await card(T, 'Beads paper').innerText()));
  let P = await open(lab, kid, { size: 'ipad' }); await reach(lab, P, 'Beads paper'); lab.ok('a pupil’s card counts the pages she gets', /3 pages/.test(await card(P, 'Beads paper').innerText()), await card(P, 'Beads paper').innerText()); lab.ok('the first visit is a day', await on(lab, async () => (await use()).activeDays === 1), await use());
  await P.reload(); await lab.again(P, kid); lab.ok('the second visit is not another', await on(lab, async () => (await use()).sessions === 2) && (await use()).activeDays === 1, await use()); await P.evaluate(() => { window.__said = []; }); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P);
  await P.evaluate(() => usageNote('consultQuestion', 'x')); lab.ok('a set paper that was started is a worksheet', await on(lab, async () => (await use()).worksheets === 1 && (await use()).questionsleft === 1), await use()); lab.ok('a question left is not a question marked', !(await use()).questions && (await use()).activeDays === 1, await use());
  await tap(T, 'Beads paper', 'Rename'); await T.fill('#wsNameInput', 'Division WA1'); await T.click('#wsNameGo'); lab.ok('a new name is on the open copy', await lab.until(P, () => docName === 'Division WA1' && document.getElementById('wsTitle').textContent === 'Division WA1'), await P.evaluate(() => docName));
  await tap(T, 'Division WA1', 'take it off'); await T.locator('#delYes:enabled').click(); await lab.until(P, () => !assignments.length); await P.click('#backBtn'); lab.ok('taken off the list, the copy keeps it', await reach(lab, P, 'Division WA1'), await P.evaluate(() => document.getElementById('wsList').innerText.slice(0, 120))); lab.ok('…and its three pages', /3 pages/.test(await card(P, 'Division WA1').innerText()), await card(P, 'Division WA1').innerText()); clean(lab, T, P);
}
whatTheCardsAndCountersSay.limit = 90000;
