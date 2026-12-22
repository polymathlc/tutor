import { teacherPage, pupilPage, paper, doc, cardBtn, cardText, toastText, toasts, setPaper, reload, clean } from '../teach.mjs';
export async function rosterAndPractice(lab) {
  const T = await teacherPage(lab); const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), two = await lab.student({ students: [{ name: 'Ann Lee', level: 'P4', subject: 'both' }, { name: 'Ben Lee', level: 'P6', subject: 'math' }] });
  await paper(lab, 'Beads paper'); const P = await pupilPage(lab, kid); await lab.upload(P, { name: 'My own paper' }); await lab.until(P, () => view === 'ws' && pages.length === 3 && !wsKey.scanPending, null, 30000); await P.click('#backBtn'); await lab.wait(1500);
  await reload(lab, T); await setPaper(T, 'Beads paper'); await lab.wait(1500);
  await T.click('#peopleBtn'); await lab.wait(1500); await lab.shot(T, 'people'); lab.note(await lab.text(T, '#peopleBody'));
  await T.fill('#peopleSearch', 'ben'); await lab.wait(200); lab.note('search', await lab.text(T, '#peopleBody')); await T.fill('#peopleSearch', '(zz'); await lab.wait(200); lab.note('none', await lab.text(T, '#peopleBody')); await T.fill('#peopleSearch', '');
  // add a centre student, double click, long and Chinese name
  await T.click('#peopleAddStudent'); await lab.wait(300); await lab.shot(T, 'add-student'); await T.click('.centreModalFoot .btnPrimary'); await T.fill('#centreStudentName', '陈小明 Xiao Ming'); await T.selectOption('#centreStudentLevel', 'P3'); lab.note('P3 subjects', await T.locator('#centreStudentSubject option').allInnerTexts()); await T.selectOption('#centreStudentLevel', 'P5'); await T.selectOption('#centreStudentSubject', 'both');
  await T.locator('.centreModalFoot .btnPrimary').dblclick(); await T.getByText('has been added').waitFor({ timeout: 15000 }).catch(e => lab.note('add', e.message.split('\n')[0])); await lab.shot(T, 'added');
  const made = (await lab.db.collection('studentProfiles').get()).docs.filter(d => /小明/.test(JSON.stringify(d.data()))); lab.ok('one student made', made.length === 1, made.length); await T.locator('.centreModalFoot button', { hasText: 'Done' }).click();
  // open Caius: usage
  await T.locator('.peopleRow', { hasText: 'Caius' }).click(); await lab.wait(1500); await lab.shot(T, 'person'); lab.note('person', (await lab.text(T, '#personBody') || '').slice(0, 900));
  await T.locator('#personBody button', { hasText: 'Edit access' }).click(); await lab.wait(200); await T.selectOption('#centreStudentLevel', 'P6'); await T.selectOption('#centreStudentSubject', 'science'); await T.locator('.centreModalFoot .btnPrimary').click(); await lab.wait(2500); lab.note('edited', await toastText(T), JSON.stringify((await doc(lab, 'studentProfiles', kid.uid)).tutorOnboard.students)); await lab.shot(T, 'person-edited');
  lab.note('pupil still open sees', await P.evaluate(() => [document.getElementById('whoAmI').textContent, worksheets.length])); await reload(lab, P); lab.note('pupil after reload', await P.evaluate(() => [document.getElementById('whoAmI').textContent, worksheets.map(w => w.name)])); await lab.shot(P, 'pupil-after-level-change');
  await T.click('#personClose'); await lab.wait(300);
  // practise as the new student
  await T.locator('.peopleRow', { hasText: '小明' }).click(); await lab.wait(1500); await T.locator('#personBody button', { hasText: 'Practise as' }).click(); await lab.wait(300); await lab.shot(T, 'practise-box'); await T.locator('.centreModalFoot button', { hasText: 'Start practice' }).click();
  await T.waitForFunction(() => document.getElementById('centrePracticeBanner'), null, { timeout: 25000 }).catch(e => lab.note('practice', e.message.split('\n')[0])); await lab.wait(2500); await lab.shot(T, 'practising'); lab.note('banner', await lab.text(T, '#centrePracticeBanner')); 
  lab.ok('no teacher controls in practice', await T.evaluate(() => ['peopleBtn', 'notesBtn', 'engineBtn', 'setAllBtn'].every(i => !document.getElementById(i).checkVisibility()) && !isAdmin(currentUser)));
  const x = await cardText(T, 'Beads paper'); lab.ok('the centre student sees the class paper', !!x, x); if (x) { await cardBtn(T, 'Beads paper', 'Start it'); await lab.wsReady(T); await lab.write(T, 1); await lab.wait(300); await lab.shot(T, 'practising-ws'); }
  await T.click('#centrePracticeEnd'); await T.waitForFunction(() => typeof currentUser !== 'undefined' && !currentUser && document.getElementById('signInBtn2').checkVisibility(), null, { timeout: 20000 }).catch(e => lab.note('end', e.message.split('\n')[0])); await lab.wait(1000); await lab.shot(T, 'practice-ended');
  const uid = made[0]?.id, ws = (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', uid || 'x').get()).docs.map(d => JSON.parse(d.data().body).annotations.length); lab.ok('the work was saved to the student', ws[0] === 1, ws);
  await T.click('#signInBtn2'); await lab.until(T, () => currentUser && isAdmin(currentUser) && document.getElementById('peopleBtn').checkVisibility(), null, 15000); lab.note('teacher back', await T.evaluate(() => document.getElementById('whoAmI').textContent)); clean(lab, T, P);
}
rosterAndPractice.limit = 200000;
export async function notesAndEngine(lab) {
  const T = await teacherPage(lab), kid = await lab.student(); await reload(lab, T);
  await T.click('#notesBtn'); await lab.wait(1200); await lab.shot(T, 'notes-empty'); await T.locator('#notesBody button', { hasText: 'Add a note' }).click(); await lab.wait(300); await T.fill('#qnText', 'Always write the unit.\n<script>alert(1)</script> 单位要写'); await lab.shot(T, 'quick-note'); await T.locator('#qnSave').dblclick(); await lab.wait(1800);
  const notes = (await lab.db.collection('users').doc(lab.TEACHER.uid).collection('teachingNotes').get()).docs; lab.ok('one note after a double tap on Save', notes.length === 1, notes.map(n => n.id)); lab.note('window', (await lab.text(T, '#notesBody') || '').slice(0, 700)); await lab.shot(T, 'notes-one');
  const P = await pupilPage(lab, kid); await lab.wait(1500); lab.note('pupil notes', await P.evaluate(() => [teachingNotes.length, document.getElementById('notesBtn').checkVisibility()]));
  await T.locator('#notesBody .btnDanger').first().click(); await lab.wait(1500); lab.note('deleted', T.dialogs, (await lab.text(T, '#notesBody') || '').slice(0, 300), 'pupil', await P.evaluate(() => teachingNotes.length));
  await T.click('#notesClose'); await T.click('#engineBtn'); await lab.wait(400); await lab.shot(T, 'engine'); lab.note('engine', (await lab.text(T, '#engineBody') || '').slice(0, 500)); const o = await T.locator('#engPrefer option').evaluateAll(x => x.map(n => n.value)); lab.note('options', o); await T.selectOption('#engPrefer', o.at(-1)); await lab.wait(1500); lab.note('engine now', (await lab.text(T, '#engineBody') || '').slice(0, 160), await toastText(T), 'button', await lab.text(T, '#engineBtn')); lab.note('pupil prefers', await P.evaluate(() => window.aiEngines && window.aiEngines().preferred));
  lab.ok('a pupil cannot open the teacher windows', await P.evaluate(() => { openPeople(); openNotesModal(); openEngineModal(); openQuickNoteModal(); openShelfNameModal(''); return !document.querySelector('.modalBack.open'); }));
  clean(lab, T, P);
}
