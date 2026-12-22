import * as H from '../help.mjs';
async function practise(lab, release) {
  lab.release = release; await lab.teacher(); const kid = await lab.student({ name: 'Caius Tan', students: H.TWO }); await lab.worksheet(kid, { name: 'P3 plants', level: 'P3', subject: 'science' }); await lab.worksheet(kid, { name: 'P5 beads', level: 'P5' });
  const page = await lab.page({ user: lab.TEACHER, size: 'laptop' }); H.dialogs(page, true); lab.note('interface', await page.evaluate(() => ({ enabled: interfaceRelease.enabled(), mounted: studyMounted })));
  await page.click('#peopleBtn'); await page.waitForSelector('.peopleRow'); await lab.shot(page, 'people-' + release); await page.click('.peopleRow'); await page.waitForSelector('text=Practise as Jun Wei Goh'); await lab.wait(300); await lab.shot(page, 'person-' + release);
  await page.click('text=Practise as Jun Wei Goh'); await lab.wait(300); await lab.shot(page, 'practise-ask-' + release); await page.click('text=Start practice');
  const ok = await lab.until(page, u => typeof currentUser !== 'undefined' && currentUser && currentUser.uid === u && document.getElementById('centrePracticeBanner'), kid.uid, 20000); await lab.wait(1500);
  lab.ok(release + ': practice opens as the chosen student', ok, await page.evaluate(() => ({ user: currentUser && currentUser.uid, card: document.getElementById('signedOutCard').checkVisibility(), modal: document.querySelector('.centreStatus')?.textContent }))); await lab.shot(page, 'practice-' + release);
  return { page, kid, ok };
}
export async function practiceClassic(lab) {
  const { page, kid } = await practise(lab, 'classic'); let t = await H.seen(page); lab.ok('the chosen child’s papers only', /P3 plants/.test(t) && !/P5 beads/.test(t)); lab.ok('no teacher buttons', !/People/.test(await lab.text(page, 'header')), await lab.text(page, 'header'));
  await page.reload(); lab.ok('practice stays across a reload', await H.isIn(lab, page, kid.uid)); await lab.wait(900); lab.ok('still the chosen child', /Jun Wei/.test(await lab.text(page, '#centrePracticeName') || ''));
  await page.setViewportSize({ width: 390, height: 844 }); await lab.wait(400); await lab.shot(page, 'practice-phone'); const bad = await lab.sideways(page); lab.ok('banner fits a phone', !bad.length, bad); await page.setViewportSize({ width: 1366, height: 768 });
  const id = (await lab.db.collection('tutorWorksheets').where('name', '==', 'P3 plants').get()).docs[0].id; await lab.openWs(page, id); await lab.wait(3200); await lab.write(page, 1); await page.click('#centrePracticeEnd'); lab.ok('ending practice signs out', await H.isOut(lab, page, 20000)); await lab.wait(800); lab.ok('the last writing was saved first', (await H.saved(lab, id)).ink === 1, await H.saved(lab, id)); await lab.shot(page, 'practice-ended');
  await H.inAs(lab, page, lab.TEACHER); lab.ok('the teacher signs back in', await page.evaluate(() => isAdmin(currentUser))); await page.reload(); lab.ok('and stays signed in', await H.isIn(lab, page, lab.TEACHER.uid));
  // the next family on this device is not handed the practice child's place in the list
  const fam = await lab.student({ students: [{ name: 'Older Lee', level: 'P6', subject: 'math' }, { name: 'Younger Lee', level: 'P4', subject: 'math' }] }); await H.outBtn(page); await H.isOut(lab, page); await H.inAs(lab, page, fam); lab.ok('next family starts on their first child', /Older/.test(await lab.text(page, '#whoAmI')), await lab.text(page, '#whoAmI')); H.end(lab, page);
}
export async function practiceOwnerPreview(lab) { const { page } = await practise(lab, 'owner'); H.end(lab, page); }
export async function practicePublished(lab) { const { page } = await practise(lab, 'published'); H.end(lab, page); }
export async function addCentreStudent(lab) {
  await lab.teacher(); const page = await lab.page({ user: lab.TEACHER, size: 'ipad' }); await page.click('#peopleBtn'); await lab.wait(700); await page.click('#peopleAddStudent'); await page.fill('#centreStudentName', '  Nur Syafiqah  '); await page.selectOption('#centreStudentLevel', 'P3'); await lab.wait(100); await lab.shot(page, 'add-student');
  lab.offlineFns.add('studyBuddyCentre'); await page.click('text=Add student >> nth=-1'); await lab.until(page, () => /Retry/.test(document.querySelector('.centreModalFoot')?.innerText || '')); lab.note('offline words', await lab.text(page, '.centreStatus')); await lab.shot(page, 'add-offline'); lab.offlineFns.clear();
  await page.locator('.centreModalFoot .btnPrimary').dblclick(); lab.ok('added on retry', await lab.until(page, () => /has been added/.test(document.querySelector('.centreModalBody')?.innerText || '')), await lab.text(page, '.centreStatus')); const rows = (await lab.db.collection('studentProfiles').get()).docs.map(d => d.data().name); lab.ok('one row only', rows.length === 1, rows); await lab.shot(page, 'added');
  await page.locator('.centreModalFoot .btnPrimary').click(); await lab.wait(300); await page.click('text=Start practice'); lab.ok('practice opens for the new student', await lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && /^centre_/.test(currentUser.uid) && document.getElementById('centrePracticeBanner'), null, 20000)); await lab.wait(1200); await lab.shot(page, 'new-student-practice'); H.end(lab, page);
}
