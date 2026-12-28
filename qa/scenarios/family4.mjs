/* Children on one sign-in: whose old mistakes, boards, models, reports and lessons are, and the page that was left open. Made-up people only. */
import { KEYED, words, said, noErrors, on } from '../saving-help.mjs';
import { mistake, book, newBoard, closeBoard, listed, poll } from '../practice-help.mjs';
import { go, status } from '../live-help.mjs';
import { marks, ended, press, Q, R } from '../mark2-help.mjs';
const CAT = 'Cat Goh', ANN = 'Ann Goh Mei Lin', BEN = 'Ben Goh Jun Wei', KIDS = [{ name: CAT, level: 'P3', subject: 'science' }, { name: ANN, level: 'P5', subject: 'both' }, { name: BEN, level: 'P6', subject: 'math' }], TWO = KIDS.slice(1);
const home = (lab, page) => lab.until(page, () => currentUser && worksheetsLoaded && assignmentsLoaded && myStudents.length && view === 'home', null, 25000).then(() => lab.wait(300));
const be = async (lab, page, name) => { for (let i = 0; i < 4 && await page.evaluate(() => activeStudent().name) !== name; i++) { await page.locator('#whoSwitch').click(); await lab.wait(200); await home(lab, page); } };
const mine = async (lab, page) => { await lab.until(page, () => mistakesKnown()); return page.evaluate(() => myMistakes().map(m => m.id).sort().join()); };
const shelf = page => page.locator('#wsList').innerText();
const kids = (lab, uid, students) => lab.db.collection('studentProfiles').doc(uid).update({ 'tutorOnboard.students': students });
const levels = (...l) => KIDS.map((k, i) => ({ ...k, level: l[i] }));
const inBook = async (lab, uid, id) => (await book(lab, uid)).find(m => m.id === id);
const LAST_YEAR = 60 * 24 * 500;          // in minutes: too old for the page to name by the level
const moveTo = async (lab, T, account, nth, level) => { await T.evaluate(() => openPeople()); await T.locator('#peopleBody').locator('text=' + account).first().click(); await T.locator('button', { hasText: 'Edit access' }).nth(nth).click(); await T.selectOption('#centreStudentLevel', level); await T.locator('.centreModalFoot button', { hasText: 'Save access' }).click(); await lab.until(T, () => !document.querySelector('.centreModalBack')); };
const setPaper = async (lab, id, name, level) => { const p = 'tutor-worksheets/' + id + '.pdf'; await lab.bucket.file(p).save(await lab.pdf(1), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc(id).set({ name, level, subject: 'math', active: true, storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 1, createdAt: lab.Timestamp.now() }); };

/* January. The teacher moves the class up; February: Ben tidies last year's paper away; then his sister starts fresh. */
export async function oldMistakesStayWithTheirChild(lab) {
  const t = await lab.teacher(), fam = await lab.student({ name: CAT, students: KIDS }), old = await lab.worksheet(fam, { name: 'Old P6 paper', level: 'P6', pageCount: 1, body: KEYED });
  const M = (id, level, docId) => mistake(lab, fam.uid, { id, level, docId, key: docId + '|1|' + id, ago: LAST_YEAR }); await M('annGone', 'P5', 'x'); await M('benGone', 'P6', 'y'); await M('benOn', 'P6', old);
  const T = await lab.page({ user: t, size: 'laptop' }); await moveTo(lab, T, CAT, 1, 'P6'); const named = (await book(lab, fam.uid)).map(m => m.id + ':' + m.child).sort().join();
  lab.ok('each question is given its name at the move', named === ['annGone:' + ANN, 'benGone:' + BEN, 'benOn:' + BEN].join(), named); await kids(lab, fam.uid, levels('P4', 'P6', 'S1'));
  const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await be(lab, page, BEN); lab.ok('Ben, now in Sec 1, has his book', await mine(lab, page) === 'benGone,benOn', await mine(lab, page));
  await be(lab, page, ANN); lab.ok('and Ann, now in his old level, has hers', await mine(lab, page) === 'annGone', await mine(lab, page));
  await page.click('#progressBtn'); await page.click('#progFresh'); await lab.until(page, () => document.getElementById('freshAgreeBox')); await page.check('#freshAgreeBox'); await page.click('#freshGo'); await lab.until(page, () => !document.getElementById('freshModal').classList.contains('open'), null, 15000);
  const left = (await book(lab, fam.uid)).map(m => m.id).sort().join(); lab.ok('her Start fresh takes hers and leaves his', left === 'benGone,benOn', left); noErrors(lab, page); noErrors(lab, T);
}
oldMistakesStayWithTheirChild.limit = 90000;

/* Nobody moved by this app: the paper is all that says whose its questions are, and it is deleted. */
export async function aDeletedPaperLeavesItsWord(lab) {
  const fam = await lab.student({ students: TWO }), id = await lab.worksheet(fam, { name: 'Last year', level: 'P6', pageCount: 1, body: KEYED, extra: { createdAt: lab.Timestamp.fromMillis(Date.now() - LAST_YEAR * 6e4) } }); await mistake(lab, fam.uid, { id: 'q', docId: id, level: 'P6', ago: LAST_YEAR });
  const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await be(lab, page, BEN); await mine(lab, page); lab.ok('(not named by itself: it is last year’s)', !(await inBook(lab, fam.uid, 'q')).child);
  await page.locator('#wsList .wsCard button', { hasText: 'Delete' }).first().click(); await lab.until(page, () => !document.getElementById('delYes').disabled); await page.click('#delYes'); await lab.until(page, () => !worksheets.length); lab.ok('its question says it is Ben’s', (await inBook(lab, fam.uid, 'q')).child === BEN, (await inBook(lab, fam.uid, 'q')).child);
  await kids(lab, fam.uid, [{ ...TWO[0], level: 'P6' }, { ...TWO[1], level: 'S1' }]); await page.reload(); await home(lab, page); await be(lab, page, BEN); lab.ok('and stays his when they move up', await mine(lab, page) === 'q'); await be(lab, page, ANN); lab.ok('and is not hers', await mine(lab, page) === '', await mine(lab, page)); noErrors(lab, page);
}

/* This year's old questions get their name quietly; what may be either's is nobody's to delete, and is shown. */
export async function whatIsInDoubtIsKept(lab) {
  const fam = await lab.student({ students: TWO }); await mistake(lab, fam.uid, { id: 'now', docId: 'x', level: 'P5' }); await mistake(lab, fam.uid, { id: 'taken', docId: 'x', level: 'P5', ago: LAST_YEAR }); await mistake(lab, fam.uid, { id: 'both', docId: 'x', level: 'P6', children: [ANN, BEN] });
  const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); lab.ok('this year’s is named by itself', await on(lab, async () => (await inBook(lab, fam.uid, 'now')).child === ANN)); lab.ok('last year’s is not', !(await inBook(lab, fam.uid, 'taken')).child); await be(lab, page, ANN); lab.ok('Ann sees hers, the one from her level and the one kept for two', await mine(lab, page) === 'both,now,taken', await mine(lab, page));
  await page.click('#progressBtn'); await page.click('#progFresh'); await lab.until(page, () => document.getElementById('freshAgreeBox')); const s = await page.locator('#freshModal').innerText(); lab.ok('the window says two are kept', /2 questions[^.]*kept/.test(s), s.slice(-500)); await page.check('#freshAgreeBox'); await page.click('#freshGo'); await lab.until(page, () => !document.getElementById('freshModal').classList.contains('open'), null, 15000);
  const left = (await book(lab, fam.uid)).map(m => m.id).sort().join(); lab.ok('and they are', left === 'both,taken', left); await page.click('#progClose'); await be(lab, page, BEN); lab.ok('Ben has the one kept for two', /both/.test(await mine(lab, page))); noErrors(lab, page);
}

/* One paper of a level nobody is in used to stop the naming of all of them. */
export async function oneStrayPaperLosesNobodyTheirs(lab) {
  const t = await lab.teacher(), fam = await lab.student({ name: CAT, students: KIDS }), W = (name, level) => lab.worksheet(fam, { name, level, pageCount: 1, body: KEYED }); await W('Stray', 'P4'); await W('Ann’s old', 'P5'); await W('Ben’s old', 'P6');
  const T = await lab.page({ user: t, size: 'laptop' }); await moveTo(lab, T, CAT, 2, 'S1'); await kids(lab, fam.uid, levels('P4', 'P6', 'S1')); const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page);
  for (const [n, p] of [[BEN, 'Ben’s old'], [ANN, 'Ann’s old']]) { await be(lab, page, n); const s = await shelf(page); lab.ok(n + ' still has their paper', s.includes(p), s.slice(0, 200)); } noErrors(lab, page);
}
oneStrayPaperLosesNobodyTheirs.limit = 80000;

/* A brother is added to a sign-in that had one child. */
export async function aBrotherIsAdded(lab) {
  const t = await lab.teacher(), dan = { name: 'Dan Lee', level: 'P5', subject: 'math' }, one = await lab.student({ name: 'Dan Lee', students: [dan] }), old = await lab.worksheet(one, { name: 'Dan’s old', pageCount: 1, body: KEYED }); await mistake(lab, one.uid, { id: 'q', docId: old, level: 'P5' });
  const page = await lab.page({ user: one, size: 'ipad' }); await home(lab, page); await lab.upload(page, { name: 'Dan’s new', pdf: await lab.pdf(1) }); const id = await lab.until(page, () => currentDocId, null, 20000) && await page.evaluate(() => currentDocId); lab.ok('a new paper says his name though he is alone', (await lab.db.collection('tutorWorksheets').doc(id).get()).data().child === 'Dan Lee');
  await lab.wsReady(page); await page.click('#backBtn'); await home(lab, page); await kids(lab, one.uid, [{ ...dan, name: 'Dan Lee Jun' }]); await page.reload(); await home(lab, page); let s = await shelf(page); lab.ok('renamed, he has all of it, with nothing said', /Dan’s new/.test(s) && /Dan’s old/.test(s) && !/👤/.test(s), s.slice(0, 300)); await kids(lab, one.uid, [dan]);
  const T = await lab.page({ user: t, size: 'laptop' }); await moveTo(lab, T, 'Dan Lee', 0, 'P6'); await kids(lab, one.uid, [{ ...dan, level: 'P6' }, { name: 'Eli Lee', level: 'P5', subject: 'math' }]); await page.reload(); await home(lab, page); s = await shelf(page); lab.ok('Dan has his papers and his question', /Dan’s new/.test(s) && /Dan’s old/.test(s) && await mine(lab, page) === 'q', s.slice(0, 300));
  await be(lab, page, 'Eli Lee'); s = await shelf(page); lab.ok('and Eli starts with none of it', !/Dan’s (new|old)/.test(s) && await mine(lab, page) === '', s.slice(0, 200)); noErrors(lab, page);
}
aBrotherIsAdded.limit = 90000;

/* Left open over the holidays. */
export async function leftOpenOverTheHolidays(lab) {
  await lab.teacher(); await setPaper(lab, 'n5', 'Old class', 'P5'); await setPaper(lab, 'n6', 'New class', 'P6'); const fam = await lab.student({ name: ANN, students: [KIDS[1]] }), page = await lab.page({ user: fam, size: 'ipad', engine: 'webkit' }), back = () => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await home(lab, page);
  await kids(lab, fam.uid, [{ ...KIDS[1], level: 'P6' }]); await page.click('#progressBtn'); await back(); await lab.wait(700); lab.ok('nothing moves while a window is open', await page.evaluate(() => activeStudent().level) === 'P5'); await page.click('#progClose');
  await back(); lab.ok('back at the app, the new class’s paper is there', await lab.until(page, () => /New class/.test(document.getElementById('wsList').innerText) && activeStudent().level === 'P6', null, 8000), (await shelf(page)).slice(0, 200));
  const n = await page.evaluate(() => { const real = rosterRead; window.__n = 0; rosterRead = u => { window.__n++; return real(u); }; for (let i = 0; i < 5; i++) document.dispatchEvent(new Event('visibilitychange')); return window.__n; }); lab.ok('and it is not asked again every time', n === 0, n); noErrors(lab, page);
}

/* …and with last year's questions still in hand: the teacher's move kept them for both, and the page's own naming must not say otherwise. */
export async function theBookInHandIsFromBeforeTheMove(lab) {
  const same = TWO.map(k => ({ ...k, level: 'P5', subject: 'math' })), fam = await lab.student({ students: same }); await mistake(lab, fam.uid, { id: 'either', docId: 'x', level: 'P5' });
  const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await mine(lab, page); await lab.wait(400); lab.ok('(two in one level: nobody can say)', !(await inBook(lab, fam.uid, 'either')).child);
  await lab.db.collection('users').doc(fam.uid).collection('mistakes').doc('either').update({ children: [ANN, BEN] }); await kids(lab, fam.uid, [{ ...same[0], level: 'P6' }, same[1]]);
  await page.evaluate(() => { rosterLookedAt = 0; document.dispatchEvent(new Event('visibilitychange')); }); lab.ok('(the page notices the move)', await lab.until(page, () => myStudents[0].level === 'P6', null, 8000)); await lab.wait(2500);
  const q = await inBook(lab, fam.uid, 'either'); lab.ok('it is still kept for both, and not given to the one left in that level', !q.child && q.children.join() === [ANN, BEN].join(), { child: q.child, children: q.children });
  for (const n of [ANN, BEN]) { await be(lab, page, n); lab.ok(n + ' has it', await mine(lab, page) === 'either', await mine(lab, page)); } noErrors(lab, page);
}

/* The children were moved up before anything was kept: Ben tidies away what is his sister's. */
export async function aSistersOldPaperIsTidiedAway(lab) {
  const fam = await lab.student({ students: TWO }), old = o => ({ createdAt: lab.Timestamp.fromMillis(Date.now() - LAST_YEAR * 6e4), ...o }), W = (name, level) => lab.worksheet(fam, { name, level, pageCount: 1, body: KEYED, extra: old() }), id = await W('A P6 paper', 'P6'); await W('Of a level nobody is in', 'P4'); await mistake(lab, fam.uid, { id: 'q', docId: id, level: 'P6', ago: LAST_YEAR });
  const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await be(lab, page, BEN); await mine(lab, page); await page.locator('#wsList .wsCard', { hasText: 'A P6 paper' }).locator('button', { hasText: 'Delete' }).first().click(); await lab.until(page, () => !document.getElementById('delYes').disabled); await page.click('#delYes'); await lab.until(page, () => worksheets.length === 1);
  const q = await inBook(lab, fam.uid, 'q'); lab.ok('its question is not called his on the level alone', !q.child && (q.children || []).length === 2, { child: q.child, children: q.children });
  await page.click('#progressBtn'); await page.click('#progFresh'); await lab.until(page, () => /clean|understand/.test(document.getElementById('freshBody').innerText)); if (await page.locator('#freshAgreeBox').count()) { await page.check('#freshAgreeBox'); await page.click('#freshGo'); await lab.until(page, () => !document.getElementById('freshModal').classList.contains('open'), null, 15000); }
  lab.ok('so his Start fresh leaves it', !!await inBook(lab, fam.uid, 'q')); noErrors(lab, page);
}

/* Kept for two because nobody can say whose: Ben takes a question out of his book, and is told before he deletes a paper. */
export async function whatIsKeptForTwoIsNotOnesToLose(lab) {
  const fam = await lab.student({ students: TWO }), both = { children: [ANN, BEN] }; await mistake(lab, fam.uid, { id: 'q', docId: 'x', level: 'P6', ...both }); await mistake(lab, fam.uid, { id: 'his', docId: 'x', level: 'P6', child: BEN, question: 'Only his?' }); await lab.worksheet(fam, { name: 'Kept for two', level: 'P6', pageCount: 1, body: KEYED, extra: both }); await lab.worksheet(fam, { name: 'Only Ben’s', level: 'P6', pageCount: 1, body: KEYED, extra: { child: BEN } });
  const page = await lab.page({ user: fam, size: 'ipad' }), box = async name => { await page.locator('#wsList .wsCard', { hasText: name }).locator('button', { hasText: 'Delete' }).first().click(); await lab.until(page, () => document.querySelector('#delModal.open')); const t = await page.locator('#delModal').innerText(); await page.click('#delNo'); await lab.until(page, () => !document.querySelector('#delModal.open')); return t; };
  page.on('dialog', d => d.accept().catch(() => {})); await home(lab, page); await be(lab, page, BEN); await mine(lab, page); let t = await box('Kept for two'); lab.ok('the box says that Ann has it too', t.includes(ANN + ' has this worksheet too'), t.slice(0, 700)); t = await box('Only Ben’s'); lab.ok('and nothing of the kind of his own', !/ has this worksheet too/.test(t), t.slice(0, 700));
  await page.click('#mistakesBtn'); await lab.until(page, () => document.querySelectorAll('#mistList .mistCard').length === 2); for (const id of ['q', 'his']) { await page.locator('.mistCard[data-mid="' + id + '"] button', { hasText: 'Remove' }).click(); await page.waitForFunction(() => { const y = document.getElementById('delYes'); return y && !y.disabled && document.getElementById('delModal').classList.contains('open'); }); await page.click('#delYes'); await page.waitForFunction(() => !document.getElementById('delModal').classList.contains('open')); } lab.ok('both are out of his book', await lab.until(page, () => !document.querySelector('#mistList .mistCard')) && await on(lab, async () => (await inBook(lab, fam.uid, 'his')) === undefined));
  await page.reload(); await home(lab, page); await be(lab, page, BEN); lab.ok('and stay out', await mine(lab, page) === '', await mine(lab, page)); await be(lab, page, ANN); lab.ok('Ann still has the one that may be hers', await mine(lab, page) === 'q', await mine(lab, page)); noErrors(lab, page);
}

/* Signed out on a bad line, then in again: the first questions are answered already. */
export async function notAskedAgainAfterABadLine(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), page = await lab.page({ user: kid, size: 'ipad' }); page.on('dialog', d => d.accept().catch(() => {})); await lab.until(page, () => myStudents.length === 1); await lab.wait(900); let bad = true;
  await page.route(/127\.0\.0\.1:8080\//, r => bad && r.request().method() !== 'OPTIONS' ? r.abort('connectionfailed').catch(() => {}) : r.fallback().catch(() => {})); await lab.wait(300); await page.click('#signOutBtn'); lab.ok('signed out', await lab.until(page, () => !currentUser && document.getElementById('signInBtn2').checkVisibility(), null, 30000)); bad = false;
  await page.evaluate(x => { window.__qaUser = x; window.__asked = 0; const was = onboardOpen; onboardOpen = (u, p) => { window.__asked++; return was(u, p); }; }, { sub: kid.sub, uid: kid.uid, email: kid.email, name: kid.name }); await page.click('#signInBtn2'); await lab.until(page, () => currentUser && _rosterRead && myStudents.length === 1, null, 25000); lab.ok('not asked again', await page.evaluate(() => window.__asked) === 0); noErrors(lab, page);
}
notAskedAgainAfterABadLine.limit = 80000;
export async function aFormShownByMistakeAddsNobody(lab) {
  const fam = await lab.student({ students: TWO }), page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await words(page); await page.evaluate(() => { onboardOpen(currentUser, { tutorLastSeen: 1 }); }); await page.fill('#obParent', 'Parent Goh'); await page.fill('#obStu0', 'Ann G'); await page.click('#obNext'); await page.locator('#onboardBody .obLevelBlock .pickChip', { hasText: 'P5' }).first().click(); await page.locator('#onboardBody .obLevelBlock .chipRow').nth(1).locator('.pickChip').first().click(); await page.click('#obNextLevels'); await page.click('#onboardModal .obChoice >> nth=0'); await page.click('#onboardFoot .btnPrimary'); await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open'));
  const s = (await lab.db.collection('studentProfiles').doc(fam.uid).get()).data().tutorOnboard.students; lab.ok('the two children there are the two there were', JSON.stringify(s) === JSON.stringify(TWO), s); lab.ok('on screen too, and it is said', await page.evaluate(() => myStudents.length) === 2 && /set up already/.test((await said(page)).join()), await said(page)); noErrors(lab, page);
}

/* Ben's question and Ann's whiteboard. */
export async function whoseWhiteboard(lab) {
  const fam = await lab.student({ students: TWO }); await mistake(lab, fam.uid, { id: 'benq', level: 'P6', child: BEN, docId: 'y' }); const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await be(lab, page, ANN); const hers = await newBoard(lab, page); await poll(lab, async () => (await listed(lab, fam.uid)).length); await closeBoard(lab, page); await page.evaluate(() => showView('home')); await be(lab, page, BEN); await mine(lab, page);
  const rows = async () => { await lab.until(page, () => document.querySelector('#wbTargetModal.open .wbTargetRow')); return page.evaluate(() => ({ pick: document.querySelector('input[name="wbTarget"]:checked').value, says: [...document.querySelectorAll('.wbTargetRow')].map(l => l.innerText) })); }; await page.evaluate(() => { wbSendMistakes(['benq']); }); let r = await rows(); lab.ok('a new one is chosen for Ben, and hers says it is Ann’s', r.pick === '__new' && r.says[0].includes(ANN), r); await page.click('#wbTargetAdd');
  const his = await poll(lab, async () => (await listed(lab, fam.uid)).find(b => b.who === BEN && b.q === 1)); lab.ok('his question is on his own board', his && !(await listed(lab, fam.uid)).find(b => b.id === hers).q, await listed(lab, fam.uid)); await page.evaluate(() => { wbSendMistakes(['benq']); }); r = await rows(); lab.ok('the next time his own is chosen', r.pick === his?.id, r); await page.click('#wbTargetCancel');
  await be(lab, page, ANN); await page.evaluate(() => { wbSendMistakes(['benq']); }); r = await rows(); lab.ok('and hers for her', r.pick === hers, r); await page.click('#wbTargetCancel'); noErrors(lab, page);
}

/* The Model Studio's own board. */
export async function whoseModel(lab) {
  const fam = await lab.student({ students: TWO }), a = await lab.worksheet(fam, { name: 'Ann’s', pageCount: 1, body: KEYED, extra: { child: ANN } }), b = await lab.worksheet(fam, { name: 'Ben’s', level: 'P6', pageCount: 1, body: KEYED, extra: { child: BEN } }), page = await lab.page({ user: fam, size: 'ipadWide' }), n = () => page.evaluate(() => { if (!msOpen()) openModelStudio(); return msApi().elements().length; }); await home(lab, page); await be(lab, page, ANN); await lab.openWs(page, a); await n();
  const c = await page.evaluate(() => [...document.querySelectorAll('#msModal canvas, #msModal svg')].map(x => x.getBoundingClientRect()).map(r => ({ x: r.x, y: r.y, a: r.width * r.height })).sort((x, y) => y.a - x.a)[0]); await page.locator('button[title^="Draw a bar"]').click(); await page.mouse.move(c.x + 80, c.y + 80); await page.mouse.down(); await page.mouse.move(c.x + 260, c.y + 130, { steps: 5 }); await page.mouse.up(); lab.ok('(Ann drew a bar)', await n() === 1);
  await page.evaluate(() => switchStudent()); await home(lab, page); await be(lab, page, BEN); await lab.openWs(page, b); lab.ok('Ben’s board is empty', await n() === 0, await n()); await page.evaluate(() => switchStudent()); await home(lab, page); await be(lab, page, ANN); await lab.openWs(page, a); lab.ok('and hers has her bar, though it was open when he took over', await n() === 1); noErrors(lab, page);
}

/* 📊 My report, on screen and copied. */
export async function theReportSaysWhose(lab) {
  marks(lab, () => R([Q('1', 'wrong', '0/2')])); const fam = await lab.student({ students: TWO }), id = await lab.worksheet(fam, { name: 'Fractions', pageCount: 1, body: KEYED, extra: { child: ANN } }), page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await be(lab, page, ANN); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await press(page); await ended(lab, page);
  await page.evaluate(() => openReport()); lab.ok('on screen', (await page.locator('#reportBody .repTitle').innerText()) === ANN + ' — Fractions', await page.locator('#reportBody .repTitle').innerText()); const t = await page.evaluate(() => reportAsText().split('\n')[0]); lab.ok('and copied', t.startsWith(ANN + ' — Fractions'), t); noErrors(lab, page);
}

/* One lesson on a sign-in: the one that ends says why. */
export async function aBrothersLessonIsCalledThat(lab) {
  const fam = await lab.student({ students: TWO }), a = await lab.worksheet(fam, { pageCount: 1, body: KEYED, extra: { child: ANN } }), b = await lab.worksheet(fam, { level: 'P6', pageCount: 1, body: KEYED, extra: { child: BEN } }), A = await lab.page({ user: fam, size: 'ipad' }), B = await lab.page({ user: fam, size: 'laptop' });
  for (const [p, n, w] of [[A, ANN, a], [B, BEN, b]]) { await home(lab, p); await be(lab, p, n); await lab.openWs(p, w); await p.evaluate(() => openBuddy('live')); lab.ok('(' + n + '’s lesson starts)', await go(lab, p), await status(p)); }
  lab.ok('Ann is told that somebody else has begun', await lab.until(A, () => liveTutor.phase === 'idle' && /Somebody else on this sign-in/.test(document.getElementById('liveStatus').textContent), null, 12000), await status(A)); lab.ok('and Ben’s goes on', await B.evaluate(() => liveTutor.phase === 'live')); noErrors(lab, A); noErrors(lab, B);
}
aBrothersLessonIsCalledThat.limit = 80000;
