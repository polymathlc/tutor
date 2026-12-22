import * as H from '../help.mjs';
export async function pinSignIn(lab) {
  const p = await H.classPass(lab); const page = await lab.page({ size: 'phone' }); await lab.until(page, () => document.querySelector('.opPin')); H.dialogs(page);
  await page.click('.opPin'); await page.keyboard.type('12ab3'); lab.note('typed 12ab3 →', await page.inputValue('.opPin')); await page.keyboard.type('4');
  await page.keyboard.press('Enter'); await lab.wait(120); await lab.shot(page, 'pin-checking'); lab.ok('wrong PIN is refused in words', await lab.until(page, () => /not right/.test(document.querySelector('.opStatus')?.textContent || '')), await lab.text(page, '.opStatus')); await lab.wait(500); await lab.shot(page, 'pin-wrong');
  lab.note('focus after a wrong PIN', await page.evaluate(() => document.activeElement.className || document.activeElement.tagName), 'box', await page.inputValue('.opPin'));
  lab.ok('nobody is signed in after a wrong PIN', await page.evaluate(() => !currentUser && !auth.currentUser));
  await page.fill('.opPin', ''); await H.typePin(page, p.pin); await page.click('.opGo', { timeout: 400 }).catch(() => {});
  lab.ok('the right PIN signs the child in', await H.isIn(lab, page, p.uid)); await lab.wait(900); await lab.shot(page, 'pin-in'); lab.note(await lab.text(page, '#whoAmI'), 'server calls', p.log);
  lab.ok('no first questions', !(await page.evaluate(() => document.getElementById('onboardModal').classList.contains('open'))));
  await page.reload(); lab.ok('still signed in after a reload', await H.isIn(lab, page, p.uid));
  await H.outBtn(page); lab.ok('signs out', await H.isOut(lab, page)); lab.ok('the PIN box is empty for the next child', (await page.inputValue('.opPin')) === '', await page.inputValue('.opPin')); lab.ok('no stale message', !(await lab.text(page, '.opStatus')), await lab.text(page, '.opStatus')); await lab.shot(page, 'pin-out-again');
  const accounts = (await lab.auth.listUsers()).users.map(u => u.uid + ' ' + u.providerData.length); lab.ok('no throwaway accounts left', accounts.filter(a => !/office-/.test(a)).length === 0, accounts);
  H.end(lab, page);
}
// The class link opened on a device where somebody is already signed in with Google. office-pass.js and CLAUDE.md: "a Google account already signed in is asked first".
export async function passLinkAsksFirst(lab) {
  const p = await H.classPass(lab), kid = await lab.student({ name: 'Caius Tan' });
  for (const answer of [false, true]) {
    const page = await lab.page({ user: kid, size: 'ipad' }); H.dialogs(page, answer);
    await page.goto(lab.site + '/index.html?pass=' + p.code); await lab.wait(5000);
    const st = await page.evaluate(() => ({ uid: currentUser && currentUser.uid, auth: auth.currentUser && auth.currentUser.uid, url: location.search }));
    lab.note('answer ' + answer, st, 'dialogs', page.dialogs);
    lab.ok('answer ' + (answer ? 'yes' : 'no') + ': asked before signing the first student out', page.dialogs.length === 1, page.dialogs);
    lab.ok('answer ' + (answer ? 'yes' : 'no') + ': ends with the right student', st.uid === (answer ? p.uid : kid.uid), st); lab.ok('the code is off the address bar', !/pass/.test(st.url)); await lab.shot(page, 'pass-link-' + answer); H.end(lab, page);
  }
}
export async function passLinkOldOne(lab) {
  await H.classPass(lab); const kid = await lab.student({ name: 'Caius Tan' });
  const page = await lab.page({ user: kid, size: 'ipad' }); H.dialogs(page, true);
  await page.goto(lab.site + '/index.html?pass=fam9_kid9.1.zzzzzzzzzz'); await lab.wait(5000);
  const st = await page.evaluate(() => ({ uid: currentUser && currentUser.uid, status: document.querySelector('.opStatus')?.textContent })); lab.note(st, page.dialogs);
  lab.ok('a link that no longer works does not sign out the student who was signed in', st.uid === kid.uid, st); await lab.shot(page, 'old-link');
  // the teacher trying a pupil's link on their own computer
  await lab.teacher(); const t = await lab.page({ user: lab.TEACHER, size: 'laptop' }); H.dialogs(t, false); await t.goto(lab.site + '/index.html?pass=fam1_kid1.1.abcdefghij'); await lab.wait(5000);
  const ts = await t.evaluate(() => currentUser && currentUser.email); lab.ok('the teacher opening a pupil’s class link is asked, and stays signed in on "Cancel"', ts === lab.TEACHER.email, { ts, dialogs: t.dialogs }); H.end(lab, page);
}
export async function passFresh(lab) {
  const p = await H.classPass(lab), p2 = await H.classPass(lab, { fam: 'fam2', kid: 'kid2', name: '林小明', level: 'P3', subject: 'science', pin: '7777', code: 'fam2_kid2.1.abcdefghij' });
  const a = await lab.page({ path: '/index.html?pass=' + p.code + '&ws=nothere', size: 'ipad' }); lab.ok('the link signs in a fresh device', await H.isIn(lab, a, p.uid)); await lab.wait(1000); lab.note('address', a.url(), 'toast', await H.toastNow(a)); await lab.shot(a, 'pass-fresh');
  // double press on Go, then a second child with the next PIN
  await H.outBtn(a); await H.isOut(lab, a); await a.click('.opPin'); await a.keyboard.type(p2.pin); await a.dblclick('.opGo'); lab.ok('the next child gets in by PIN', await H.isIn(lab, a, p2.uid)); await lab.wait(800); lab.ok('and is named', /林小明/.test(await lab.text(a, '#whoAmI')), await lab.text(a, '#whoAmI')); H.end(lab, a);
  const b = await lab.page({ path: '/index.html?pass=garbage', size: 'phone' }); await lab.wait(1500); lab.note('garbage link →', await lab.text(b, '.opStatus'), b.url()); await lab.shot(b, 'pass-garbage');
  // the service cannot be reached; the service is slow; App Check fails
  const c = await lab.page({ size: 'phone' }); await lab.until(c, () => document.querySelector('.opPin')); lab.offlineFns.add('ansKeyLiveClass'); await H.typePin(c, p.pin); await lab.until(c, () => /\bbad\b/.test(document.querySelector('.opStatus')?.className || '')); const w1 = await lab.text(c, '.opStatus'); lab.ok('no connection: plain words', w1 && !/Failed to fetch|Load failed|NetworkError|abort/i.test(w1), w1); lab.offlineFns.clear();
  lab.appCheck = false; const d = await lab.page({ size: 'phone' }); await lab.until(d, () => document.querySelector('.opPin')); await H.typePin(d, p.pin); await lab.until(d, () => /\bbad\b/.test(document.querySelector('.opStatus')?.className || '')); const w2 = await lab.text(d, '.opStatus'); lab.ok('App Check refused: plain words', w2 && !/AppCheck|recaptcha|appCheck\//i.test(w2), w2); await lab.shot(d, 'pin-appcheck'); lab.appCheck = true;
  H.end(lab, b);
}
// Two children, one PIN box: the first gives up waiting and somebody signs in with Google while the PIN is still being checked.
export async function pinThenGoogle(lab) {
  const p = await H.classPass(lab, { delay: 4000 }), kid = await lab.student({ name: 'Caius Tan' });
  const page = await lab.page({ size: 'ipad' }); await lab.until(page, () => document.querySelector('.opPin')); await H.typePin(page, p.pin); await lab.wait(800);
  await H.pick(page, kid); await page.click('#signInBtn2'); await lab.wait(1500); const mid = await page.evaluate(() => currentUser && currentUser.uid); await lab.wait(6000);
  const fin = await page.evaluate(() => ({ app: currentUser && currentUser.uid, auth: auth.currentUser && auth.currentUser.uid, who: document.getElementById('whoAmI').textContent })); lab.note('Google account', kid.uid, 'pass', p.uid, 'mid', mid, 'final', fin);
  lab.ok('a pupil who signed in with Google meanwhile is not thrown out by the PIN', fin.app === kid.uid, fin); lab.ok('the page and the sign-in agree about who it is', fin.app === fin.auth, fin); lab.ok('the Google account is not deleted by the PIN check', (await lab.auth.listUsers()).users.some(u => u.uid === kid.uid)); await lab.shot(page, 'pin-then-google'); H.end(lab, page);
}
