/* LOOK-1: a set paper, started for the first time, opens AND says it could not be started. */
export async function startingASetPaperSaysItFailed(lab) {
  const t = await lab.teacher(), kid = await lab.student({ name: 'Mei Ling Ong', level: 'P5' });
  await lab.worksheet(t, { id: 'seed', name: 'Set paper', pageCount: 1 });
  const teach = await lab.page({ user: lab.TEACHER, size: 'laptop' });
  await lab.openWs(teach, 'seed'); await lab.write(teach, 1); await teach.evaluate(async () => { await performSave(); await loadWorksheets(); showView('home'); openPushModal('seed'); }); await lab.wait(500); await teach.click('#pushGo'); await lab.wait(2500);
  const page = await lab.page({ user: kid, size: 'ipadWide' });
  const set = await page.evaluate(() => assignments.map(a => a.name)); lab.note('set for the class', set);
  await page.evaluate(() => { window.__toasts = []; const real = toast; window.toast = toast = function (m, ms) { window.__toasts.push(m); return real(m, ms); }; });
  const start = page.locator('.setCard button.btnPrimary, .wsCard button.btnPrimary').first(); lab.note('button', await start.innerText()); await start.click();
  lab.ok('the paper opens', await lab.until(page, () => view === 'ws' && pages.length, null, 20000)); await lab.wait(1200);
  await lab.shot(page, 'started-set-paper');
  const said = await page.evaluate(() => window.__toasts); lab.note('toasts', said);
  lab.ok('LOOK-1 nothing says it could not be started', !said.some(x => /could not be started|not defined/.test(x)), said);
  await page.evaluate(() => { showView('home'); }); await lab.wait(600);
  await page.locator('.wsCard button.btnPrimary').first().click(); await lab.wait(3000);
  lab.ok('LOOK-1 opening a paper leaves no script error', !page.errors.length, page.errors);
}
