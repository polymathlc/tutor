/* A pupil presses Start on a paper the class was set. It opens — and must not also say it could not be started. */
export async function startASetPaper(lab) {
  await lab.teacher(); const kid = await lab.student({ name: 'Caius Tan' });
  const id = await lab.worksheet(lab.TEACHER, { id: 'setpaper1', name: 'Fractions homework' }), now = lab.Timestamp.now();
  await lab.db.collection('tutorAssignments').doc(id).set({ name: 'Fractions homework', level: 'P5', subject: 'math', guidance: 'method', storagePath: 'tutor-worksheets/' + id + '.pdf', pageCount: 3, active: true, setBy: 'Mr Chung', keyPages: [], keyRows: [], keyScanned: true, keyScanVersion: 2, createdAt: now, updatedAt: now });
  const page = await lab.page({ user: kid }); await lab.wait(1500); await lab.shot(page, 'set-paper-on-the-shelf');
  await page.evaluate(() => { window.__toasts = []; const t = window.toast; window.toast = function (m) { __toasts.push(m); return t.apply(this, arguments); }; });
  const start = page.locator('button:visible', { hasText: /^.{0,4}Start/ }).first(); lab.note('start buttons', await page.locator('button:visible', { hasText: 'Start' }).allInnerTexts());
  await start.click(); lab.ok('it opens', await lab.until(page, () => view === 'ws' && currentDocId, null, 20000)); await lab.wait(1200); await lab.shot(page, 'just-started');
  const said = await page.evaluate(() => window.__toasts); lab.ok('no “could not be started” over a paper that opened', !said.some(t => /could not/i.test(t)), said); lab.note(page.errors);
}
