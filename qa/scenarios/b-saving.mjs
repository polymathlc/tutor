import { KEYED, net, open, doc, docs, setPaper, state, watchToasts, toasts, clean } from '../home-help.mjs';
const strokeY = y => [[60, y], [240, y + 8]];

export async function strokeDuringASlowSave(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Slow Save', body: KEYED }), other = await lab.worksheet(kid, { name: 'Other Paper', body: KEYED });
  const page = await lab.page({ user: kid }); const n = await net(page); await open(page, 'Slow Save').click(); await lab.wsReady(page); n.write = 1500;
  await lab.write(page, 1, strokeY(140)); await lab.until(page, () => savingNow, null, 6000); await lab.write(page, 1, strokeY(240));
  await lab.until(page, () => !savingNow, null, 9000); const s = await state(page);
  lab.ok('the button does not say Saved while a stroke is not', !(s.save.includes('✓') && (await doc(lab, id)).ink < 2), { s, server: (await doc(lab, id)).ink }); n.write = 0;
  await page.click('#backBtn'); await open(page, 'Other Paper').click(); await lab.wait(6000);
  lab.ok('both strokes reached the server after ← and opening another paper', (await doc(lab, id)).ink === 2, { server: (await doc(lab, id)).ink }); clean(lab, page);
}
export async function strokeDuringASlowSaveThenReload(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Slow Save', body: KEYED });
  const page = await lab.page({ user: kid }); const n = await net(page); await open(page, 'Slow Save').click(); await lab.wsReady(page); n.write = 1500;
  await lab.write(page, 1, strokeY(140)); await lab.until(page, () => savingNow, null, 6000); await lab.write(page, 1, strokeY(240));
  await lab.until(page, () => !savingNow, null, 9000); n.write = 0; let asked = ''; page.on('dialog', d => { asked = d.message(); d.accept().catch(() => {}); });
  await page.reload(); await lab.signIn(page); await lab.wait(800); await open(page, 'Slow Save').click(); await lab.wsReady(page); await lab.wait(2500);
  const s = await state(page); lab.ok('both strokes survive closing the tab', s.ink === 2, { s, asked, server: (await doc(lab, id)).ink }); clean(lab, page);
}
export async function backDuringASaveThenOpenAnother(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Slow Save', body: KEYED }), other = await lab.worksheet(kid, { name: 'Other Paper', body: KEYED });
  const page = await lab.page({ user: kid }); const n = await net(page); await open(page, 'Slow Save').click(); await lab.wsReady(page); n.write = 2000;
  await lab.write(page, 1, strokeY(140)); await lab.until(page, () => savingNow, null, 6000); await lab.write(page, 1, strokeY(240)); await page.click('#backBtn'); await lab.wait(300);
  await open(page, 'Other Paper').click(); await lab.wait(9000); lab.ok('← while a save is on its way still saves the last stroke', (await doc(lab, id)).ink === 2, { server: (await doc(lab, id)).ink }); lab.note(await state(page)); clean(lab, page);
}
export async function logoThenAnotherPaper(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Logo Paper', body: KEYED }), other = await lab.worksheet(kid, { name: 'Other Paper', body: KEYED });
  const page = await lab.page({ user: kid, size: 'laptop' }); await open(page, 'Logo Paper').click(); await lab.wsReady(page);
  await lab.write(page, 1, strokeY(140)); await lab.write(page, 1, strokeY(240)); await page.click('#brandHome'); await lab.wait(200); await open(page, 'Other Paper').click(); await lab.wait(6000);
  lab.ok('the logo saves the page like ← does', (await doc(lab, id)).ink === 2, { server: (await doc(lab, id)).ink }); clean(lab, page);
}
export async function signOutStraightAfterWriting(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Sign Out Paper', body: KEYED });
  const page = await lab.page({ user: kid }); await open(page, 'Sign Out Paper').click(); await lab.wsReady(page); await lab.write(page, 1, strokeY(140));
  lab.note('sign out visible', await page.locator('#signOutBtn').isVisible()); await page.locator('#signOutBtn').click({ timeout: 3000 }).catch(e => lab.note(e.message.split('\n')[0])); await lab.wait(5000);
  lab.ok('signing out keeps the last stroke', (await doc(lab, id)).ink === 1, { server: (await doc(lab, id)).ink }); clean(lab, page);
}
export async function wifiDropsForAMinute(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Wifi Paper', body: KEYED }), other = await lab.worksheet(kid, { name: 'Other Paper', body: KEYED });
  const page = await lab.page({ user: kid, size: 'ipad' }); await open(page, 'Wifi Paper').click(); await lab.wsReady(page); await watchToasts(page);
  await page.context().setOffline(true); await lab.write(page, 1, strokeY(140)); await lab.wait(6000); lab.note('offline, 6 s after a stroke', await state(page)); await lab.shot(page, 'offline-writing');
  await lab.write(page, 1, strokeY(240)); await lab.wait(3500); await page.click('#backBtn'); await lab.wait(9000); await lab.shot(page, 'offline-home');
  lab.ok('the home screen still lists the papers, or says it is offline', await page.evaluate(() => !/No worksheets yet/.test(document.getElementById('wsList').innerText)), await lab.text(page, '#wsList'));
  lab.note(await toasts(page)); await page.context().setOffline(false); await lab.wait(1500);
  const seen = await lab.until(page, () => [...document.querySelectorAll('.wsCard h3')].some(h => /Wifi Paper/.test(h.textContent)), null, 20000); lab.ok('the papers come back by themselves when the wifi does', seen);
  if (!seen) { await page.evaluate(() => loadWorksheets()); await lab.wait(1500); }
  await open(page, 'Wifi Paper').click({ timeout: 8000 }).catch(e => lab.note(e.message.split('\n')[0])); await lab.wsReady(page).catch(() => {}); await lab.wait(3000); const s = await state(page);
  lab.ok('everything written offline is on the page again', s.ink === 2, { s, server: (await doc(lab, id)).ink }); await lab.shot(page, 'back-online'); clean(lab, page);
}
wifiDropsForAMinute.limit = 200000;
export async function twoDevices(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Shared Paper', body: KEYED });
  const pad = await lab.page({ user: kid, size: 'ipad' }); await open(pad, 'Shared Paper').click(); await lab.wsReady(pad); await lab.write(pad, 1, strokeY(140)); await lab.wait(4000);
  const lap = await lab.page({ user: kid, size: 'laptop' }); await open(lap, 'Shared Paper').click(); await lab.wsReady(lap); lab.ok('the laptop shows what the iPad wrote', (await state(lap)).ink === 1);
  for (const y of [240, 340, 440, 540]) await lab.write(lap, 1, strokeY(y)); await lab.wait(4500); lab.note('server after laptop', (await doc(lab, id)).ink); await lap.click('#backBtn');
  await lab.write(pad, 2, strokeY(140)); await lab.wait(4500); const d = await doc(lab, id);
  lab.ok('one stroke on the iPad left open does not wipe the laptop\u2019s work', d.ink >= 5, { server: d.ink }); lab.note(await state(pad)); clean(lab, pad);
}
export async function deletedOnTheOtherDevice(lab) {
  const kid = await lab.student(); const set = await setPaper(lab); const id = await lab.worksheet(kid, { id: 'copy1', name: 'P5 Heat Practice', subject: 'science', body: KEYED, extra: { assignmentId: set, sharedPdf: true, storagePath: 'tutor-worksheets/' + set + '.pdf' }, pageCount: 2 });
  const page = await lab.page({ user: kid }); await lab.wait(500); await lab.db.collection('tutorWorksheets').doc(id).delete(); await watchToasts(page);
  await open(page, 'P5 Heat Practice').click(); await lab.wait(3500); const s = await state(page); lab.note(s, await toasts(page));
  if (s.view === 'ws') { await lab.write(page, 1); await lab.wait(4500); }
  const all = await docs(lab); lab.note(all); lab.ok('a paper deleted on another device is not written into a record nobody owns', !all.some(d => !d.owner), all);
  await page.reload(); await lab.signIn(page); await lab.wait(1500); if (s.view === 'ws') lab.ok('what was written after opening it is still on the shelf', await page.evaluate(() => worksheets.some(w => w.id === 'copy1')), await page.evaluate(() => worksheets.length)); clean(lab, page);
}
