/* Round 6: a page the teacher gives back, a paper sent from the phone, one child's prize, words that are true, and marks counted once. */
import { open, said, mine, card, tap, set, reach } from '../help-teacher.mjs';
import { isHome, later, goTo, where, noErrors } from '../page5-help.mjs';
import { until, ended, press, choose } from '../help-marking.mjs';
import { sheet, table, Q, shown } from '../mark2-help.mjs';
const has = (lab, p, want) => lab.until(p, w => studentPages().map(x => x.num).join() === w && pages.filter(x => getComputedStyle(x.wrap).display !== 'none').map(x => x.num).join() === w, want);
const now = p => p.evaluate(() => studentPages().map(x => x.num).join() + ' key ' + wsKey.pages.join());
const record = async (lab, id) => (await lab.db.collection('tutorAssignments').doc(id).get()).data();
const start = async (lab, p, name) => { await reach(lab, p, name); await tap(p, name, 'Start it'); await lab.wsReady(p); };
const saved = (lab, p) => lab.until(p, () => !dirty && !savingNow, null, 20000);
/* The check took page 2 for an answer page. He gives it back; two pupils had started. */
export async function aPageGivenBack(lab) {
  await lab.teacher(); const id = await mine(lab, 'Beads paper', [2, 4]), T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Beads paper'); lab.ok('it is set', await set(lab, T, 'Beads paper'), await said(T));
  const kids = [await lab.student(), await lab.student({ name: 'Dina Lim' })], [A, B] = [await open(lab, kids[0], { size: 'ipad' }), await open(lab, kids[1], { size: 'laptop' })]; for (const P of [A, B]) { await start(lab, P, 'Beads paper'); lab.ok('at first two pages are hidden', await has(lab, P, '1,3'), await now(P)); await saved(lab, P); } await B.click('#backBtn');
  await goTo(lab, A, 3); const was = await where(A);
  const tick = async on => { if (!await T.locator('#keyModal.open').count()) { await T.evaluate(() => openKeyModal()); await T.locator('#keyModal.open').waitFor(); } await T.locator('#keyPageList input').nth(1).setChecked(on); };
  await tap(T, 'Beads paper', 'Open'); await lab.wsReady(T); await tick(false); lab.ok('the class’s record names it', await until(async () => { const a = await record(lab, id); return a.keyPages.join() === '4' && (a.keyShown || []).join() === '2'; }), await record(lab, id).then(a => [a.keyPages, a.keyShown]));
  lab.ok('the pupil who has the paper open gets the page', await has(lab, A, '1,2,3'), await now(A)); const at = await where(A); lab.ok('…and stays where they were reading', at.page === 3, [was, at]); await saved(lab, A);
  await tap(B, 'Beads paper', 'Open'); await lab.wsReady(B); lab.ok('one who opens it later gets it too', await has(lab, B, '1,2,3'), await now(B)); await saved(lab, B); await B.click('#backBtn'); await lab.until(B, () => view === 'home'); lab.ok('and the card counts it', /3 pages/.test(await card(B, 'Beads paper').innerText()), await card(B, 'Beads paper').innerText());
  // A check on another device of his says it again: a check may only hide.
  await lab.db.collection('tutorAssignments').doc(id).update({ keyPages: lab.FieldValue.arrayUnion(2) }); lab.ok('a page any check names is hidden', await has(lab, A, '1,3'), await now(A));
  await tick(true); await until(async () => !((await record(lab, id)).keyShown || []).length); await tick(false); await has(lab, A, '1,2,3'); await tick(true); lab.ok('ticked again by him, it goes again', await has(lab, A, '1,3'), await now(A)); lab.ok('and is no longer among the pages given back', !((await record(lab, id)).keyShown || []).length);
  // A record that names no page says nothing of the ones it used to name.
  await lab.db.collection('tutorAssignments').doc(id).update({ keyPages: [] }); await lab.until(A, i => !(assignments.find(x => x.id === i) || { keyPages: [1] }).keyPages.length, id); lab.ok('a page that is only not named stays hidden', await now(A) === '1,3 key 2,4', await now(A)); for (const P of [T, A, B]) noErrors(lab, P);
}
/* Two devices side by side: nobody leaves the laptop's window. */
export async function aPaperSentFromTheDeviceBesideIt(lab) {
  const kid = await lab.student(); await lab.worksheet(kid, { name: 'First' }); const L = await lab.page({ user: kid, size: 'laptop' }), there = n => lab.until(L, w => worksheets.some(x => x.name === w) && document.getElementById('wsList').textContent.includes(w), n, 8000); await isHome(lab, L);
  await lab.worksheet(kid, { name: 'Integers corrections' }); await later(L, 28800); await L.evaluate(() => window.dispatchEvent(new Event('focus'))); lab.ok('back too soon after the last reading: it is read when the time is up', await there('Integers corrections'));
  await lab.until(L, () => !_listGoing); await lab.worksheet(kid, { name: 'Ratio homework' }); await later(L, 61000); await L.mouse.move(400, 400); await L.mouse.wheel(0, 200); lab.ok('a hand on the shelf asks as well', await there('Ratio homework'));
  await lab.until(L, () => !_listGoing); const asked = await L.evaluate(() => _listRead.asked); for (let i = 0; i < 5; i++) await L.mouse.wheel(0, i % 2 ? 200 : -200); await L.evaluate(() => new Promise(r => setTimeout(r, 1200))); lab.ok('but not every time', await L.evaluate(() => _listRead.asked) === asked); noErrors(lab, L);
}
export async function thePrizeIsHisNotHers(lab) {
  lab.ai.times.respFirst = 60; const fam = await lab.student({ students: [{ name: 'Irfan Rahman', level: 'P5', subject: 'math' }, { name: 'Nadia Rahman', level: 'P6', subject: 'math' }] }), page = await lab.page({ user: fam }); await lab.until(page, () => /Level \d/.test(document.getElementById('adventureNav').textContent));
  await page.evaluate(() => StudyAdventure.marked([{ marked: true, verdict: 'correct', page: 1, question: 'There are 24 beads in 2 equal groups. How many in each group?', studentAnswer: '12 beads' }], StudyAdventure.capture('math'))); lab.ok('(he has a prize)', await lab.until(page, () => document.querySelector('.adv-celebration')));
  await page.evaluate(() => (document.getElementById('whoSwitch').checkVisibility() ? document.getElementById('whoSwitch') : document.getElementById('whoAmI')).click()); await lab.until(page, () => activeStudent().name === 'Nadia Rahman'); lab.ok('it is not on her page', await page.evaluate(() => !document.querySelector('.adv-celebration')));
  const words = await page.evaluate(() => { for (let i = 0; i < 2; i++) StudyAdventureUI.celebrate({ xp: 5, badges: [{ id: 'comeback', name: 'Comeback kid' }] }); return document.querySelector('.adv-celebration').innerText; }); lab.ok('hers holds what she won, and each badge once', /\+10 XP/.test(words) && words.match(/Comeback kid/g).length === 1, words); noErrors(lab, page);
}
export async function theWordsAreTrue(lab) {
  await lab.teacher(); const id = await mine(lab, 'Fractions drill', []), T = await open(lab, lab.TEACHER, { size: 'laptop' }), kid = await lab.student(); await reach(lab, T, 'Fractions drill'); const box = p => p.evaluate(() => document.querySelector('.modalBack.open').innerText);
  await tap(T, 'Fractions drill', 'Set for my students'); await T.locator('#pushModal.open').waitFor(); const who = await lab.text(T, '#pushSub'); lab.ok('it says whose shelf the paper goes on', /P5/.test(who) && !/signed-in/.test(who), who); await T.click('#pushGo'); await lab.until(T, () => assignments.length === 1);
  const P = await open(lab, kid, { size: 'ipadWide' }); await start(lab, P, 'Fractions drill'); lab.ok('a paper with no key does not speak of one', await P.evaluate(() => !keyHasAnything() && document.getElementById('keyChip').classList.contains('hidden')));
  await lab.db.collection('tutorAssignments').doc(id).update({ keyRows: [{ number: '1', answer: '24', working: '', marks: '2' }] }); lab.ok('and does when he gives it one', await lab.until(P, () => !document.getElementById('keyChip').classList.contains('hidden') && document.getElementById('keyChip').classList.contains('locked'))); await saved(lab, P);
  await P.click('#backBtn'); await reach(lab, P, 'Fractions drill'); await tap(P, 'Fractions drill', 'Delete'); await P.locator('#delYes').waitFor(); const ask = await box(P); lab.ok('the paper is not said to be open, or to be in a place a pupil does not have', !/open now/.test(ask) && !/Set for you/.test(ask), ask); await P.locator('#delYes:enabled').click(); await lab.until(P, () => /Deleted/.test(document.getElementById('toast').textContent)); lab.ok('nor after it is gone', !/Set for you/.test(await said(P)), await said(P)); lab.ok('and it is where it was said to be', await lab.until(P, () => [...document.querySelectorAll('#wsList .wsCard')].some(c => /Fractions/.test(c.innerText) && /Start it/.test(c.innerText))));
  await tap(T, 'Fractions drill', 'Delete'); await T.locator('#delYes').waitFor(); const t = await box(T), place = await lab.text(T, '#assignToggle .assignTitle'); lab.ok('the teacher is sent to a section that is on his screen', !!place && t.includes(place), [place, t]); noErrors(lab, T); noErrors(lab, P);
}
/* ---- marks ---- */
const two = [Q('1', 'correct', '2/2'), Q('2', 'correct', '2/2', { y: 1 })], open34 = [Q('3', '', '0/2', { y: 2 }), Q('4', '', '0/2', { y: 3 })], done34 = [Q('3', 'correct', '2/2', { y: 2 }), Q('4', 'correct', '2/2', { y: 3 })];
export async function marksGoUpAtOnce(lab) {
  const kid = await lab.student(); table(lab, { 1: [...two, ...done34] }); const { id, page } = await sheet(lab, kid); await page.evaluate(() => { autoSaveWait = () => 600000; }); await press(page);
  lab.ok('the marks are in the cloud without auto-save’s pause', await until(async () => { const m = (await lab.saved(id)).body.marking; return m.runAt && m.items.length === 4; }), (await lab.saved(id)).body.marking); await ended(lab, page); noErrors(lab, page);
}
/* The laptop has the paper as it was: half of it marked. The phone does the rest. Then ✅ on the laptop. */
export async function whatThePhoneFinishedIsCountedOnce(lab) {
  const kid = await lab.student(), t = { 1: [...two, ...open34] }; table(lab, t); const { id, page: L } = await sheet(lab, kid, { page: { size: 'laptop' } }); await press(L); await lab.until(L, () => marking.running); await ended(lab, L); await saved(lab, L);
  const u = async p => { await p.evaluate(() => usageFlush()); const x = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data()?.tutorUsage || {}; return [x.questions, x.correct, x.blank || 0].join(); }; lab.ok('(counted: 4, 2 of them blank)', await until(async () => await u(L) === '4,2,2'), await u(L));
  const F = await lab.page({ user: kid, size: 'phone' }); await lab.openWs(F, id); t[1] = [...two, ...done34]; await lab.write(F, 1, [[60, 600], [200, 605], [300, 600]]); await F.evaluate(() => openBuddy('marking')); await choose(F, 'Mark remaining'); await lab.until(F, () => marking.running); await ended(lab, F); await saved(lab, F); lab.ok('(the phone counts the rest)', await until(async () => await u(F) === '4,4,0'), await u(F));
  lab.ok('(the laptop does not know)', /blank/.test(await shown(L)), await shown(L)); const asked = lab.asked.length; await choose(L, 'Mark remaining'); lab.ok('the laptop shows what the phone marked', await lab.until(L, () => marking.items.filter(x => x.marked).length === 4), await shown(L)); await lab.until(L, () => !_markLooking); await ended(lab, L); lab.ok('and has nothing left to ask', lab.asked.length === asked, [asked, lab.asked.length]); await saved(lab, L); lab.ok('the teacher’s totals are as they were', await u(L) === '4,4,0', await u(L)); noErrors(lab, L); noErrors(lab, F);
}
/* Both devices mark it within seconds. Ours has ended and is still being filed when the other one's, which ended later, is there. */
export async function theLaterOfTwoMarkingsStays(lab) {
  const kid = await lab.student(); table(lab, { 1: [...two, ...open34] }); const { id, page } = await sheet(lab, kid); await press(page); await lab.until(page, () => marking.running); await ended(lab, page); await saved(lab, page); const ref = lab.db.collection('tutorWorksheets').doc(id);
  const other = async by => { const b = (await lab.saved(id)).body, mine = await page.evaluate(() => marking.runAt); b.marking = { ...b.marking, runAt: mine + by, items: b.marking.items.map(x => ({ ...x, feedback: 'from the phone ' + by })) }; await ref.update({ body: JSON.stringify(b), bodyPath: '', updatedAt: lab.Timestamp.now() }); await page.evaluate(() => { _markFiling = wsEpoch; marking.items[0].feedback = 'ours'; setDirty(true); return performSave(true); }); await page.evaluate(() => { _markFiling = false; }); return [(await lab.saved(id)).body.marking.items.at(-1).feedback, await page.evaluate(() => marking.items.at(-1).feedback)]; };
  const old = await other(-60000); lab.ok('an older one does not lie over ours', !/phone/.test(old.join()), old); const got = await other(5000); lab.ok('a later one is kept, in the cloud and on the page', got.every(x => x === 'from the phone 5000'), got); noErrors(lab, page);
}
