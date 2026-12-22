import { setup, toastText, clean } from '../h.mjs';
/* Pressing Start on a paper the teacher set, and opening a paper by its link, both work and then say they failed. */
export async function startSaysItFailed(lab) {
  const { kid, page, ids } = await setup(lab, { open: false });
  const w = (await lab.db.collection('tutorWorksheets').doc(ids[0]).get()).data();
  await lab.db.collection('tutorAssignments').doc('set1').set({ active: true, name: 'Set paper', level: 'P5', subject: 'math', guidance: 'method', guidanceLocked: false, createdAt: lab.Timestamp.now(), storagePath: w.storagePath, pageCount: 2, setBy: 'Mr Chung', keyPages: [], keyRows: [], keyScanVersion: 2 });
  await page.reload(); await lab.signIn(page); await lab.until(page, () => assignments.length); await lab.wait(500); await lab.shot(page, 'home-with-set-paper');
  await page.evaluate(() => { window.__toasts = []; const t = toast; toast = (m, ms) => { window.__toasts.push(m); return t(m, ms); }; });
  const start = page.locator('button', { hasText: /^Start/ }); lab.note('start buttons', await start.count()); if (await start.count()) await start.first().click(); else await page.evaluate(() => startAssignment('set1'));
  await lab.wsReady(page); await lab.shot(page, 'started');
  const said = await page.evaluate(() => window.__toasts); lab.ok('starting a set paper does not say it failed', !said.some(t => /could not be started/.test(t)), said);
  const p2 = await lab.page({ user: kid, path: '/index.html?ws=' + ids[0], signIn: true }).catch(e => { lab.note('second page: ' + e.message.split('\n')[0]); return lab.open.at(-1); });
  await lab.until(p2, () => view === 'ws' && pages.length === 2, null, 15000); await lab.wait(300); const t2 = await toastText(p2); await lab.shot(p2, 'opened-by-link');
  lab.ok('opening a paper by its link does not say it failed', !/could not be opened/.test(t2), t2);
  clean(lab, page);
}
