export async function studentDay(lab) {
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5' });
  const page = await lab.page({ user: kid });
  await lab.shot(page, 'home');
  await lab.upload(page);
  lab.ok('the upload opens the worksheet', await lab.until(page, () => view === 'ws' && pages.length === 3, null, 25000));
  lab.ok('the answer-key look finishes and the page shows', await lab.until(page, () => !wsKey.scanPending && pages[0].canvas.width > 50, null, 20000));
  await lab.wait(800); await lab.shot(page, 'worksheet');
  await lab.write(page, 1); await lab.write(page, 1, [[60, 300], [240, 310]]);
  lab.ok('ink is on the page', await page.evaluate(() => annotations.length) >= 2, await page.evaluate(() => annotations.length));
  await page.evaluate(() => openBuddy('marking')); await lab.wait(300);
  await lab.shot(page, 'before-marking');
  await page.evaluate(() => runMarking());
  lab.ok('marks arrive', await lab.until(page, () => marking.items.length >= 4, null, 30000), await page.evaluate(() => marking.items.length));
  await lab.wait(1500); await lab.shot(page, 'marked');
  await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn');
  lab.ok('the lesson starts', await lab.until(page, () => liveTutor.phase === 'live', null, 20000), await lab.text(page, '#liveStatus'));
  await lab.voice.ask('Can you help me with question 1');
  lab.ok('the tutor is given words to say', await (async () => { for (let i = 0; i < 60; i++) { if (lab.voice.heard('session.commentary.append').length) return true; await lab.wait(200); } return false; })(), lab.voice.events.map(e => e.type));
  lab.note(lab.voice.heard('session.commentary.append').map(e => e.content));
  await lab.shot(page, 'live');
  await page.evaluate(() => stopLiveTutor('')); await lab.wait(1000);
  lab.note('worksheets', (await lab.db.collection('tutorWorksheets').get()).docs.map(d => Object.keys(d.data()).join(',')));
  lab.ok('no script errors', !page.errors.length, page.errors); lab.note('logs', page.logs); lab.note('leaks', page.leaks);
}
export async function teacherHome(lab) {
  await lab.teacher(); const page = await lab.page({ user: lab.TEACHER, size: 'laptop' });
  await lab.shot(page, 'teacher-home'); lab.ok('teacher signed in', await page.evaluate(() => isAdmin(currentUser)));
  lab.ok('no script errors', !page.errors.length, page.errors); lab.note('logs', page.logs); lab.note('leaks', page.leaks);
}
