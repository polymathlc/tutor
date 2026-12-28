/* 👥 My students and “Who is this for?” (v1.116.0), against the real emulators: the window is answered by hand here
   (answer: false), the work lands on the child who was chosen, and adding a child writes the roster and nothing else. */
const home = (lab, page) => lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && myStudents.length && view === 'home', null, 20000).then(() => lab.wait(400));
const asked = (lab, page) => lab.until(page, () => { const m = document.getElementById('studentsModal'); return m && m.classList.contains('open') && document.getElementById('stuTitle').textContent === 'Who is this for?'; }, null, 5000);
const pick = (page, name) => page.locator('#studentsModal button.stuRow', { hasText: name }).first().click();
const doc = async (lab, id) => (await lab.db.collection('tutorWorksheets').doc(id).get()).data();
const KIDS = [{ name: 'Ann Goh', level: 'P5', subject: 'math' }, { name: 'Ben Goh', level: 'P5', subject: 'math' }];

/* Each activity asks, the answer is who it is for, and “Not now” does nothing. */
export async function everyActivityAsksAndFilesItUnderTheChild(lab) {
  // Study Buddy. Polymath Papers asks once a visit, from its own three buttons: papers.mjs.
  for (const [at, app] of [['/index.html', 'Tutor']]) {
    const fam = await lab.student({ students: KIDS }), page = await lab.page({ user: fam, size: 'ipad', path: at, answer: false }); await home(lab, page);
    await page.click('#mistakesBtn'); lab.ok(app + ': the mistake book asks first', await asked(lab, page));
    await page.click('#stuClose'); lab.ok(app + ': “Not now” opens nothing', await page.evaluate(() => view === 'home' && !document.querySelector('#studentsModal.open')));
    await page.click('#mistakesBtn'); await asked(lab, page); await pick(page, 'Ben Goh');
    lab.ok(app + ': choosing Ben opens Ben’s book', await lab.until(page, () => view === 'mistake' && activeStudent().name === 'Ben Goh', null, 8000), await page.evaluate(() => [view, activeStudent().name]));
    await page.evaluate(() => goHome()); await home(lab, page);
    await page.click('#uploadBtn'); lab.ok(app + ': ⬆ Upload asks first', await asked(lab, page)); await pick(page, 'Ann Goh');
    lab.ok(app + ': and then the upload window opens', await lab.until(page, () => !!document.querySelector('#uploadModal.open'), null, 5000));
    await page.fill('#upName', 'Ann’s own ' + app);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10000 }), page.click('#upGo')]);
    await chooser.setFiles([{ name: 'ann.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(1) }]);
    await lab.until(page, n => currentDocId && docName === n, 'Ann’s own ' + app, 20000); const id = await page.evaluate(() => currentDocId), d = await doc(lab, id);
    lab.ok(app + ': the upload is Ann’s, on this sign-in, and not in the class library', d && d.child === 'Ann Goh' && d.ownerUid === fam.uid && !(await lab.db.collection('tutorAssignments').doc(id).get()).exists, d && [d.child, d.ownerUid === fam.uid]);
    lab.ok(app + ': the window was only ever the one asked for', !page.errors.length, page.errors);
    await page.context().close();
  }
}
everyActivityAsksAndFilesItUnderTheChild.limit = 140000;

/* ➕ Add a student: the older paper with no name gets its owner first, and the row keeps everything else on it. */
export async function addingAChildNamesTheOldPapersFirst(lab) {
  const fam = await lab.student({ name: 'Mei Goh', level: 'P5', subject: 'math' }), old = await lab.worksheet(fam, { name: 'Her old one', pageCount: 1 });
  await lab.db.collection('studentProfiles').doc(fam.uid).set({ ansKeyOwn: { kept: true } }, { merge: true });
  const page = await lab.page({ user: fam, size: 'ipad', answer: false }); await home(lab, page);
  await page.click('#studentsBtn'); await lab.until(page, () => !!document.querySelector('#studentsModal.open #stuAddOpen'), null, 5000);
  await page.click('#stuAddOpen'); await page.fill('#stuName', 'Jun Goh');
  await page.locator('#stuAdd .pickChip', { hasText: /^P4$/ }).click(); await page.locator('#stuAdd .pickChip', { hasText: /^Mathematics$/ }).first().click();
  await page.click('#stuAddSave'); lab.ok('Jun is added', await lab.until(page, () => myStudents.length === 2, null, 15000), await page.evaluate(() => myStudents.map(s => s.name)));
  const row = (await lab.db.collection('studentProfiles').doc(fam.uid).get()).data();
  lab.ok('the roster on the server has both', (row.tutorOnboard.students || []).map(s => s.name).join() === 'Mei Goh,Jun Goh', row.tutorOnboard.students);
  lab.ok('and nothing else on the row was touched', row.ansKeyOwn && row.ansKeyOwn.kept === true && row.level === 'P5' && row.tutorOnboard.parent === 'Parent Tan', [row.level, row.tutorOnboard.parent]);
  lab.ok('the old paper is Mei’s now, so it never shows on Jun’s shelf', (await doc(lab, old)).child === 'Mei Goh', (await doc(lab, old)).child);
  lab.ok('no script errors', !page.errors.length, page.errors);
}
addingAChildNamesTheOldPapersFirst.limit = 90000;
