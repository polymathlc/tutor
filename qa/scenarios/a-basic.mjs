import * as H from '../help.mjs';
// What a visitor sees before signing in, on each size, and the first paint for somebody already signed in.
export async function signedOutScreens(lab) {
  await Promise.all(['phone', 'smallPhone', 'ipad', 'laptop'].map(async size => {
    const page = await lab.page({ size }); await lab.until(page, () => document.getElementById('signedOutCard').checkVisibility()); await lab.wait(700);
    await lab.shot(page, 'out-' + size, { full: false });
    const bad = await lab.sideways(page); lab.ok(size + ': nothing runs off the side', !bad.length, bad);
    lab.note(size, await page.evaluate(() => { const r = s => { const n = document.querySelector(s); if (!n || !n.checkVisibility()) return s + ' hidden'; const b = n.getBoundingClientRect(); return s + ' ' + [b.left, b.top, b.width, b.height].map(Math.round).join(','); }; return ['header', '#signInBtn', '#signInBtn2', '.opPin', '.opGo', '#installAppBtn', '#appsBtn'].map(r); }));
    H.end(lab, page);
  }));
}
export async function firstPaintSignedIn(lab) {
  const kid = await lab.student({}); await lab.worksheet(kid, { name: 'Fractions one' });
  const page = await lab.page({ user: kid, size: 'ipad', init: `window.__seen=[];(function f(){const o=document.getElementById('signedOutCard'),h=document.getElementById('homeSignedIn');if(o&&h){const s=(o.checkVisibility()?'OUT ':'')+(h.checkVisibility()?'IN ':'')+(document.getElementById('signInBtn').checkVisibility()?'signInBtn':'');if(!window.__seen.length||window.__seen.at(-1)[1]!==s)window.__seen.push([Math.round(performance.now()),s]);}requestAnimationFrame(f);})();` });
  await page.reload({ waitUntil: 'load' }); await lab.until(page, () => currentUser); await lab.wait(1500);
  const s = await page.evaluate(() => window.__seen); lab.note('first paint', s);
  lab.ok('a signed-in student is never shown the sign-in card on reload', !s.some(x => /OUT/.test(x[1])), s);
  lab.ok('still signed in after the reload', await page.evaluate(() => currentUser.uid) === kid.uid);
  lab.ok('the worksheet is on the shelf after the reload', /Fractions one/.test(await H.seen(page)));
  H.end(lab, page);
}
export async function firstQuestions(lab) {
  const u = await lab.student({ onboarded: false, name: 'New' });
  const page = await lab.page({ user: u, size: 'phone' });
  lab.ok('the questions are asked', await page.evaluate(() => document.getElementById('onboardModal').classList.contains('open')));
  await lab.shot(page, 'ob-1');
  await page.fill('#obParent', 'Parent <b>Tan</b>'); await page.fill('#obStu0', '陈伟 Alexandria Bartholomew Montgomery-Fitzgerald the Third of Bukit Timah');
  await page.click('text=+ Add another student'); await page.fill('#obStu1', 'Ben');
  await page.keyboard.press('Escape'); lab.ok('Esc does not close it', await page.evaluate(() => document.getElementById('onboardModal').classList.contains('open')));
  await lab.shot(page, 'ob-1b'); await page.click('#obNext'); await lab.wait(200); await lab.shot(page, 'ob-2');
  const blocks = page.locator('.obLevelBlock');
  await blocks.nth(0).locator('.pickChip', { hasText: 'P5' }).click(); await page.locator('.obLevelBlock').nth(0).locator('.pickChip', { hasText: 'Math' }).first().click();
  await page.locator('.obLevelBlock').nth(1).locator('.pickChip', { hasText: 'P3' }).click(); await lab.wait(150); await lab.shot(page, 'ob-2b');
  await page.click('#obNextLevels'); await lab.wait(200); await lab.shot(page, 'ob-3');
  await page.click('.obChoice >> nth=0'); await lab.shot(page, 'ob-3b');
  await page.locator('#onboardFoot .btnPrimary').dblclick(); 
  lab.ok('the questions close', await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open')));
  await lab.wait(1200); await lab.shot(page, 'ob-done');
  const d = (await lab.db.collection('studentProfiles').doc(u.uid).get()).data(); lab.note('stored', d);
  lab.ok('both students stored', d.tutorOnboard.students.length === 2 && d.tutorOnboard.students[1].subject === 'science', d.tutorOnboard);
  await page.reload(); await lab.until(page, () => currentUser); await lab.wait(1500);
  lab.ok('not asked again after a reload', !(await page.evaluate(() => document.getElementById('onboardModal').classList.contains('open'))));
  const bad = await lab.sideways(page); lab.ok('long name fits the phone header', !bad.length, bad); await lab.shot(page, 'long-name-header');
  await page.click('#whoAmI'); await lab.wait(700); lab.note(await lab.text(page, '#whoAmI')); lab.ok('switches to the second student', /Ben/.test(await lab.text(page, '#whoAmI')));
  H.end(lab, page);
}
// The network goes as Start is pressed. CLAUDE.md: "a failed WRITE lets them through and asks again next time".
export async function firstQuestionsOffline(lab) {
  const u = await lab.student({ onboarded: false, name: 'New' });
  const page = await lab.page({ user: u, size: 'ipad' }); await H.spyToasts(page);
  await page.fill('#obParent', 'Parent Lim'); await page.fill('#obStu0', 'Ben Lim'); await page.click('#obNext');
  await page.locator('.pickChip', { hasText: 'P5' }).click(); await page.locator('.pickChip', { hasText: 'Math' }).first().click(); await page.click('#obNextLevels'); await page.click('.obChoice >> nth=0');
  await page.context().setOffline(true); await lab.wait(300);
  await page.locator('#onboardFoot .btnPrimary').click();
  const through = await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open'), null, 40000);
  lab.ok('offline: Start lets the student in (40 s given)', through, { button: await page.evaluate(() => document.getElementById('onboardFoot').innerText), toasts: await H.toasts(page) });
  await lab.shot(page, 'ob-offline');
  await page.context().setOffline(false);
  lab.ok('once back online it closes', await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open'), null, 40000));
  H.end(lab, page);
}
export async function twoChildrenOneAccount(lab) {
  const fam = await lab.student({ students: H.TWO, name: 'Mei Ling Goh', level: 'P5' });
  const fam2 = await lab.student({ students: [{ name: 'Older Lee', level: 'P6', subject: 'math' }, { name: 'Younger Lee', level: 'P4', subject: 'math' }], name: 'Older Lee', level: 'P6', subject: 'math' });
  await lab.worksheet(fam, { name: 'P5 beads', level: 'P5' }); await lab.worksheet(fam, { name: 'P3 plants', level: 'P3', subject: 'science' });
  const page = await lab.page({ user: fam, size: 'ipad' });
  let t = await H.seen(page); lab.ok('first child sees their own paper only', /P5 beads/.test(t) && !/P3 plants/.test(t));
  await page.click('#whoAmI'); await lab.wait(900); t = await H.seen(page); lab.ok('second child sees theirs only', !/P5 beads/.test(t) && /P3 plants/.test(t), t.slice(0, 600)); await lab.shot(page, 'second-child');
  for (let i = 0; i < 5; i++) await page.click('#whoAmI', { delay: 5 }); await lab.wait(1500);
  t = await H.seen(page); const who = await lab.text(page, '#whoAmI'); lab.ok('after quick taps the name and the list agree', /Mei/.test(who) ? /P5 beads/.test(t) && !/P3 plants/.test(t) : /P3 plants/.test(t) && !/P5 beads/.test(t), who);
  if (/Mei/.test(await lab.text(page, '#whoAmI'))) await page.click('#whoAmI'); await lab.wait(500);
  await page.reload(); await lab.until(page, () => activeStudent()); await lab.wait(1200); lab.ok('the chosen child is kept across a reload', /Jun Wei/.test(await lab.text(page, '#whoAmI')), await lab.text(page, '#whoAmI'));
  await H.outBtn(page); await H.isOut(lab, page); await H.inAs(lab, page, fam2); await lab.wait(800);
  lab.ok('another family signing in starts on their first child, not on the last family’s choice', /Older/.test(await lab.text(page, '#whoAmI')), await lab.text(page, '#whoAmI'));
  H.end(lab, page);
}
// Two presses on Sign in; a blocked pop-up; a refused one; no network. The stand-ins answer exactly as firebase-auth does.
export async function signInTrouble(lab) {
  const kid = await lab.student({}); const page = await lab.page({ size: 'ipad' }); await lab.until(page, () => document.getElementById('signInBtn2').checkVisibility()); await H.spyToasts(page); await H.pick(page, kid);
  await page.evaluate(() => { const go = auth.signInWithPopup; let open = null; window.__go = go; window.__calls = 0;
    // PopupOperation: a second call cancels the first with auth/cancelled-popup-request
    auth.signInWithPopup = () => { window.__calls++; if (open) open(Object.assign(new Error('Firebase: This operation has been cancelled due to another conflicting popup being opened. (auth/cancelled-popup-request).'), { code: 'auth/cancelled-popup-request' })); return new Promise((res, rej) => { open = rej; setTimeout(() => go().then(res, rej), 1500); }); }; });
  await page.dblclick('#signInBtn2'); await lab.wait(600); const calls = await page.evaluate(() => window.__calls), t1 = await H.toasts(page);
  lab.ok('a double press opens one pop-up and shows no error', calls === 1 && !t1.some(x => /Could not/.test(x)), { calls, t1 }); await lab.shot(page, 'double-press');
  lab.ok('and it still signs in', await H.isIn(lab, page, kid.uid)); await H.outBtn(page); await H.isOut(lab, page);
  for (const [code, message] of [['auth/network-request-failed', 'Firebase: A network AuthError (such as timeout, interrupted connection or unreachable host) has occurred. (auth/network-request-failed).'], ['auth/user-disabled', 'Firebase: The user account has been disabled by an administrator. (auth/user-disabled).'], ['auth/internal-error', 'Firebase: An internal AuthError has occurred. (auth/internal-error).'], ['auth/user-cancelled', 'Firebase: The user did not grant your application the permissions it requested. (auth/user-cancelled).']]) {
    await page.evaluate(([c, m]) => { auth.signInWithPopup = () => Promise.reject(Object.assign(new Error(m), { code: c })); }, [code, message]); await page.click('#signInBtn2'); await lab.wait(300); const t = await H.toastNow(page); lab.note(code + ' → ' + t);
    lab.ok(code + ': said in plain words', t && !/Firebase|AuthError|auth\//.test(t), t); if (/network/.test(code)) await lab.shot(page, 'net-fail');
  }
  await page.evaluate(() => { window.__toasts.length = 0; window.__redirects = 0; auth.signInWithPopup = () => Promise.reject(Object.assign(new Error('blocked'), { code: 'auth/popup-blocked' })); auth.signInWithRedirect = () => { window.__redirects++; return Promise.reject(Object.assign(new Error('Firebase: Error (auth/web-storage-unsupported).'), { code: 'auth/web-storage-unsupported' })); }; });
  await page.click('#signInBtn2'); await lab.wait(800); lab.ok('blocked pop-up: the redirect is tried', await page.evaluate(() => window.__redirects) === 1); lab.ok('blocked pop-up and refused redirect: the student is told something', (await H.toasts(page)).length > 0, await H.toasts(page));
  lab.ok('no script errors', !page.errors.length, page.errors);
}
