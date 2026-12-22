/* Opening, writing, marking and a live lesson: the day of one pupil, with nothing going wrong. */
export async function aDayWithStudyBuddy(lab) {
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), page = await lab.page({ user: kid });
  await lab.upload(page); await lab.wsReady(page);
  lab.ok('an upload opens', await page.evaluate(() => pages.length === 3));
  await lab.write(page, 1); await page.evaluate(() => { openBuddy('marking'); runMarking(); });
  lab.ok('marks arrive', await lab.until(page, () => !marking.running && marking.items.length === 12, null, 40000), await page.evaluate(() => marking.items.length));
  await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn');
  lab.ok('a live lesson starts', await lab.until(page, () => liveTutor.phase === 'live', null, 20000), await lab.text(page, '#liveStatus'));
  await lab.voice.ask('Can you help me with question 1');
  let heard = false; for (let i = 0; i < 60 && !heard; i++) { heard = lab.voice.heard('session.commentary.append').length > 0; await lab.wait(200); }
  lab.ok('the tutor answers out loud', heard);
  lab.ok('no script errors', !page.errors.length, page.errors);
}
export async function startingASetPaperIsQuiet(lab) {
  const t = await lab.teacher(), kid = await lab.student({ level: 'P5', subject: 'math' }), id = await lab.worksheet(t, { id: 'setpaper', name: 'Set paper' });
  const w = (await lab.db.collection('tutorWorksheets').doc(id).get()).data();
  await lab.db.collection('tutorAssignments').doc(id).set({ ...w, active: true, setBy: 'Mr Chung', guidance: 'method', keyPages: [], keyRows: [], createdAt: lab.Timestamp.now() });
  const page = await lab.page({ user: kid });
  lab.ok('it is on the shelf', await lab.until(page, () => assignmentsForMe().length === 1));
  await page.evaluate(() => { window.__said = []; const t0 = toast; toast = (m, n) => { window.__said.push(m); return t0(m, n); }; });
  await page.evaluate(() => startAssignment('setpaper')); await lab.wsReady(page);
  const said = await page.evaluate(() => window.__said);
  lab.ok('nothing says it failed', !said.some(m => /could not/i.test(m)), said);
  lab.ok('no script errors', !page.errors.length, page.errors);
}
