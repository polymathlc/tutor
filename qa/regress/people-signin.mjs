/* Who is using this: the roster read, the first questions, the class link and PIN, the teacher's practice. Made-up people only. */
const TWO = [{ name: 'Mei Ling Goh', level: 'P5', subject: 'both' }, { name: 'Jun Wei Goh', level: 'P3', subject: 'science' }];
const pick = (page, u) => page.evaluate(x => { window.__qaUser = x; }, { sub: u.sub, uid: u.uid, email: u.email, name: u.name });
const isIn = (lab, page, uid, t = 15000) => lab.until(page, u => typeof currentUser !== 'undefined' && currentUser && currentUser.uid === u && document.getElementById('homeSignedIn').checkVisibility(), uid, t);
const isOut = (lab, page, t = 12000) => lab.until(page, () => typeof currentUser !== 'undefined' && !currentUser && document.getElementById('signedOutCard').checkVisibility(), null, t);
const asked = page => page.evaluate(() => document.getElementById('onboardModal').classList.contains('open'));
const row = async (lab, uid) => (await lab.db.collection('studentProfiles').doc(uid).get()).data() || {};
const spy = page => page.evaluate(() => { window.__said = []; const t0 = toast; window.toast = toast = (m, n) => { window.__said.push(String(m)); return t0(m, n); }; });
const said = page => page.evaluate(() => window.__said.join(' | '));
const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
// Answers the first questions as they stand, for one more child or as they are.
async function answer(page, { parent = 'Parent Goh', level = 'P5' } = {}) {
  await page.fill('#obParent', parent); await page.click('#obNext');
  for (const b of await page.locator('#onboardBody .obLevelBlock').all()) { if (!(await b.locator('.pickChip.on').count())) { await b.locator('.pickChip', { hasText: level }).first().click(); } }
  for (let i = 0; i < await page.locator('#onboardBody .obLevelBlock').count(); i++) { const b = page.locator('#onboardBody .obLevelBlock').nth(i); if (await b.locator('.pickChip.on').count() < 2) await b.locator('.chipRow').nth(1).locator('.pickChip').first().click(); }
  await page.click('#obNextLevels'); await page.click('#onboardModal .obChoice >> nth=0');
}
// The other repository's half of the class link: polymathlc/anskey, action `study`.
function classPass(lab, { delay = 100 } = {}) {
  const p = { uid: 'office-fam1-kid1', pin: '4821', code: 'fam1_kid1.1.abcdefghij', calls: 0 };
  lab.fn.ansKeyLiveClass = async (body, req) => {
    p.calls++; await lab.wait(delay); const no = (code, message) => ({ status: 403, json: { error: { code, message } } });
    try { await lab.auth.verifyIdToken(String(req.headers.authorization || '').replace('Bearer ', '')); } catch { return no('sign_in_required', 'Sign in first.'); }
    if (body.pin ? body.pin !== p.pin : body.code !== p.code) return body.pin ? no('pin_unknown', 'That PIN is not right.') : no('pass_unknown', 'That link is not working any more. Ask your teacher for a new one.');
    await lab.db.collection('studentProfiles').doc(p.uid).set({ name: 'Aisha Rahman', level: 'P5', subject: 'math', tutorOnboard: { v: 2, parent: 'Class list', enrolled: true, students: [{ name: 'Aisha Rahman', level: 'P5', subject: 'math' }] } }, { merge: true });
    return { json: { token: await lab.auth.createCustomToken(p.uid, { officePass: true, officeId: 'fam1_kid1' }), me: { name: 'Aisha Rahman' } } };
  };
  return p;
}
const typePin = async (page, pin) => { await page.fill('.opPin', pin); await page.click('.opGo'); };

// ---- 1. a slow line never asks a returning family again, and never drops a child
export async function aReturningFamilyIsNotAskedOnASlowLine(lab) {
  const fam = await lab.student({ students: TWO, name: 'Mei Ling Goh' }), page = await lab.page({ user: fam, size: 'ipad', signIn: false }); await spy(page); let down = true, cut = 0;
  await page.route(/127\.0\.0\.1:8080\//, r => { if (down) { cut++; return r.abort(); } return r.continue(); });
  await page.click('#signInBtn2'); await lab.until(page, () => !!currentUser);
  await lab.until(page, () => /connection is slow/.test(window.__said.join()), null, 14000);
  lab.ok('they are let in, not asked', cut > 0 && !await asked(page), cut); lab.ok('and told why their class papers are not there', /connection is slow/.test(await said(page)), await said(page));
  down = false; lab.ok('the children arrive by themselves', await lab.until(page, () => myStudents.length === 2, null, 25000)); lab.ok('still not asked', !await asked(page));
  await lab.wait(3200); const s = (await row(lab, fam.uid)).tutorOnboard.students; lab.ok('both children are still on the account', s.length === 2 && s[1].name === 'Jun Wei Goh', s); quiet(lab, page);
}
aReturningFamilyIsNotAskedOnASlowLine.limit = 90000;
export async function aReloadOnADeadLineKnowsTheChildren(lab) {
  const fam = await lab.student({ students: TWO }), page = await lab.page({ user: fam, size: 'ipad' }); lab.ok('signed in', await lab.until(page, () => myStudents.length === 2));
  await page.route(/127\.0\.0\.1:8080\//, r => r.abort()); await page.reload();
  lab.ok('the children this device knows are used while the line is down', await lab.until(page, () => currentUser && myStudents.length === 2 && activeStudent().name === 'Mei Ling Goh', null, 12000)); lab.ok('not asked again', !await asked(page));
  await page.unroute(/127\.0\.0\.1:8080\//); await page.click('#signOutBtn'); await isOut(lab, page);
  lab.ok('their names do not stay on the device after signing out', !await page.evaluate(() => Object.entries(localStorage).some(([k, v]) => /tutorStudents/.test(k) || /Jun Wei/.test(v))));
}
export async function newAccountsAreStillAsked(lab) {
  const u = await lab.student({ onboarded: false, name: 'New' }), page = await lab.page({ user: u, size: 'phone' }); lab.ok('a new account is asked', await asked(page));
  await page.keyboard.press('Escape'); lab.ok('and Escape does not get past it', await asked(page));
  await page.fill('#obStu0', 'Ben Lim'); await answer(page); await page.click('#onboardFoot .btnPrimary');
  lab.ok('Start lets them in', await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open')));
  const r = await row(lab, u.uid); lab.ok('the answers are on the roster', r.tutorOnboard.students[0].name === 'Ben Lim' && r.tutorOnboard.enrolled === true && r.level === 'P5', r);
  await page.reload(); await isIn(lab, page, u.uid); await lab.until(page, () => myStudents.length === 1); lab.ok('not asked twice', !await asked(page)); quiet(lab, page);
}
// The questions changed (or an old row): what is answered is ADDED to the children who are there.
export async function answeringNeverDropsAChild(lab) {
  const fam = await lab.student({ students: TWO }), ref = lab.db.collection('studentProfiles').doc(fam.uid); await ref.update({ 'tutorOnboard.v': 1 });
  const page = await lab.page({ user: fam, size: 'ipad' }); lab.ok('an older answer is asked again', await asked(page)); lab.ok('a child on the account cannot be taken off here', await page.locator('.obDrop').count() === 0);
  await ref.update({ 'tutorOnboard.students': [...TWO, { name: 'Baby Goh', level: 'P4', subject: 'math' }] });   // added from another device meanwhile
  await page.click('text=+ Add another student'); await page.fill('#obStu2', 'Cousin Goh'); await page.fill('#obStu0', 'Mei Ling Goh Hui En'); await answer(page); await page.click('#onboardFoot .btnPrimary'); await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open'));
  const s = (await row(lab, fam.uid)).tutorOnboard.students.map(x => x.name); lab.ok('everybody is on the account, in their places', s.join() === 'Mei Ling Goh Hui En,Jun Wei Goh,Baby Goh,Cousin Goh', s); quiet(lab, page);
}
export async function startWithTheConnectionGone(lab) {
  const u = await lab.student({ onboarded: false, name: 'New' }), page = await lab.page({ user: u, size: 'ipad' }); await page.fill('#obStu0', 'Ben Lim'); await answer(page);
  await page.context().setOffline(true); await page.click('#onboardFoot .btnPrimary');
  lab.ok('they are let in within seconds', await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open'), null, 9000)); lab.ok('as the child they named', await page.evaluate(() => activeStudent().name) === 'Ben Lim');
  await page.context().setOffline(false); let r; for (let i = 0; i < 80; i++) { r = await row(lab, u.uid); if (r.tutorOnboard) break; await lab.wait(500); }
  lab.ok('the answers are saved when the connection is back', r.tutorOnboard?.students?.[0].name === 'Ben Lim', r); quiet(lab, page);
}
startWithTheConnectionGone.limit = 80000;
export async function theWrongGoogleAccount(lab) {
  const wrong = await lab.student({ onboarded: false, name: 'Work', email: 'work@example.com' }), right = await lab.student({ name: 'Caius Tan' }), page = await lab.page({ user: wrong, size: 'phone' });
  lab.ok('the questions say whose account this is', /work@example\.com/.test(await lab.text(page, '#onboardModal'))); await page.click('#onboardOther');
  lab.ok('and there is a way out', await isOut(lab, page) && !await asked(page)); await pick(page, right); await page.click('#signInBtn2'); lab.ok('the right account signs in', await isIn(lab, page, right.uid)); lab.ok('nothing was written for the wrong one', !(await row(lab, wrong.uid)).tutorOnboard); quiet(lab, page);
}

// ---- 3. the class link and the PIN
export async function aClassLinkAsksWhoeverIsSignedIn(lab) {
  const p = classPass(lab), kid = await lab.student({ name: 'Caius Tan' }), page = await lab.page({ user: kid, size: 'ipad' }); let yes = false; const asks = []; page.on('dialog', d => { asks.push(d.message()); (yes ? d.accept() : d.dismiss()).catch(() => {}); });
  const go = async code => { asks.length = 0; await page.goto(lab.site + '/index.html?pass=' + code); for (let i = 0; i < 60 && !asks.length; i++) await lab.wait(100); };
  await go(p.code); lab.ok('asked first', asks.length === 1, asks); lab.ok('No keeps them', await isIn(lab, page, kid.uid) && await page.evaluate(() => auth.currentUser.uid) === kid.uid); lab.ok('the code is off the address bar', !/pass/.test(page.url()));
  yes = true; await go('fam9_kid9.1.zzzzzzzzzz'); await lab.until(page, () => /not working any more/.test(document.getElementById('toast').textContent)); lab.ok('a dead link signs nobody out, and says so', await isIn(lab, page, kid.uid) && /not working any more/.test(await page.evaluate(() => document.getElementById('toast').textContent)));
  await go(p.code); lab.ok('Yes changes over to the link’s child', await isIn(lab, page, p.uid)); await lab.until(page, () => myStudents.length); lab.ok('with their own name up', /Aisha/.test(await lab.text(page, '#whoAmI')));
  const n = p.calls; asks.length = 0; await page.goto(lab.site + '/index.html?pass=' + p.code); await isIn(lab, page, p.uid); await lab.until(page, () => !OfficePass.busy()); lab.ok('their own link again: no question, no new sign-in', !asks.length && p.calls === n && await isIn(lab, page, p.uid), { asks, calls: p.calls - n }); quiet(lab, page);
}
export async function thePinSpeaksPlainly(lab) {
  const p = classPass(lab), page = await lab.page({ size: 'phone' }); await page.waitForSelector('.opPin'); const words = () => lab.until(page, () => document.querySelector('.opStatus.bad'), null, 8000).then(() => lab.text(page, '.opStatus'));
  const raw = /fetch|Load failed|NetworkError|abort|AppCheck|recaptcha|auth\/|Firebase/i; lab.offlineFns.add('ansKeyLiveClass'); await typePin(page, p.pin); let w = await words(); lab.ok('no connection', w && /connection/i.test(w) && !raw.test(w), w); lab.offlineFns.clear();
  await page.evaluate(() => { window.__t0 = liveAppCheckToken; liveAppCheckToken = async () => { throw new Error('AppCheck: ReCAPTCHA error. (appCheck/recaptcha-error).'); }; }); await typePin(page, p.pin); await lab.until(page, () => /Refresh/.test(document.querySelector('.opStatus')?.textContent || '')); w = await lab.text(page, '.opStatus'); lab.ok('device check refused', w && !raw.test(w), w); await page.evaluate(() => { liveAppCheckToken = window.__t0; });
  await typePin(page, '1111'); await lab.until(page, () => /not right/.test(document.querySelector('.opStatus')?.textContent || '')); lab.ok('a wrong PIN', /not right/.test(await lab.text(page, '.opStatus')));
  await typePin(page, p.pin); lab.ok('the right one', await isIn(lab, page, p.uid)); lab.ok('no throwaway account is left', (await lab.auth.listUsers()).users.every(u => /^office-/.test(u.uid))); quiet(lab, page);
}
export async function aSlowPinNeverReplacesAGoogleSignIn(lab) {
  const p = classPass(lab, { delay: 2500 }), kid = await lab.student({ name: 'Caius Tan' }), page = await lab.page({ size: 'ipad' }); await page.waitForSelector('.opPin'); await typePin(page, p.pin); await lab.until(page, () => auth.currentUser?.isAnonymous);
  await pick(page, kid); await page.click('#signInBtn2'); await isIn(lab, page, kid.uid); await lab.until(page, () => !OfficePass.busy()); await lab.wait(700);
  lab.ok('the pupil who signed in is still there', await page.evaluate(() => [currentUser?.uid, auth.currentUser?.uid]).then(x => x[0] === kid.uid && x[1] === kid.uid)); quiet(lab, page);
}

// ---- 6/7. the Google button, the blocked file, the flash of the sign-in page
export async function theGoogleButtonSpeaksPlainly(lab) {
  const kid = await lab.student({}), page = await lab.page({ size: 'ipad' }); await page.waitForSelector('#signInBtn2:visible'); await spy(page); await pick(page, kid);
  await page.evaluate(() => { const go = auth.signInWithPopup; let open = null; window.__calls = 0; auth.signInWithPopup = () => { window.__calls++; if (open) open(Object.assign(new Error('Firebase: (auth/cancelled-popup-request).'), { code: 'auth/cancelled-popup-request' })); return new Promise((res, rej) => { open = rej; setTimeout(() => go().then(res, rej), 600); }); }; });
  await page.dblclick('#signInBtn2'); lab.ok('a double press signs in', await isIn(lab, page, kid.uid)); lab.ok('through one window, with no error', await page.evaluate(() => window.__calls) === 1 && !/could not/i.test(await said(page)), await said(page)); await page.click('#signOutBtn'); await isOut(lab, page);
  for (const code of ['auth/network-request-failed', 'auth/user-disabled', 'auth/internal-error']) { await page.evaluate(c => { window.__said = []; auth.signInWithPopup = () => Promise.reject(Object.assign(new Error('Firebase: A network AuthError has occurred. (' + c + ').'), { code: c })); }, code); await page.click('#signInBtn2'); await lab.until(page, () => window.__said.length); const t = await said(page); lab.ok(code + ' in plain words', t && !/Firebase|AuthError|auth\//.test(t), t); }
  await page.evaluate(() => { window.__said = []; window.__left = 0; auth.signInWithPopup = () => Promise.reject(Object.assign(new Error('x'), { code: 'auth/popup-blocked' })); auth.signInWithRedirect = () => { window.__left++; return new Promise(() => {}); }; });
  await page.click('#signInBtn2'); lab.ok('window blocked: something is said', await lab.until(page, () => /pop-ups/.test(window.__said.join())));
  lab.ok('and it stays on the card', /pop-ups/.test(await lab.text(page, '#signInSays') || ''), await lab.text(page, '#signInSays'));
  lab.ok('and the page never goes to Google and back: Safari loses that sign-in', await page.evaluate(() => window.__left) === 0); quiet(lab, page);
}
/* 📱 v1.126.1. Safari on an iPad opens a window only during the tap; Firebase asks for its own some seconds later. */
export async function onAnIpadTheGoogleWindowOpensInTheTap(lab) {
  const kid = await lab.student({ name: 'Ipad Tan' }), page = await lab.page({ size: 'ipad', engine: 'webkit' }), opened = [];
  page.context().on('page', w => opened.push({ w, at: Date.now() })); await page.waitForSelector('#signInBtn2:visible'); await pick(page, kid);
  await page.evaluate(() => { const go = window.__go = auth.signInWithPopup; window.__ask = 0;
    auth.signInWithPopup = () => new Promise((res, rej) => { window.__ask++; setTimeout(() => { const w = window.open(location.origin + '/offline.html?/emulator/auth/handler?x=' + window.__ask, 'sdk', 'width=500'); window.__w = w; window.__end = { res: () => { w.close(); go().then(res, rej); }, rej }; }, 2500); }); });
  const t = Date.now(); await page.click('#signInBtn2'); await lab.wait(900);
  lab.ok('the window is there at once, not when Firebase is ready', opened.length === 1 && opened[0].at - t < 900, opened.length);
  lab.ok('the page says what to do', /Google window/.test(await lab.text(page, '#signInSays') || ''), await lab.text(page, '#signInSays'));
  await lab.until(page, () => window.__end); await lab.wait(500);
  lab.ok('Firebase is given that same window, and opens no second one', opened.length === 1 && /auth\/handler/.test(opened[0].w.url()), opened.map(o => o.w.url()));
  await page.evaluate(() => { const e = window.__end; window.__end = null; window.__w.close(); e.rej(Object.assign(new Error('x'), { code: 'auth/popup-closed-by-user' })); });
  lab.ok('closed too early: it says so', await lab.until(page, () => /closed before/.test(document.getElementById('signInSays').innerText), null, 4000), await lab.text(page, '#signInSays'));
  lab.ok('the browser has its own window.open back', await page.evaluate(() => /native code/.test(window.open.toString())));
  await page.click('#signInBtn2'); await lab.until(page, () => window.__end); await page.evaluate(() => window.__end.res());
  lab.ok('the next try signs in', await isIn(lab, page, kid.uid)); lab.ok('and nothing is left on the card', await page.evaluate(() => document.getElementById('signInSays').hidden));
  await page.click('#signOutBtn'); await isOut(lab, page);
  /* From an iPhone's Home Screen Firebase presses a link of its own: no empty window of ours in front of it. */
  const before = opened.length; await page.evaluate(() => { window.__ask = 0; window.__end = null; Object.defineProperty(navigator, 'standalone', { configurable: true, value: true }); Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' }); });
  await page.click('#signInBtn2'); await lab.wait(900); lab.ok('an iPhone app from the Home Screen: Firebase is asked, and no window of ours is in its way', opened.length === before && await page.evaluate(() => window.__ask) === 1, opened.length - before);
  await lab.until(page, () => window.__end); await page.evaluate(() => { delete navigator.standalone; delete navigator.userAgent; window.__w.close(); window.__end.rej(Object.assign(new Error('x'), { code: 'auth/popup-closed-by-user' })); }); await lab.wait(1300);
  await page.evaluate(() => { window.__ask = 0; window.open = () => null; }); await page.click('#signInBtn2');
  lab.ok('windows not allowed at all: said at once, in plain words', await lab.until(page, () => /allow pop-ups/.test(document.getElementById('signInSays').innerText), null, 1500)); lab.ok('and Firebase is not left waiting', await page.evaluate(() => window.__ask) === 0); quiet(lab, page);
}
/* Signed in, and the page still asking who it is: it used to look signed out all that time. */
export async function signedInIsSaidStraightAway(lab) {
  const page = await lab.page({ size: 'ipad', path: '/papers.html' }); const me = await lab.teacher(); await page.waitForSelector('#signInBtn2:visible'); await pick(page, me);
  await page.evaluate(() => { const real = CentreAdmin.authReady; CentreAdmin.authReady = async u => { if (u) await new Promise(r => setTimeout(r, 2500)); return real(u); }; });
  await page.click('#signInBtn2'); lab.ok('it names the account while it opens', await lab.until(page, e => (document.getElementById('signInSays').innerText || '').includes('Signed in as ' + e), me.email, 2000), await lab.text(page, '#signInSays'));
  lab.ok('and then the home page', await isIn(lab, page, me.uid)); quiet(lab, page);
}
export async function oneBlockedFileIsNamed(lab) {
  for (const part of ['auth', 'firestore', 'storage']) { const page = await lab.page({ size: 'phone', path: '/offline.html', signIn: false }); page.blockCdn = u => u.includes('firebase-' + part + '-compat'); await page.goto(lab.site + '/index.html'); lab.ok(part + ' blocked: the page says so', await lab.until(page, () => /could not finish loading/.test(document.body.innerText), null, 6000)); quiet(lab, page); }
}
export async function noFlashOfTheSignInPage(lab) {
  const kid = await lab.student({}), page = await lab.page({ user: kid, size: 'ipad' });
  await page.addInitScript(() => { window.__flash = 0; const f = () => { if (document.getElementById('signedOutCard')?.checkVisibility()) window.__flash++; if (!window.__home) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await page.reload(); await isIn(lab, page, kid.uid); lab.ok('a signed-in pupil never sees it on a reload', await page.evaluate(() => { window.__home = 1; return window.__flash; }) === 0, await page.evaluate(() => window.__flash));
  const out = await lab.page({ size: 'phone' }); lab.ok('somebody signed out gets it straight away', await lab.until(out, () => document.getElementById('signInBtn2').checkVisibility() && !document.getElementById('authWait').checkVisibility(), null, 5000)); quiet(lab, page);
}

// ---- 4/7/11. two children on one account
export async function twoChildrenOnOneAccount(lab) {
  const fam = await lab.student({ students: TWO, name: 'Mei Ling Goh' }), other = await lab.student({ students: [{ name: 'Older Lee', level: 'P6', subject: 'math' }, { name: 'Younger Lee', level: 'P4', subject: 'math' }] });
  const id = await lab.worksheet(fam, { name: 'P5 beads', pageCount: 1 }); await lab.worksheet(fam, { name: 'P3 plants', level: 'P3', subject: 'science', pageCount: 1 });
  const page = await lab.page({ user: fam, size: 'smallPhone' }); await lab.until(page, () => myStudents.length === 2);
  lab.ok('a phone says who is working', /Mei Ling/.test(await lab.text(page, '#whoSwitch') || '')); const head = await page.evaluate(() => document.querySelector('header').getBoundingClientRect().height); await page.click('#whoSwitch');
  lab.ok('and the second child is one tap away', await lab.until(page, () => activeStudent().name === 'Jun Wei Goh' && /P3 plants/.test(document.getElementById('wsList').innerText) && !/P5 beads/.test(document.getElementById('wsList').innerText))); lab.ok('nothing runs off the side', !(await lab.sideways(page)).length, await lab.sideways(page)); lab.note('header height at 360 px', head);
  await page.reload(); await lab.until(page, () => myStudents.length === 2); lab.ok('the choice is kept', await page.evaluate(() => activeStudent().name) === 'Jun Wei Goh');
  await page.click('#signOutBtn'); await isOut(lab, page); await pick(page, other); await page.click('#signInBtn2'); await isIn(lab, page, other.uid); await lab.until(page, () => myStudents.length === 2); lab.ok('and is not the next family’s', await page.evaluate(() => activeStudent().name) === 'Older Lee');
  const big = await lab.page({ user: fam }); await lab.until(big, () => myStudents.length === 2); await lab.openWs(big, id); await lab.write(big, 1); await big.click('#whoAmI');
  lab.ok('changing child on a worksheet goes home first', await lab.until(big, () => view === 'home' && activeStudent().name === 'Jun Wei Goh')); let n = 0; for (let i = 0; i < 40 && !n; i++) { n = (await lab.saved(id)).body?.annotations?.length || 0; if (!n) await lab.wait(250); } lab.ok('with the first child’s writing saved', n === 1, n); quiet(lab, page); quiet(lab, big);
}
twoChildrenOnOneAccount.limit = 90000;

// ---- 2/7. the teacher's practice, with and without the private preview
async function practise(lab, release) {
  lab.release = release; await lab.teacher(); const kid = await lab.student({ name: 'Caius Tan', students: TWO }), page = await lab.page({ user: lab.TEACHER, size: 'laptop' });
  await page.click('#peopleBtn'); await page.click('.peopleRow'); await page.click('text=Practise as Jun Wei Goh'); await page.click('text=Start practice');
  const ok = await lab.until(page, u => typeof currentUser !== 'undefined' && currentUser && currentUser.uid === u && document.getElementById('centrePracticeBanner') && activeStudent()?.name === 'Jun Wei Goh', kid.uid, 20000);
  lab.ok(release + ': practice opens as the chosen child', ok, await page.evaluate(() => [currentUser?.uid, document.querySelector('.centreStatus')?.textContent])); return { page, kid };
}
export async function practiceFromThePrivatePreview(lab) {
  const { page, kid } = await practise(lab, 'owner'); lab.ok('the preview is not on the child’s screen', await page.evaluate(() => !interfaceRelease.enabled() && !studyMounted && !isAdmin(currentUser))); lab.ok('the teacher’s sign-in is not on the device', await page.evaluate(() => auth.currentUser.uid) === kid.uid);
  await page.reload(); lab.ok('practice stays across a reload', await isIn(lab, page, kid.uid)); await page.evaluate(() => { window.__before = 1; }); await page.click('#centrePracticeEnd'); lab.ok('and ends signed out', await lab.until(page, () => !window.__before) && await isOut(lab, page));      // (it opens itself again once it is signed out)
  lab.ok('with nothing of the preview', await page.evaluate(() => !interfaceRelease.enabled())); quiet(lab, page);
}
export async function practiceTimeRunsOutAloud(lab) {
  const { page } = await practise(lab, 'classic'); await page.evaluate(() => { CentreAdmin.endPractice(true); });
  lab.ok('it signs out and the page says why', await lab.until(page, () => typeof currentUser !== 'undefined' && !currentUser && /Practice time has ended/.test(document.getElementById('toast').textContent) && document.getElementById('signedOutCard').checkVisibility(), null, 15000), await page.evaluate(() => document.getElementById('toast').textContent));
  lab.ok('the family’s own choice of child was not touched', !await page.evaluate(() => Object.keys(localStorage).some(k => /tutorActiveStudent/.test(k)))); quiet(lab, page);
}
