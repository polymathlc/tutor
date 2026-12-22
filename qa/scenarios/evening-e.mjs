import { open, said, card, tap, reach, secretKey, noLeak } from '../evening-kit.mjs';
import { mine, set } from '../help-teacher.mjs';
import { clean, consults, alertOf, join, linked, ask, pupil, covered } from '../class-help.mjs';
import { on } from '../saving-help.mjs';
const doc = async (lab, c, id) => (await lab.db.collection(c).doc(id).get()).data();
const active = async lab => (await lab.db.collection('tutorAssignments').where('active', '==', true).get()).docs.map(d => d.data());
const pick = async (T, files) => { await T.click('#uploadBtn'); const [ch] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upGo')]); await ch.setFiles(files); };
const read5 = (lab, last = 4) => { secretKey(lab, last); lab.ai.paper = { subject: 'math', level: 'P5', title: '', school: '', exam: false, topic: 'Division', keyPages: [last] }; };

/* ⬆ Uploaded with “Put it on my students’ shelves” ticked, and ← pressed while it is being read. */
export async function backWhileThePaperIsRead(lab) {
  await lab.teacher(); read5(lab); lab.ai.times.chatFirst = 2500; const T = await open(lab, lab.TEACHER, { size: 'laptop' }); const pdf = await lab.pdf(3, { key: true }); await pick(T, [{ name: 'evening paper.pdf', mimeType: 'application/pdf', buffer: pdf }]); await lab.until(T, () => currentDocId && view === 'ws', null, 15000); lab.note('ticked', await T.evaluate(() => document.getElementById('upPush').checked)); await lab.wait(800); await T.evaluate(() => { window.__said = []; }); await T.click('#backBtn'); await lab.until(T, () => view === 'home'); await lab.wait(15000); await lab.shot(T, 'back-shelf'); const s = await said(T), t = await T.evaluate(() => document.querySelector('#wsList .wsCard')?.innerText); lab.ok('the class has it, or he is told that it does not', (await active(lab)).length === 1 || /not set|NOT set|class/i.test(s), [s, t]);
  await tap(T, 'evening paper', 'Set for my students').catch(e => lab.note(e.message.slice(0, 100))); await T.click('#pushGo').catch(() => {}); await lab.wait(2500); lab.note('set from the card says', await said(T)); lab.note('active', (await active(lab)).length); clean(lab, T);
}
backWhileThePaperIsRead.limit = 90000;
/* …and a pile of three, with ← in the middle. */
export async function backInTheMiddleOfAPile(lab) {
  await lab.teacher(); read5(lab); lab.ai.times.chatFirst = 1200; const T = await open(lab, lab.TEACHER, { size: 'laptop' }); const pdf = await lab.pdf(3, { key: true }); await pick(T, ['a', 'b', 'c'].map(n => ({ name: 'paper ' + n + '.pdf', mimeType: 'application/pdf', buffer: pdf }))); await lab.until(T, () => currentDocId && view === 'ws', null, 15000); await lab.wait(1500); await T.click('#backBtn'); await on(lab, async () => (await lab.db.collection('tutorWorksheets').get()).size === 3, 60000); await lab.wait(9000); lab.note('said', await said(T)); await lab.shot(T, 'pile-back'); const n = (await active(lab)).length; lab.note('set', n); lab.ok('what is not set is said, with the right number', n === 3 || new RegExp((3 - n) + '|NOT set').test(await said(T)), [n, await said(T)]); clean(lab, T);
}
backInTheMiddleOfAPile.limit = 120000;

/* 📎 The key as its own PDF, a locked one after it, and pressed twice. */
export async function theKeyAsItsOwnFile(lab) {
  await lab.teacher(); read5(lab, 99); lab.ai.paper.keyPages = []; const T = await open(lab, lab.TEACHER, { size: 'laptop' }), kid = await lab.student({ name: 'Aisha Rahman' }), P = await open(lab, kid, { size: 'ipad' }); await T.click('#uploadBtn'); const [k] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upKeyBtn')]); await k.setFiles([{ name: 'marking scheme.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(['<h2>Answer Key</h2><p>1) 24</p>']) }]); await T.fill('#upName', 'Beads paper'); const [ch] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upGo')]); await ch.setFiles([{ name: 'p.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(2) }]); lab.ok('it is set with the key', await on(lab, async () => (await active(lab)).some(a => a.keyRows.length === 12 && a.keyPath), 60000), await said(T));
  await P.evaluate(() => { assignmentsAt = 0; document.dispatchEvent(new Event('visibilitychange')); }); await reach(lab, P, 'Beads paper'); await P.locator('#wsList .wsCard button', { hasText: 'Start it' }).first().dblclick(); await lab.wsReady(P); await noLeak(lab, 'with a key of its own', P); lab.ok('one copy from a double tap', (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', kid.uid).get()).size === 1);
  // Pages hidden while she is on the page that goes.
  await P.evaluate(() => pages[1].wrap.scrollIntoView()); await lab.write(P, 2, [[60, 300], [200, 310]]); await lab.until(T, () => !dirty && !savingNow); await T.click('#keyChip'); await T.locator('#keyPageList input').nth(1).check(); lab.ok('page 2 goes from her', await lab.until(P, () => studentPages().length === 1)); await lab.wait(600); await lab.shot(P, 'key-page-gone'); lab.note('P said', await said(P)); lab.note('her ink', await P.evaluate(() => annotations.map(a => a.page))); await T.click('#keyDetach'); await T.click('#keyClose'); lab.ok('the removed key goes from the class', await on(lab, async () => (await active(lab))[0].keyPath === ''), (await active(lab))[0].keyPath); await lab.wait(3000); const a = (await active(lab))[0]; lab.note('class rows now', a.keyRows.length, a.keyPages); await T.click('#backBtn');
  await tap(T, 'Beads paper', 'take it off'); await T.locator('#delYes:enabled').dblclick(); await on(lab, async () => !(await active(lab)).length); await lab.wait(800); await tap(T, 'Beads paper', 'Set for my students'); await T.locator('#pushGo').dblclick(); await on(lab, async () => (await active(lab)).length === 1); await lab.wait(1500); lab.ok('twice pressed is once set', await T.evaluate(() => assignments.length === 1 && worksheetSetState(worksheets[0]) === 'set')); await noLeak(lab, 'at the end', P); clean(lab, T, P);
}
theKeyAsItsOwnFile.limit = 150000;

/* 👻 He presses Join on a pupil whose iPad has gone. */
export async function joiningAPupilWhoHasGone(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman'), b = await pupil(lab, 'Bryan Koh'); await ask(lab, a.P); await alertOf(T, 'Aisha').waitFor(); await a.P.context().close(); await join(T, 'Aisha'); for (const s of [5, 15, 30]) { await lab.wait(s === 5 ? 5000 : s === 15 ? 10000 : 15000); lab.note(s + ' s', await lab.text(T, '.cRoomStatus'), await lab.text(T, '.cStageNote'), await lab.text(T, '.cRoomWhere')); } await lab.shot(T, 'ghost'); await ask(lab, b.P); lab.ok('another pupil is announced meanwhile', await lab.until(T, () => /Bryan/.test(document.querySelector('.cRoomAsking')?.innerText || ''))); await lab.wait(45000); lab.note('75 s', await lab.text(T, '.cRoomStatus'), await lab.text(T, '.cStageNote'), await said(T)); await lab.shot(T, 'ghost2'); clean(lab, T, b.P);
}
joiningAPupilWhoHasGone.limit = 150000;

/* 🗑 The teacher deletes his own copy, or the pupil's record of it goes, while she writes. */
export async function hisOwnCopyDeleted(lab) {
  await lab.teacher(); const id = await mine(lab, 'Beads paper'), kid = await lab.student({ name: 'Aisha Rahman' }), T = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, T, 'Beads paper'); await set(lab, T, 'Beads paper'); const P = await open(lab, kid, { size: 'ipad' }); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P); await lab.write(P, 1); await tap(T, 'Beads paper', 'Delete'); await lab.wait(400); await lab.shot(T, 'del-box'); lab.note('box', await lab.text(T, '#delModal')); await T.locator('#delYes:enabled').click(); await on(lab, async () => !(await doc(lab, 'tutorWorksheets', id))); await lab.wait(1500); await lab.shot(T, 'del-after'); lab.note('his home', (await T.evaluate(() => document.getElementById('homeSignedIn').innerText)).slice(-500)); await P.reload(); await lab.again(P, kid); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Open'); await lab.wsReady(P); lab.ok('she still has the paper and her writing', await P.evaluate(() => annotations.length === 1 && studentPages().length === 3)); await noLeak(lab, 'after it', P); clean(lab, T, P);
}
hisOwnCopyDeleted.limit = 100000;
