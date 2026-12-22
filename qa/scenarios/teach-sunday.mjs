/* Sunday: ten papers, a laptop and a phone beside it. */
import * as K from '../teach-kit.mjs';
import { tool } from '../view2-kit.mjs';
const { open, said, on, pick, file, pdfOf, sets, own, cards, show, inside, errs, reach, tap } = K;

export async function tenPapersOnSunday(lab) {
  await lab.teacher(); K.ai(lab, { ms: 500 }); const pdf = {}; for (const c of Object.keys(K.PAPERS)) pdf[c] = await pdfOf(lab, c);
  const [L, F] = await Promise.all([open(lab, lab.TEACHER, { size: 'laptop' }), open(lab, lab.TEACHER, { size: 'phone' })]); await lab.shot(L, 'a0-empty');
  await K.shelf(L, 'WA1 papers', 'P5', 'math'); await L.locator('#wsList', { hasText: 'WA1 papers' }).waitFor({ timeout: 8000 }).catch(() => {}); lab.note('said', await said(L));
  /* The pile, while the AI is slow and now and then fails. */
  lab.aiBad = async (n, engine) => { if (n % 4 === 0) await lab.wait(2500); return n % 5 === 0 ? 503 : 0; };
  await pick(L, [file('p5_maths_wa1_FINAL (2).pdf', pdf.M5A), file('scan0012.pdf', pdf.M5B), file('ratio rev.pdf', pdf.M6), file('Area & Perimeter.pdf', pdf.M4)], { shelf: 'WA1 papers' });
  await lab.wait(3000); await lab.shot(L, 'a1-pile');
  /* Meanwhile, on the phone. */
  await pick(F, file('water cycle.pdf', pdf.S5)); await lab.wait(2500); await lab.shot(F, 'a2-phone');
  lab.ok('the pile and the phone’s paper are all set', await on(lab, async () => (await sets(lab)).length === 5, 90000), [(await sets(lab)).map(a => a.name), await said(L), await said(F)]);
  lab.aiBad = null; await lab.wait(1500); await lab.shot(L, 'a3-after-pile'); await lab.shot(F, 'a4-phone-after'); lab.note('laptop said', await said(L)); lab.note('phone said', await said(F)); show(lab, 'laptop', await cards(L)); lab.note('phone view', await F.evaluate(() => view));
  /* A key of its own; a paper with a name typed; Chinese; then two he does not set yet. */
  await pick(L, file('energy.pdf', pdf.S6), { key: file('energy ans.pdf', await lab.pdf(1)) }); await lab.until(L, () => view === 'ws' && currentDocId && !wsKey.scanPending, null, 40000); await L.click('#backBtn');
  await pick(L, file('cloze.pdf', pdf.E4), { name: 'Grammar cloze for Monday', level: 'P4', subject: 'english' }); await lab.wait(1200); await L.click('#backBtn');
  await pick(L, file('中文.pdf', pdf.C4)); await lab.wait(1500);
  lab.ok('eight are set', await on(lab, async () => (await sets(lab)).length === 8, 90000), [(await sets(lab)).map(a => a.name), await said(L)]);
  await lab.until(L, () => view === 'ws' && !wsKey.scanPending, null, 20000); await lab.wait(1500); await lab.shot(L, 'a5-chinese'); await L.click('#backBtn');
  await pick(L, [file('synthesis.pdf', pdf.E6), file('heat.pdf', pdf.S5B)], { push: false }); lab.ok('ten papers', await on(lab, async () => (await own(lab)).length === 10, 60000)); await lab.until(L, () => view === 'home', null, 60000); await lab.wait(1500); lab.note('laptop said', await said(L));
  lab.note('DB', (await sets(lab)).map(a => [a.name, a.level, a.subject, a.shelf, a.guidance, a.keyPages, (a.keyRows || []).length, a.keyPath ? 'keyfile' : '', a.topic]));
  show(lab, 'laptop, ten papers', await cards(L)); await lab.shot(L, 'a6-ten', { full: true });
  lab.ok('the two he kept back are not set', (await sets(lab)).length === 8); errs(lab, L, F);
  /* The phone, still open since the morning, beside it: it does not know of the last five. */
  await F.click('#backBtn').catch(() => {}); await lab.wait(2500); show(lab, 'phone', await cards(F)); await lab.shot(F, 'a7-phone-home');
  /* The pupils of three levels. */
  const kids = await Promise.all([['Dina P4', 'P4', 'math'], ['Chen P4', 'P4', 'chinese'], ['Eva P4', 'P4', 'english'], ['Aisha P5', 'P5', 'both'], ['Farid P6', 'P6', 'both']].map(([name, l, subject]) => lab.student({ name, level: l, subject })));
  const Ps = await Promise.all(kids.map((k, i) => open(lab, k, { size: ['ipad', 'phone', 'laptop', 'ipadWide', 'ipad'][i] }))); await lab.wait(1500);
  for (const [i, P] of Ps.entries()) show(lab, kids[i].name, await cards(P)); await lab.shot(Ps[3], 'a8-aisha');
  for (const [i, n] of [[0, 'Area'], [1, '四年级'], [2, 'cloze'], [3, 'WA1'], [4, 'Energy']]) { await tap(Ps[i], n, 'Start it'); await lab.wsReady(Ps[i]).catch(e => lab.ok('opens ' + n, false, e.message)); lab.note(n, await inside(Ps[i])); await lab.shot(Ps[i], 'a9-in-' + i); }
  errs(lab, ...Ps);
}
tenPapersOnSunday.limit = 420000;

/* The phone sets a paper; the laptop beside it, awake all along, renames, files and moves it. Which name does the class read? */
export async function theLaptopBesideThePhone(lab) {
  await lab.teacher(); K.ai(lab); const id = await K.mine(lab, 'Beads paper'), id2 = await K.mine(lab, 'Ribbons paper'), kid = await lab.student({ name: 'Aisha', level: 'P5', subject: 'math' });
  const L = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, L, 'Beads paper'); await K.shelf(L, 'Term one', 'P5', 'math'); await lab.wait(800); const F = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, F, 'Beads paper');
  await K.set(lab, F, 'Beads paper'); await K.set(lab, F, 'Ribbons paper'); await on(lab, async () => (await sets(lab)).length === 2); await lab.wait(1500);
  const P = await open(lab, kid, { size: 'ipad' }); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P);
  lab.note('laptop card before', (await cards(L))['Beads paper']); await tap(L, 'Beads paper', 'Rename'); lab.note('window', await lab.text(L, '#wsNameSub')); await lab.shot(L, 'b1-rename'); await L.fill('#wsNameInput', 'WA1 Division'); await L.click('#wsNameGo'); await lab.wait(1200);
  lab.note('laptop said', await said(L)); lab.ok('the class reads the new name', (await K.doc(lab, 'tutorAssignments', id)).name === 'WA1 Division', (await K.doc(lab, 'tutorAssignments', id)).name);
  await K.toShelf(L, 'Ribbons paper', 'Term one'); await lab.wait(1000); lab.ok('the class finds it on the shelf he put it on', !!(await K.doc(lab, 'tutorAssignments', id2)).shelf, (await K.doc(lab, 'tutorAssignments', id2)).shelf);
  await K.rename(L, 'Ribbons paper', 'Ribbons paper', { level: 'P6' }); await lab.wait(1000); lab.ok('the class it is for follows', (await K.doc(lab, 'tutorAssignments', id2)).level === 'P6', (await K.doc(lab, 'tutorAssignments', id2)).level);
  await P.reload(); await lab.again(P, kid); await lab.wait(1500); show(lab, 'laptop', await cards(L)); show(lab, 'pupil', await cards(P)); await lab.shot(L, 'b2-laptop'); await lab.shot(P, 'b3-pupil');
  /* …and after he presses something that reads the list again. */
  await L.click('#mistakesBtn'); await lab.wait(400); await L.click('#brandHome'); await lab.wait(2500); show(lab, 'laptop, after leaving and coming back', await cards(L)); errs(lab, L, F, P);
}
theLaptopBesideThePhone.limit = 120000;

/* 📌 “Set all for my class” on the phone, whose list is from before the laptop set two of them. */
export async function setAllOnTheOtherScreen(lab) {
  await lab.teacher(); K.ai(lab); const ids = []; for (const n of ['Beads paper', 'Ribbons paper', 'Marbles paper']) ids.push(await K.mine(lab, n)); const a = id => K.doc(lab, 'tutorAssignments', id);
  const L = await open(lab, lab.TEACHER, { size: 'laptop' }), F = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, L, 'Beads paper'); await reach(lab, F, 'Beads paper'); const kid = await lab.student({ name: 'Aisha', level: 'P5', subject: 'math' });
  await K.level(L, 'Beads paper', 0); await on(lab, async () => !!(await a(ids[0]))); await K.level(L, 'Ribbons paper', 3, true); await on(lab, async () => !!(await a(ids[1]))); lab.note('as he set them', [(await a(ids[0])).guidance, (await a(ids[0])).guidanceLocked], [(await a(ids[1])).guidance, (await a(ids[1])).guidanceLocked]);
  const P = await open(lab, kid, { size: 'ipad' }); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P); lab.note('pupil', await inside(P));
  let q = ''; F.once('dialog', d => { q = d.message(); d.accept(); }); await F.locator('#setAllBtn').click(); await on(lab, async () => !!(await a(ids[2]))); await lab.wait(2500); lab.note('asked', q); lab.note('phone said', await said(F));
  lab.ok('a paper that was set already keeps the level he chose for it', (await a(ids[0])).guidance === 'nudge' && (await a(ids[0])).guidanceLocked, [(await a(ids[0])).guidance, (await a(ids[0])).guidanceLocked]); lab.ok('…and the one the pupils may change stays theirs to change', (await a(ids[1])).guidance === 'answer' && !(await a(ids[1])).guidanceLocked, [(await a(ids[1])).guidance, (await a(ids[1])).guidanceLocked]);
  lab.note('pupil', await inside(P)); await lab.shot(P, 'd1-pupil-after-set-all'); errs(lab, L, F, P);
}
/* 🎓 The read said P5 and it is a P6 paper: put right while two P5 pupils are in it. */
export async function theWrongClassPutRight(lab) {
  await lab.teacher(); K.ai(lab); const id = await K.mine(lab, 'Ratio paper'), T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Ratio paper'); await K.shelf(T, 'P5 WA1', 'P5', 'math'); await lab.wait(800); await K.toShelf(T, 'Ratio paper', 'P5 WA1'); await lab.wait(600); await K.set(lab, T, 'Ratio paper');
  const five = await lab.student({ name: 'Aisha', level: 'P5', subject: 'math' }), idle = await lab.student({ name: 'Bryan', level: 'P5', subject: 'math' }), six = await lab.student({ name: 'Farid', level: 'P6', subject: 'math' }); const [A, B, C] = await Promise.all([open(lab, five, { size: 'ipad' }), open(lab, idle, { size: 'phone' }), open(lab, six, { size: 'laptop' })]); await reach(lab, A, 'Ratio paper'); await tap(A, 'Ratio paper', 'Start it'); await lab.wsReady(A); await lab.write(A, 1);
  await K.rename(T, 'Ratio paper', 'P6 Ratio', { level: 'P6' }); await lab.wait(1500); lab.note('teacher said', await said(T)); show(lab, 'teacher', await cards(T)); await lab.shot(T, 'e1-teacher');
  lab.note('Aisha, inside', await inside(A), await said(A)); await tap(B, 'Ratio paper', 'Start it'); await lab.wait(2500); lab.note('Bryan pressed Start it on the old shelf', await B.evaluate(() => view), await said(B)); await lab.shot(B, 'e2-bryan');
  await lab.write(A, 1, [[60, 300], [200, 310]]); await lab.until(A, () => !dirty && !savingNow); await A.click('#backBtn'); await lab.wait(2500); show(lab, 'Aisha’s shelf', await cards(A)); await lab.shot(A, 'e3-aisha'); await C.evaluate(() => { assignmentsAt = 0; document.dispatchEvent(new Event('visibilitychange')); }); lab.ok('Farid has it', await reach(lab, C, 'P6 Ratio')); show(lab, 'Farid', await cards(C)); errs(lab, T, A, B, C);
}
/* 🎬 A video and its words, while pupils are in the paper and his phone changes things. */
export async function aVideoWhileTheyWork(lab) {
  await lab.teacher(); K.ai(lab); const id = await K.mine(lab, 'Beads paper'), a = () => K.doc(lab, 'tutorAssignments', id), T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Beads paper'); await K.set(lab, T, 'Beads paper'); const F = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, F, 'Beads paper');
  const [k1, k2] = [await lab.student({ name: 'Aisha', level: 'P5', subject: 'math' }), await lab.student({ name: 'Bryan', level: 'P5', subject: 'math' })], [A, B] = await Promise.all([open(lab, k1, { size: 'ipad', engine: 'webkit' }), open(lab, k2, { size: 'phone' })]); await reach(lab, A, 'Beads paper'); await tap(A, 'Beads paper', 'Start it'); await lab.wsReady(A); await reach(lab, B, 'Beads paper');
  await tap(T, 'Beads paper', 'Open'); await lab.wsReady(T); await tool(T, '#lessonRecordBtn'); await lab.until(T, () => document.querySelector('#lessonModal.open')); await T.click('#lessonStartBtn'); lab.ok('(recording)', await lab.until(T, () => lessonCapture && lessonCapture.phase === 'recording', null, 15000)); await lab.write(T, 1, [[80, 160], [240, 170]]);
  await K.level(F, 'Beads paper', 1); await on(lab, async () => (await a()).guidance === 'concepts'); await K.rename(F, 'Beads paper', 'Beads and sharing'); await lab.wait(1200); await T.click('#lessonStopBtn'); lab.ok('the video is saved', await on(lab, async () => ((await a()).videos || []).length === 1, 30000)); lab.note('teacher said', await said(T)); await lab.wait(1000); await lab.shot(T, 'f1-teacher-video');
  lab.ok('the pupil in the paper sees the video, the name and the level', await lab.until(A, () => wsVideos.length === 1 && docName === 'Beads and sharing' && wsMeta.guidance === 'concepts'), await inside(A)); await lab.shot(A, 'f2-aisha');
  await tool(T, '#summaryBtn'); await T.waitForSelector('#lsModal .lsMsg'); await lab.shot(T, 'f3-summary-window'); lab.note('summary', (await lab.text(T, '#lsModal')).slice(0, 500));
  await T.click('#lsModal .lsClose'); await lab.wait(3000); lab.note('teacher title', await T.evaluate(() => docName)); await lab.write(T, 2); await lab.until(T, () => !dirty && !savingNow, null, 15000); await lab.wait(800); lab.ok('his open copy does not put the old name back', (await a()).name === 'Beads and sharing' && (await K.doc(lab, 'tutorWorksheets', id)).name === 'Beads and sharing', [(await a()).name, (await K.doc(lab, 'tutorWorksheets', id)).name]);
  await tap(B, /Beads/, 'Start it').catch(e => lab.note(e.message.split('\n')[0])); await lab.wsReady(B); lab.note('Bryan', await inside(B)); await lab.shot(B, 'f4-bryan'); await F.evaluate(() => { assignmentsAt = 0; document.dispatchEvent(new Event('visibilitychange')); }); await lab.wait(1500); show(lab, 'phone', await cards(F)); errs(lab, T, F, A, B);
}
aVideoWhileTheyWork.limit = 180000;
