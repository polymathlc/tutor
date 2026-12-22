/* The teacher: two screens, calls on a phone, people, and small things that said nothing. */
import { open, said, mine, card, tap, set, reach } from '../help-teacher.mjs';
import { clean, consults, alertOf, join, linked, ask, pupil, covered } from '../class-help.mjs';
import { on } from '../saving-help.mjs';
const doc = async (lab, c, id) => (await lab.db.collection(c).doc(id).get()).data();
const waiting = (lab, id, name, o = {}) => lab.db.collection('tutorConsults').doc(id).set({ v: 1, status: 'waiting', studentUid: id, studentName: name, worksheetName: name + ' paper', worksheetId: 'w', at: Date.now(), seen: lab.Timestamp.now(), createdAt: lab.Timestamp.now(), ...o });

/* What he changed on his phone is not put back by his laptop. */
export async function hisLaptopAndHisPhone(lab) {
  await lab.teacher(); const id = await mine(lab, 'Beads paper'), L = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, L, 'Beads paper'); await set(lab, L, 'Beads paper'); const F = await open(lab, lab.TEACHER, { size: 'phone' }), a = () => doc(lab, 'tutorAssignments', id); await reach(lab, F, 'Beads paper');
  await tap(F, 'Beads paper', 'Level for the class'); await F.locator('#pushGradeGrid button').first().click(); await F.click('#pushGo'); await on(lab, async () => (await a()).guidance === 'nudge');
  await tap(L, 'Beads paper', 'Level for the class'); await L.locator('#pushModal.open').waitFor(); lab.ok('the laptop shows the level the class has', await L.evaluate(() => pushGrade) === 'nudge', await L.evaluate(() => pushGrade));
  await tap(F, 'Beads paper', 'Level for the class'); await F.locator('#pushModal.open').waitFor(); await F.locator('#pushGradeGrid button').nth(1).click(); await F.click('#pushGo'); await on(lab, async () => (await a()).guidance !== 'nudge'); const now = (await a()).guidance; await L.click('#pushLockOff'); await L.click('#pushGo'); await on(lab, async () => (await a()).guidanceLocked === false); lab.ok('unlocking it there leaves the level as the phone left it, even with the window already open', (await a()).guidance === now, [(await a()).guidance, now]);
  await F.evaluate(() => loadAssignments()); await tap(F, 'Beads paper', 'take it off'); await F.locator('#delYes:enabled').click(); await on(lab, async () => (await a()).active === false); await L.evaluate(() => { assignmentsAt = 0; document.dispatchEvent(new Event('visibilitychange')); });
  lab.ok('taken off on the phone, the laptop’s card and its button say so', await lab.until(L, () => { const t = document.querySelector('#wsList .wsCard').innerText; return /Not set for the class/.test(t) && /Set for my students/.test(t) && !/take it off/.test(t); }), await card(L, 'Beads paper').innerText());
  await tap(L, 'Beads paper', 'Set for my students'); await L.locator('#pushModal.open').waitFor(); lab.ok('set again, it is offered at the level the class last had', await L.evaluate(() => [pushGrade, pushLock].join()) === now + ',false', await L.evaluate(() => [pushGrade, pushLock].join())); clean(lab, L, F);
}
hisLaptopAndHisPhone.limit = 90000;

/* Join on a pupil whose iPad has gone; and somebody else is waiting. */
export async function joiningAPupilWhoHasGone(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await alertOf(T, 'Aisha').waitFor(); await a.P.context().close(); await join(T, 'Aisha'); await T.locator('#consultRoom').waitFor(); await T.evaluate(() => { const n = Date.now.bind(Date); Date.now = () => n() + 45000; });      // forty-five seconds go by
  lab.ok('the room says that she has gone', await lab.until(T, () => /has left/.test(document.querySelector('.cRoomStatus')?.textContent || ''), null, 30000), await lab.text(T, '.cRoomStatus')); lab.ok('and offers to end the call', await lab.until(T, () => /End the call/.test(document.querySelector('#consultRoom .consultAsking')?.innerText || '')), await lab.text(T, '#consultRoom .consultAsking'));
  const b = await pupil(lab, 'Bryan Koh'); await ask(lab, b.P); lab.ok('the next pupil is offered in her place', await lab.until(T, () => /Bryan Koh is asking.*End and join/s.test(document.querySelector('#consultRoom .consultAsking')?.innerText || '')), await lab.text(T, '#consultRoom .consultAsking')); await T.locator('#consultRoom .consultAsking button').click(); lab.ok('one press, and he has Bryan', await linked(lab, b.P)); lab.ok('Aisha’s call is over', await on(lab, async () => (await consults(lab)).find(c => c.studentName === 'Aisha Rahman').status === 'ended')); clean(lab, T, b.P);
}
joiningAPupilWhoHasGone.limit = 130000;

/* Several calls on a phone; and one while a student is being added. */
export async function severalCallsOnAPhone(lab) {
  await lab.teacher(); for (const [i, n] of ['Aisha', 'Bryan', 'Caius'].entries()) await waiting(lab, ('call' + n + 'aaaaaaaaaaaaaaa').slice(0, 20), n, { at: Date.now() - 5000 + i * 1000 }); const T = await open(lab, lab.TEACHER, { size: 'phone' });
  lab.ok('one card, and how many more', await lab.until(T, () => document.querySelectorAll('.consultAlert').length === 1 && /\+2 more/.test(document.getElementById('consultAlerts').innerText)), await lab.text(T, '#consultAlerts')); await T.locator('.consultAlertMoreBtn').click(); lab.ok('…who come up when they are asked for', await lab.until(T, () => document.querySelectorAll('.consultAlert').length === 3));
  const L = await open(lab, lab.TEACHER, { size: 'laptop' }); await alertOf(L, 'Caius').waitFor(); lab.ok('a laptop still shows them all', await L.locator('.consultAlert').count() === 3); await L.evaluate(() => { openPeople(); }); await lab.until(L, () => document.getElementById('peopleAddStudent')?.checkVisibility()); await L.evaluate(() => CentreAdmin.openCreate ? CentreAdmin.openCreate() : document.getElementById('peopleAddStudent').click()); await L.locator('.centreModalCard').waitFor(); lab.ok('a call can be answered while a student is being added', await covered(L, '.consultAlert button', 'Join') === null, await covered(L, '.consultAlert button', 'Join')); clean(lab, T, L);
}
severalCallsOnAPhone.limit = 60000;

/* Three answers nobody has watched yet, over a worksheet and in a call. */
export async function severalAnswersToWatch(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), { P, kid } = await pupil(lab, 'Aisha Rahman', { size: 'phone' }); for (const i of [1, 2, 3]) { const id = ('answered' + i + 'aaaaaaaaaaaaaa').slice(0, 20); await lab.db.collection('tutorConsults').doc(id).set({ v: 1, status: 'answered', studentUid: kid.uid, studentName: 'Aisha Rahman', worksheetName: 'P', at: Date.now(), answeredAt: lab.Timestamp.now(), question: { text: 'Why ' + i + '?', page: 1, ws: 'w', box: null, at: Date.now() }, reply: { url: 'https://firebasestorage.googleapis.com/v0/b/mathgen--app.firebasestorage.app/o/tutor-worksheets%2Flesson-consult-x.mp4?alt=media', path: 'tutor-worksheets/lesson-consult-' + id + '-1700000000.mp4', duration: 65000, note: '', at: Date.now() } }); }
  lab.ok('one card, and two more', await lab.until(P, () => document.querySelectorAll('.consultReply').length === 1 && /\+2 more/.test(document.querySelector('.consultReplies').innerText)), await lab.text(P, '.consultReplies')); await P.locator('.consultReplies .consultAlertAll').click(); lab.ok('…when they are asked for', await lab.until(P, () => document.querySelectorAll('.consultReply').length === 3)); await ask(lab, P); await join(T, 'Aisha'); await linked(lab, P);
  lab.ok('in a call they are one line', await lab.until(P, () => !document.querySelector('.consultReply') && /3 answers/.test(document.querySelector('.consultReplies').innerText)), await lab.text(P, '.consultReplies')); await T.locator('#consultRoom .cEnd').click(); lab.ok('…and come back after it', await lab.until(P, () => document.querySelectorAll('.consultReply').length === 1)); clean(lab, T, P);
}
severalAnswersToWatch.limit = 90000;

/* People on a phone, the name that cannot be changed, a video at the page's edge, the key window's words. */
export async function peopleOnAPhone(lab) {
  await lab.teacher(); const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }); await lab.db.collection('studentProfiles').doc(kid.uid).set({ tutorUsage: { worksheets: 30, questions: 1240, correct: 700, wrong: 300, hints: 88, rungs: 190, activeDays: 41 } }, { merge: true }); const T = await open(lab, lab.TEACHER, { size: 'phone' }); await T.evaluate(() => { openPeople(); }); await lab.until(T, () => document.querySelector('.peopleRow'));
  const r = await T.evaluate(() => [...document.querySelectorAll('.peopleRow .repMarks')].map(c => c.textContent + getComputedStyle(c, '::before').content)); lab.ok('every number says what it counts', r.length >= 5 && r.every(x => /"[A-Z]/.test(x)), r); await T.locator('.peopleRow').first().click(); await T.locator('button', { hasText: 'Edit access' }).first().click(); await T.locator('.centreModalCard').waitFor();
  lab.ok('the name is words and not a box', await T.evaluate(() => /Caius Tan/.test(document.querySelector('.centreModalBody').innerText) && !document.querySelector('.centreModalBody input:not([type=hidden])') && document.activeElement.id === 'centreStudentLevel')); await T.selectOption('#centreStudentLevel', 'P6'); await T.locator('.centreModalFoot button', { hasText: 'Save' }).click(); lab.ok('and the level is still saved, under the same name', await on(lab, async () => { const s = (await doc(lab, 'studentProfiles', kid.uid)).tutorOnboard.students[0]; return s.level === 'P6' && s.name === 'Caius Tan'; })); clean(lab, T);
}
export async function aVideoAtThePagesEdge(lab) {
  await lab.teacher(); await mine(lab, 'Beads paper'); const T = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, T, 'Beads paper'); await tap(T, 'Beads paper', 'Open'); await lab.wsReady(T); await T.evaluate(() => { wsVideos = [0.05, 0.7, 0.97].map((x, i) => ({ id: 'v' + i, page: 1, x: x * pages[0].baseW, y: 200 + 60 * i, label: 'Question ' + i, lessonRecording: { title: 'Question ' + i, duration: 65000 } })); renderVideoPills(true); });
  const at = () => T.evaluate(() => { const w = pages[0].wrap.getBoundingClientRect(); return [...document.querySelectorAll('.vidPill')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left - w.left), Math.round(w.right - r.right)]; }); }); const a = await at(); lab.ok('all of every pill is on the page', a.length === 3 && a.every(x => x[0] >= 0 && x[1] >= 0), a); lab.ok('one with room stays where he put it', Math.abs(a[0][0] - 0.05 * await T.evaluate(() => pages[0].wrap.clientWidth)) < 3, a[0]);
  await T.evaluate(() => { scale *= 0.7; applyScale(); }); lab.ok('…zoomed out too', (await at()).every(x => x[0] >= 0 && x[1] >= 0), await at()); clean(lab, T);
}
export async function aBrokenClassLinkSaysSo(lab) {
  const kid = await lab.student(), P = await lab.page({ user: kid, size: 'ipad' }); await P.goto(lab.site + '/index.html?pass=zzz'); lab.ok('it says so to somebody who is signed in', await lab.until(P, () => /link is not working/.test(document.getElementById('toast').textContent) && document.getElementById('toast').classList.contains('show'))); lab.ok('…who stays signed in', await lab.until(P, () => currentUser)); clean(lab, P);
}
