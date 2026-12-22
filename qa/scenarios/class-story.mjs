/* A Saturday class from beginning to end. */
import { open, said, mine, card, tap, set, reach, keyed } from '../help-teacher.mjs';
import { on } from '../saving-help.mjs';
const clean = (lab, ...ps) => lab.ok('no script errors', !ps.flatMap(p => p.errors).length, ps.flatMap(p => p.errors));

export async function theWholeClass(lab) {
  await lab.teacher();
  const names = ['Aisha Rahman', 'Bryan Koh Wei Jie', 'Caius Tan'], kids = await Promise.all(names.map(name => lab.student({ name, level: 'P5', subject: 'math' })));
  const other = await lab.student({ name: 'Devi P4', level: 'P4', subject: 'math' });
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await lab.shot(T, 'T1-empty-home');
  // Every page classed by the stand-in as the question it is; the back page is the key.
  lab.ai.keyPage = (n, of) => n === of ? { kind: 'answer_key', confidence: 0.99 } : { kind: 'question', confidence: 0.99 };
  await T.click('#uploadBtn'); await T.waitForTimeout(300); await lab.shot(T, 'T2-upload-window');
  await T.fill('#upName', 'P5 Division: Saturday'); const pdf = await lab.pdf(3, { key: true });
  const [ch] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upGo')]); await ch.setFiles([{ name: 'sat.pdf', mimeType: 'application/pdf', buffer: pdf }]);
  for (let i = 0; i < 5; i++) { await lab.wait(700); if (i === 1) await lab.shot(T, 'T3-uploading'); }
  lab.ok('it opens', await lab.until(T, () => view === 'ws' && pages.length && !wsKey.scanPending, null, 40000)); await lab.wait(1500); await lab.shot(T, 'T4-open');
  lab.note('key', await T.evaluate(() => ({ pages: wsKey.pages, rows: wsKey.rows.length, chip: document.getElementById('keyChip').textContent, state: wsMeta })), await said(T));
  await T.click('#keyChip'); await lab.wait(300); await lab.shot(T, 'T5-key-window'); await T.click('#keyClose');
  await lab.until(T, () => !dirty && !savingNow, null, 15000); await T.click('#backBtn'); await reach(lab, T, 'P5 Division'); await lab.wait(800); await lab.shot(T, 'T6-shelf-after');
  const isSet = await T.evaluate(() => assignments.length); lab.note('set by the upload?', isSet, await said(T));
  if (!isSet) lab.ok('set', await set(lab, T, 'P5 Division'), await said(T)); await lab.wait(500); await lab.shot(T, 'T7-set');
  // three pupils at the same moment
  const Ps = []; for (const k of kids) Ps.push(await open(lab, k, { size: 'ipad' })); const D = await open(lab, other, { size: 'ipad' });
  for (const P of Ps) lab.ok('it is on the shelf', await reach(lab, P, 'P5 Division')); lab.ok('and not on the P4 pupil’s', await D.evaluate(() => !/Division/.test(document.getElementById('homeView').innerText)));
  await lab.shot(Ps[0], 'P1-home'); await Promise.all(Ps.map(P => tap(P, 'P5 Division', 'Start it'))); await Promise.all(Ps.map(P => lab.wsReady(P))); await lab.shot(Ps[0], 'P2-started');
  for (const P of Ps) lab.ok('three pages, no key', await P.evaluate(() => studentPages().map(x => x.num).join()) === '1,2,3');
  await Promise.all(Ps.map((P, i) => lab.write(P, 1, [[80, 160 + i * 40], [240, 170 + i * 40]]))); await lab.wait(3000);
  const docs = (await lab.db.collection('tutorWorksheets').where('assignmentId', '!=', '').get()).docs.map(d => d.data()); lab.ok('one copy each', docs.length === 3 && new Set(docs.map(d => d.ownerUid)).size === 3, docs.length);
  lab.ok('each with its own stroke', docs.every(d => JSON.parse(d.body).annotations.length === 1), docs.map(d => JSON.parse(d.body).annotations.length));
  // People, while they work
  await Ps[0].evaluate(() => usageFlush(true)); await T.click('#peopleBtn'); await lab.wait(1200); await lab.shot(T, 'T8-people'); lab.note('people', (await lab.text(T, '#peopleBody')).slice(0, 600));
  await T.locator('#peopleBody .peopleRow').first().click(); await lab.wait(1200); await lab.shot(T, 'T9-person'); await T.click('#personClose'); await T.click('#peopleClose');
  // the class's paper is renamed, and taken off, while they are in it
  await tap(T, 'P5 Division', 'Rename'); await lab.wait(300); await lab.shot(T, 'T10-rename'); await T.fill('#wsNameInput', 'Division practice 2'); await T.click('#wsNameGo'); await lab.wait(1500);
  lab.note('open copy’s title after a rename', await Ps[0].evaluate(() => docName), await lab.text(Ps[0], '#wsTitle')); 
  await tap(T, 'Division practice 2', 'take it off'); await lab.wait(800); await lab.shot(T, 'T11-take-off'); await T.locator('#delYes:enabled').click(); await lab.wait(1500); await lab.shot(T, 'T12-off'); await lab.shot(Ps[0], 'P3-withdrawn');
  lab.note('pupil heard', await said(Ps[0])); await lab.write(Ps[0], 1, [[80, 300], [240, 310]]); await lab.wait(2500);
  await Ps[0].click('#backBtn'); await lab.wait(2500); await lab.shot(Ps[0], 'P4-shelf-withdrawn'); lab.note('pupil’s shelf', (await Ps[0].evaluate(() => document.getElementById('wsList').innerText)).slice(0, 400));
  await tap(T, 'Division practice 2', 'Set for my students'); await T.click('#pushGo'); await lab.until(T, () => assignments.length === 1); await lab.wait(1000);
  clean(lab, T, D, ...Ps);
}
theWholeClass.limit = 240000;

export async function theSummaryIsLostWhenTheLevelIsChanged(lab) {
  await lab.teacher(); const u = n => 'https://firebasestorage.googleapis.com/v0/b/mathgen--app.firebasestorage.app/o/pdf-annotator%2Flesson-x.' + n + '?alt=media';
  const video = { id: 'v1abc', type: 'video', page: 1, x: 100, y: 100, label: 'Q1', url: u('webm'), ts: 1, lessonRecording: { version: 1, manifestUrl: u('json'), duration: 4000, pdfHash: 'x', title: 'Q1' } };
  const id = await mine(lab, 'Beads paper', [4]); await lab.db.collection('tutorWorksheets').doc(id).update({ videos: [video], videoNotes: { v1abc: { v: 1, text: 'Divide 72 by 3 to get 24 beads.', at: Date.now(), ms: 4000 } } });
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }), kid = await lab.student({ level: 'P5' }); await reach(lab, T, 'Beads paper'); await set(lab, T, 'Beads paper'); await lab.wait(500);
  const a = async () => (await lab.db.collection('tutorAssignments').doc(id).get()).data(); lab.ok('a summary written before the paper was set reaches the class', !!(await a()).videoNotes?.v1abc, Object.keys(await a()));
  await lab.db.collection('tutorAssignments').doc(id).update({ videoNotes: { v1abc: { v: 1, text: 'Divide 72 by 3 to get 24 beads.', at: Date.now(), ms: 4000 } } });
  const P = await open(lab, kid); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P); await P.click('#summaryBtn'); lab.ok('(the pupil reads it)', /Divide 72/.test(await lab.text(P, '#lsBody')));
  await tap(T, 'Beads paper', 'Level for the class'); await T.click('#pushGo'); await lab.wait(2000);
  lab.ok('changing the help level leaves the written summary', !!(await a()).videoNotes?.v1abc && /Divide 72/.test(await lab.text(P, '#lsBody')), (await lab.text(P, '#lsBody')).slice(0, 200)); await lab.shot(P, 'summary-after-level');
  clean(lab, T, P);
}
