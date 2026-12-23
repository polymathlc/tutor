/* Round 7, what Mr Chung reads: an answer that was heard, marks made just before the app is closed, the page and the paper a pupil is on, a call that is over, and marks of the key as it was. */
import { open, tap, errs, doc, reach } from '../teach-kit.mjs';
import { pupil, ask, join, linked, consults, pb } from '../class-help.mjs';
import { KEY, marks, paper, press, choose, ended } from '../help-marking.mjs';
import { poll } from '../practice-help.mjs';
import { goTo, tool } from '../view2-kit.mjs';
const S = 'TutorConsult._internals.S', rowsOf = a => ['1', '2'].map((number, i) => ({ number, answer: a[i], working: '', marks: '2' }));

/* Heard to the end, it is heard: for him, and the next morning. One that was closed at once is still waiting. */
export async function anAnswerHeardToTheEndIsWatched(lab) {
  await lab.teacher(); const kid = await lab.student({ name: 'Eva Ng' }), T = await open(lab, lab.TEACHER, { size: 'laptop' }), P = await open(lab, kid, { size: 'ipad' }), ID = 'questionaaaaaaaaaaaa', q = () => doc(lab, 'tutorConsults', ID);
  await lab.db.collection('tutorConsults').doc(ID).set({ v: 1, status: 'question', studentUid: kid.uid, studentName: 'Eva Ng', worksheetName: 'WA1', worksheetId: 'w', level: 'P5', subject: 'math', at: Date.now() - 60000, seen: lab.Timestamp.now(), createdAt: lab.Timestamp.now(), question: { text: 'Why is it 2/5?', page: 1, ws: 'w', box: null, at: Date.now() - 60000 } });
  await T.locator('.consultAlert button', { hasText: 'Answer' }).click(); await T.locator('.caRec').click(); await lab.until(T, () => document.querySelector('.caRecording')); await lab.wait(3000); await T.locator('.caRec').click(); await lab.until(T, () => document.querySelector('.caSend')?.checkVisibility()); await T.locator('.caSend').click();
  const card = P.locator('.consultReply'), media = () => lab.until(P, () => document.querySelector('.consultReplyMedia')?.currentTime > 0.2, null, 15000); await card.waitFor({ timeout: 20000 });
  await card.locator('button', { hasText: 'Watch' }).click(); await media(); await P.locator('.consultReplyPlayer .consultMinBtn').click(); await lab.wait(500); lab.ok('closed at the start, it is not watched', !(await q()).replySeen && await card.count() === 1);
  await card.locator('button', { hasText: 'Watch' }).click(); lab.ok('it plays to the end', await lab.until(P, () => document.querySelector('.consultReplyMedia')?.ended, null, 20000)); lab.ok('he reads that she has watched it', await poll(lab, async () => !!(await q()).replySeen), await q()); lab.ok('the card has gone and the player is still there', await lab.until(P, () => !document.querySelector('.consultReply') && document.querySelector('.consultReplyMedia')));
  await P.reload(); await lab.again(P, kid); await lab.until(P, () => !document.getElementById('consultLogBtn').hidden); await lab.wait(1200); lab.ok('it is not announced again', !await card.count()); errs(lab, T, P);
}
anAnswerHeardToTheEndIsWatched.limit = 90000;

/* The marks are saved, and the iPad is shut. */
export async function shutOnTheFinishedMarks(lab) {
  marks(lab); const kid = await lab.student({ name: 'Bryan Koh' }), id = await paper(lab, kid, { pages: 1 }), P = await open(lab, kid, { size: 'ipad', init: () => { const s = window.setTimeout, l = window.addEventListener; window.setTimeout = (f, ms, ...a) => s(f, ms === 2500 ? 600000 : ms, ...a); window.addEventListener = function (t, ...a) { if (t !== 'pagehide' && t !== 'visibilitychange') l.call(this, t, ...a); }; } });      // (the app is killed: the page hears nothing of it, and the table's own pause never ends. Only what is sent at once can arrive)
  await lab.openWs(P, id); await P.evaluate(() => openBuddy('marking')); await press(P); await lab.until(P, () => marking.runAt && !marking.running && !dirty && !savingNow, null, 40000); await P.close(); lab.ok('his table has the paper', await poll(lab, async () => (await doc(lab, 'studentProfiles', kid.uid)).tutorUsage?.questions === 4), (await doc(lab, 'studentProfiles', kid.uid)).tutorUsage);
}

/* A key in the middle of a paper; and another paper opened during the call. */
export async function whereThePupilIsInACall(lab) {
  await lab.teacher(); const kid = await lab.student({ name: 'Farid Osman' }), body = pages => ({ annotations: [], hints: [], chat: [], marking: { items: [] }, key: { ...KEY, pages } });
  const id = await lab.worksheet(kid, { name: 'Heat', level: 'P5', subject: 'science', pageCount: 6, body: body([3, 6]) }); await lab.worksheet(kid, { name: 'Ratio', level: 'P6', subject: 'math', pageCount: 2, body: body([]) });
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }), P = await open(lab, kid, { size: 'laptop' }), where = () => lab.text(T, '#consultRoom .cRoomWhere'); await lab.openWs(P, id); await goTo(lab, P, 5, 300); await ask(lab, P); await join(T, 'Farid'); await linked(lab, P);
  lab.ok('page 5, and never "of 4"', await lab.until(T, () => /Science · Heat · page 5$/.test(document.querySelector('.cRoomWhere').textContent)), await where()); await P.click('#backBtn'); await tap(P, 'Ratio', 'Open'); await lab.wsReady(P);
  lab.ok('the other paper is named with its own level and subject, and its pages are counted', await lab.until(T, () => /P6 Maths · Ratio · page 1 of 2$/.test(document.querySelector('.cRoomWhere').textContent)), await where()); errs(lab, T, P);
}
whereThePupilIsInACall.limit = 90000;

/* "Mr Chung ended the consult." goes by itself; what he wrote does not, and can still be cleared. */
export async function aCallThatIsOverClearsItself(lab) {
  await lab.teacher(); marks(lab); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), { P, id } = await pupil(lab, 'Eva Ng'), up = () => P.evaluate(() => !!document.getElementById('consultPanel')?.checkVisibility()), inks = () => P.evaluate(() => document.querySelectorAll('svg.consultInk path').length), call = async () => { await ask(lab, P); await join(T, 'Eva'); await linked(lab, P); }, end = async () => { await T.locator('#consultRoom .cEnd').click(); await lab.until(P, () => /ended/.test(document.getElementById('consultPanel')?.innerText || '')); };
  await call(); await end(); await lab.wait(1200); lab.ok('it stays long enough to be read', await up()); await P.evaluate(s => { eval(s).over.left = 900; }, S); lab.ok('then it goes', await lab.until(P, () => !document.getElementById('consultPanel'), null, 5000));
  await call(); await end(); await P.evaluate(() => { annotations.push({ id: 'mine', page: 1, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y: 200 }, { x: 200, y: 208 }] }); runMarking(); }); lab.ok('it goes when the pupil marks', await lab.until(P, () => !document.getElementById('consultPanel'), null, 4000)); await ended(lab, P);
  await call(); const b = await T.locator('#consultRoom .cInk').boundingBox(); await T.mouse.move(b.x + b.width * .3, b.y + b.height * .4); await T.mouse.down(); await T.mouse.move(b.x + b.width * .6, b.y + b.height * .45, { steps: 8 }); await T.mouse.up(); await lab.until(P, () => document.querySelector('svg.consultInk path')); await end(); await P.evaluate(s => { eval(s).over.left = 900; }, S);
  lab.ok('with his writing on the page the card goes too', await lab.until(P, () => !document.getElementById('consultPanel').checkVisibility(), null, 5000)); lab.ok('…and the writing stays', await inks() === 1); await P.click('#backBtn'); await lab.until(P, () => view === 'home'); await tap(P, 'Eva paper', /Open|Carry on/); await lab.wsReady(P); lab.ok('…also when the paper is opened again', await lab.until(P, () => document.querySelectorAll('svg.consultInk path').length === 1)); await P.locator('#consultBtn').evaluate(x => x.click()); await pb(P, 'Clear').click(); lab.ok('it can still be cleared, from 🙋 Consult', await inks() === 0 && !await up());
  await call(); await end(); await P.click('#backBtn'); lab.ok('it does not follow the pupil to the shelf', await lab.until(P, () => view === 'home' && !document.getElementById('consultPanel'), null, 4000)); errs(lab, T, P);
}
aCallThatIsOverClearsItself.limit = 140000;

/* He puts a wrong key right. Marks made with the old one say so until the paper is marked again. */
export async function marksOfTheKeyAsItWas(lab) {
  await lab.teacher(); marks(lab); const kid = await lab.student({ name: 'Caius Tan' }), key = { ...KEY, rows: rowsOf(['24 beads', '30 beads']) }, body = { annotations: [], hints: [], chat: [], marking: { items: [] }, key }, set = await lab.worksheet(lab.TEACHER, { name: 'Heat', pageCount: 1, body }), rec = lab.db.collection('tutorAssignments').doc(set);
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Heat'); await tap(T, 'Heat', 'Set for my students'); await T.click('#pushGo'); await poll(lab, async () => (await rec.get()).data()?.keyRows?.length === 2);
  const P = await open(lab, kid, { size: 'ipad' }), note = () => P.locator('#keyMovedNote').count(); await reach(lab, P, 'Heat'); await tap(P, 'Heat', 'Start it'); await lab.wsReady(P); await lab.write(P, 1); await P.evaluate(() => openBuddy('marking')); await press(P); await ended(lab, P); lab.ok('nothing is said of a key that has not changed', await P.evaluate(() => marking.items.length === 4) && !await note());
  await rec.update({ keyRows: rowsOf(['24 Beads', '30beads']) }); await lab.until(P, () => wsKey.rows[1].answer === '30beads'); lab.ok('nor of one that was only read again', !await note());
  await rec.update({ keyRows: rowsOf(['24 beads', '32 beads']) }); lab.ok('put right while the paper is open, one line says so', await lab.until(P, () => document.getElementById('keyMovedNote')?.checkVisibility())); await lab.shot(P, 'key-moved'); await lab.until(P, () => !dirty && !savingNow);
  await P.reload(); await lab.again(P, kid); await reach(lab, P, 'Heat'); await tap(P, 'Heat', /Open|Carry on/); await lab.wsReady(P); await P.evaluate(() => openBuddy('marking')); lab.ok('it is still there on another day', await note() === 1); await choose(P, 'Remark all'); await lab.until(P, () => marking.running); await ended(lab, P); lab.ok('and gone when all of it is marked again', !await note());
  await tap(T, 'Heat', 'Open'); await lab.wsReady(T); await tool(T, '#keyChip'); lab.ok('his 🔑 window says what happens to papers already marked', await lab.until(T, () => /already marked keep their marks/.test(document.getElementById('keyState').innerText)), await lab.text(T, '#keyState')); errs(lab, T, P);
}
marksOfTheKeyAsItWas.limit = 120000;
