import { KEYED, pen, line, ids, until, words, said, label, saved, noErrors, draw, set, busy } from '../storm-help.mjs';
import * as P from '../practice-help.mjs';
export async function startFreshWithNoInternet(lab) {
  const kid = await lab.student(); await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }); await P.mistake(lab, kid.uid, { id: 'm1' }); const page = await lab.page({ user: kid }); await words(page); await lab.until(page, () => worksheets.length === 1 && mistakes.length === 1);
  await page.context().setOffline(true); await page.evaluate(() => { freshOpen(); }); await lab.wait(13000); const t = await lab.text(page, '#freshBody') || ''; lab.ok('it does not say the slate is clean', !/already clean/.test(t), t.slice(-160)); await lab.shot(page, 'fresh-offline'); await page.context().setOffline(false); noErrors(lab, page);
}
export async function startFreshOnADeadLine(lab) {
  const kid = await lab.student(); await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }); await P.mistake(lab, kid.uid, { id: 'm1' }); const page = await lab.page({ user: kid }); await words(page); await lab.until(page, () => worksheets.length === 1 && mistakes.length === 1);
  await page.evaluate(() => { freshOpen(); }); await page.waitForSelector('#freshAgreeBox'); await page.check('#freshAgreeBox'); const n = await line(page); n.set('dead'); await page.click('#freshGo'); await lab.wait(45000); lab.ok('there is a way out of the window', await page.evaluate(() => !document.getElementById('freshModal').classList.contains('open') || !document.getElementById('freshCancel').disabled), await lab.text(page, '#freshModal')); await lab.shot(page, 'fresh-dead'); n.set('ok'); await lab.wait(3000); lab.note(await said(page)); noErrors(lab, page);
}
/* Signing out and in on a shared iPad whose line is up and carries nothing. */
export async function signingOutOnADeadLine(lab) {
  const a = await lab.student({ name: 'Caius Tan' }), b = await lab.student({ name: 'Devi Raj' }), id = await lab.worksheet(a, { name: 'Apple', body: KEYED, pageCount: 1 }), hers = await lab.worksheet(b, { name: 'Cherry', body: KEYED, pageCount: 1 }), page = await lab.page({ user: a }); await words(page); await lab.openWs(page, id); const n = await line(page); n.set('dead');
  await lab.write(page, 1, [[60, 140], [240, 150]]); const t = Date.now(); await page.click('#signOutBtn'); lab.ok('signed out within 15 s', await lab.until(page, () => !currentUser, null, 15000), Date.now() - t); lab.note('ms', Date.now() - t, (await said(page)).slice(-2)); n.set('ok', { drop: true });
  await page.evaluate(u => { window.__qaUser = u; }, { sub: b.sub, uid: b.uid, email: b.email, name: b.name }); await page.click('#signInBtn2'); await lab.until(page, i => currentUser && currentUser.uid === i && worksheetsLoaded, b.uid, 20000); await lab.openWs(page, hers); lab.ok('the next pupil sees none of it', await page.evaluate(() => annotations.length) === 0);
  await page.click('#signOutBtn'); await lab.until(page, () => !currentUser); await page.evaluate(u => { window.__qaUser = u; }, { sub: a.sub, uid: a.uid, email: a.email, name: a.name }); await page.click('#signInBtn2'); await lab.until(page, i => currentUser && currentUser.uid === i && worksheetsLoaded, a.uid, 20000); await lab.openWs(page, id); lab.ok('and it is back for the first', await until(lab, async () => (await ids(lab, id)).length === 1)); noErrors(lab, page);
}
export async function signingInOnADeadLine(lab) {
  const a = await lab.student({ name: 'Caius Tan' }); await lab.worksheet(a, { name: 'Apple', body: KEYED, pageCount: 1 }); const page = await lab.page({ user: a, signIn: false }); const n = await line(page); n.set('dead'); await page.click('#signInBtn2'); for (const s of [6, 12, 14]) { await lab.wait(s * 1000); await lab.shot(page, 'signin-dead-' + s); lab.note(await busy(page), (await lab.text(page, '#wsList') || '').slice(0, 120)); }
  n.set('ok'); lab.ok('the shelf comes when the line does', await lab.until(page, () => /Apple/.test(document.getElementById('wsList').innerText), null, 30000)); noErrors(lab, page);
}
/* One iPad's clock is right; the teacher's laptop is five minutes fast. */
export async function theTeachersClockIsFast(lab) {
  await lab.teacher(); const kid = await lab.student({ name: 'Caius Tan' }), id = await lab.worksheet(kid, { name: 'Beads paper', body: KEYED, pageCount: 1 }), p = await lab.page({ user: kid }), t = await lab.page({ user: lab.TEACHER, size: 'laptop', init: `(() => { const off = 3e5, R = Date; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } window.Date = D; })()` });
  await lab.openWs(p, id); await p.click('#consultBtn'); await p.locator('#consultPanel button', { hasText: 'Ask for help' }).first().click(); lab.ok('the teacher sees Join', await t.locator('.consultAlert button', { hasText: 'Join' }).first().waitFor({ timeout: 15000 }).then(() => true, () => false)); await t.click('#consultsBtn, button:has-text("Consults")').catch(() => {}); await lab.wait(1500); await lab.shot(t, 'teacher-fast-clock'); noErrors(lab, p); noErrors(lab, t);
}
/* Storage that only knows the names v1.107 used. */
export async function storageThatRefusesTheNewNames(lab) {
  const rules = c => fetch('http://' + process.env.FIREBASE_STORAGE_EMULATOR_HOST + '/internal/setRules', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'storage.rules', content: c }] } }) }).then(r => r.status);
  const open = "rules_version = '2';\nservice firebase.storage { match /b/{b}/o { match /{p=**} { allow read, write: if true; } } }"; lab.note('rules', await rules("rules_version = '2';\nservice firebase.storage { match /b/{b}/o { match /{p=**} { allow read: if true; } match /tutor-worksheets/{f} { allow write: if f.matches('[A-Za-z0-9_-]+[.](pdf|body[.]json)') || f.matches('.*cover.*'); } match /tutor-mistakes/{p=**} { allow write: if true; } } }"));
  try { const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), a = await lab.page({ user: kid }), b = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(a, id); await lab.openWs(b, id);
    await a.evaluate(() => { annotations.push({ id: 'photo', page: 1, type: 'image', x: 50, y: 400, w: 200, h: 100, src: 'data:image/png;base64,' + 'A'.repeat(650000) }); setDirty(true); }); lab.ok('a heavy page is saved under the old name', await saved(lab, a, 25000), await label(a)); lab.note('path', (await lab.saved(id)).bodyPath);
    for (let i = 0; i < 4; i++) { await draw(i % 2 ? a : b, 'x' + i, 100 + i * 50); lab.ok('stroke ' + i + ' says saved', await saved(lab, i % 2 ? a : b, 25000)); } const have = await ids(lab, id); lab.ok('both devices’ ink is there', ['photo', 'x0', 'x1', 'x2', 'x3'].every(x => have.includes(x)), have);
    await Promise.all([draw(a, 'both-a', 400), draw(b, 'both-b', 450)]); await Promise.all([a.click('#saveBtn'), b.click('#saveBtn')]); await saved(lab, a, 25000); await saved(lab, b, 25000); await lab.wait(1500); const last = await ids(lab, id); lab.ok('and when both save at once', ['both-a', 'both-b'].every(x => last.includes(x)), last); noErrors(lab, a); noErrors(lab, b);
  } finally { await rules(open); }
}
storageThatRefusesTheNewNames.limit = 160000;
