/* The faults of round 4, each on its own: fails today, should pass after the fix. */
import { start, press, choose, ended, table, Q, KEY, ink, book, until, quiet, sheet, btn, openBook } from '../mark2-help.mjs';
import { wire, makePaper, seat, answer, rng, settle, ledger, session, nextDay, quick, los, game } from '../r4-life.mjs';
import { SPECS } from '../r4-papers.mjs';
const mc = (n, option, said, verdict, x = {}) => Q(String(n), verdict, verdict === 'correct' ? '2/2' : '0/2', { type: 'mcq', question: 'Which object in question ' + n + ' is a magnet?', options: ['iron nail', 'steel spoon', 'bar of cobalt', 'copper coin'].map((t, i) => ({ label: String(i + 1), text: t })), option, answer: '(' + option + ') ' + ['iron nail', 'steel spoon', 'bar of cobalt', 'copper coin'][option - 1], studentAnswer: said, topic: 'Magnets', y: n - 1, ...x });
const remark = async (lab, page) => { await choose(page, 'Remark all'); await lab.until(page, () => marking.running); await ended(lab, page); };

/* A. The first marking says (2). The paper is marked again and says (3), on the card and in the book. Then it is practised. */
export async function theRightOptionFollowsTheMarks(lab) {
  const t = { 1: [mc(1, '2', '(1)', 'wrong'), mc(2, '1', '(1)', 'correct')] }; table(lab, t); const kid = await lab.student({ subject: 'science' }), { page } = await sheet(lab, kid, { subject: 'science', name: 'Magnets' }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid)).length === 1);
  t[1] = [mc(1, '3', '(1)', 'wrong'), mc(2, '1', '(1)', 'correct')]; await remark(lab, page); await until(async () => /^\(3\)/.test((await book(lab, kid.uid))[0].answer)); const m = (await book(lab, kid.uid))[0]; lab.ok('the book keeps the same right option as its own answer', m.option === '3', { answer: m.answer, option: m.option });
  await openBook(lab, page, 1); lab.note('the card says', (await page.locator('.mistCard .ansBox').first().innerText()).replace(/\s+/g, ' ')); await btn(page, 'Practise all', '#mistTools').click(); await page.locator('#pracBody .cmq-opt', { hasText: 'bar of cobalt' }).click(); await page.locator('#pracBody .cmq-btn-check').click(); await lab.until(page, () => prac.revealed); const said = await lab.text(page, '#pracBody');
  lab.ok('the answer the app itself gave is marked right', await page.evaluate(() => prac.result.verdict === 'correct'), said.slice(0, 400)); await lab.shot(page, 'right-option'); quiet(lab, page);
}
/* B. The marker names the topic another way the second time: the report and the book must agree. */
export async function theTopicFollowsTheMarks(lab) {
  const t = { 1: [Q('1', 'wrong', '0/2', { topic: 'Vocabulary' }), Q('2', 'correct', '2/2', { topic: 'Vocabulary', y: 1 })] }; table(lab, t); const kid = await lab.student({ subject: 'english' }), { page } = await sheet(lab, kid, { subject: 'english', name: 'English' }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid)).length === 1);
  t[1] = t[1].map(q => ({ ...q, topic: 'Synonyms in context' })); await remark(lab, page); await lab.wait(500); await lab.until(page, () => !dirty && !savingNow); const m = (await book(lab, kid.uid))[0]; lab.ok('the mistake is under the topic the paper is under', m.topic === 'Synonyms in context', m.topic);
  await openBook(lab, page, 1); const cards = await page.evaluate(() => [...document.querySelectorAll('.lot-card')].map(c => c.innerText.replace(/\s+/g, ' '))); lab.ok('the tracker has one topic, with its mark and its mistake', cards.length === 1, cards); await page.locator('#lotHost').screenshot().catch(() => {}); await lab.shot(page, 'two-topics'); quiet(lab, page);
}
/* C. A question taken out of the book by the child comes back when the rest of the paper is marked. */
export async function whatIsRemovedStaysRemoved(lab) {
  const t = { 1: [Q('1', 'wrong', '0/2'), Q('2', 'wrong', '0/2', { y: 1 }), Q('3', '', '0/2', { y: 2 })] }; table(lab, t); const { kid, id, page } = await start(lab, { pages: 1 }); let asked = ''; page.on('dialog', d => { asked = d.message(); d.accept().catch(() => {}); }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid)).length === 2); await lab.until(page, () => !dirty && !savingNow);
  await openBook(lab, page, 2); await page.locator('.mistCard', { hasText: 'shape 1' }).locator('button', { hasText: 'Remove' }).click(); await until(async () => (await book(lab, kid.uid)).length === 1); lab.note('asked:', asked); await page.evaluate(() => { showView('ws'); openBuddy('marking'); }); await lab.write(page, 1, [[60, 600], [200, 605], [300, 600]]); t[1] = [t[1][0], t[1][1], Q('3', 'correct', '2/2', { y: 2 })];
  await choose(page, 'Mark remaining'); await lab.until(page, () => marking.running); await ended(lab, page); await lab.wait(800); const b = (await book(lab, kid.uid)).map(m => m.number).sort().join(); lab.ok('only question 2 is in the book', b === '2', b); quiet(lab, page);
}
/* D. The mistakes are practised every day. What the adventure says of it. */
export async function practisingIsStudying(lab) {
  const W = wire(lab), kid = await lab.student({ name: 'Hana Yeo', level: 'P3', subject: 'science' }); let page = await lab.page({ user: kid, size: 'laptop' }); const P = makePaper({ ...SPECS.p3sci, los: await los(page, 'science', 'P3') }), r = rng(4), one = {}, A = ledger(); P.qs.forEach((q, i) => { one[q.uid] = answer(q, i < 4 ? 'wrong' : 'correct', r); }); await seat(lab, W, kid, P, one); W.now[kid.uid] = { P, state: one, style: 0 };
  await page.evaluate(() => loadWorksheets(true)); await lab.openWs(page, P.id); await page.evaluate(() => openBuddy('marking')); await press(page); await settle(lab, page); await game(lab, kid.uid);
  const see = async (d, w) => { const g = await game(lab, kid.uid); lab.note('day ' + d + ' ' + w, { days: g.studyDays, streak: g.streak, active: g.activeDays, today: g.daily, xp: g.xp }); return g; }; await see(0, 'marked');
  for (const [d, ok, w] of [[1, () => true, 'four practised, all right'], [2, () => true, 'the same four again, to keep them sharp, all right'], [3, () => false, 'four practised, none right']]) { page = await nextDay(lab, page, kid, d); await quick(lab, page, 4); await session(lab, page, ok); const g = await see(d, w); await page.evaluate(() => { showView('home'); StudyAdventure.refresh(); }); await lab.wait(1500); const home = (await lab.text(page, '#adventureHome')) || ''; lab.note('home says', home.replace(/\s+/g, ' ').slice(0, 900)); await lab.shot(page, 'adventure-day' + d, { full: true });
    lab.ok('day ' + d + ' is a study day', g.activeDays.length === d + 1, g.activeDays); if (d === 1) lab.ok('“Practise three questions” is done after four', g.daily.quests.includes('practice'), g.daily); }
  quiet(lab, page);
}
practisingIsStudying.limit = 200000;

/* E. A sorted question comes up again "to keep it sharp", and is answered wrongly. */
export async function wrongAgainIsNotSorted(lab) {
  const { mistake } = await import('../practice-help.mjs'); const kid = await lab.student(); for (let i = 0; i < 2; i++) await mistake(lab, kid.uid, { id: 's' + i, number: String(i + 1), ago: i, question: 'Case ' + i + ': 72 beads in 3 groups?', cleared: true, sortedBy: 'pupil' });
  const old = lab.ai.chat; lab.ai.chat = async (b, e) => String(b.messages[0].content).includes('marking one question a student has come back to') ? '{"verdict":"wrong","feedback":"Not this time."}' : old(b, e);
  const page = await lab.page({ user: kid }); await page.click('#mistakesBtn'); await lab.until(page, () => mistakesKnown()); await page.locator('.lot-hero button', { hasText: 'Quick practice' }).click(); lab.note('the window says', (await lab.text(page, '#qpModal')).replace(/\s+/g, ' ')); await page.fill('#qpOwn', '2'); await page.click('#qpGo');
  for (const w of ['Next question', 'Finish']) { await page.fill('#pracAnswer', '7'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed); await btn(page, w, '#pracFoot').click(); } const end = (await lab.text(page, '#pracBody')).replace(/\s+/g, ' '); lab.note('the last page says', end); await lab.shot(page, 'sharp-end'); await btn(page, 'Done', '#pracFoot').click(); await lab.wait(800);
  lab.ok('the two that were got wrong are there to be done again', (await book(lab, kid.uid)).filter(m => !m.cleared).length === 2, (await lab.text(page, '#mistList'))); await page.locator('#mistList').scrollIntoViewIfNeeded(); await lab.shot(page, 'sharp-book'); quiet(lab, page);
}
/* F. "3." is followed by "4(a)": the picture of question 3 ends where 4 begins. */
export async function aPictureEndsBeforeFourA(lab) {
  table(lab, { 1: [Q('3', 'wrong', '0/2', { question: 'AAAA Find the sum of the two numbers.' }), Q('4(a)', 'correct', '2/2', { y: 2, question: 'BBBB Find the area of the square.' }), Q('4(b)', 'correct', '2/2', { y: 4, question: 'CCCC Find its perimeter.' })] }); const kid = await lab.student(), p = t => '<p style="margin:20px 0 120px">' + t + '</p>';
  const { page } = await sheet(lab, kid, { pdf: await lab.pdf(['<h2>Maths practice</h2>' + p('<b>3.</b> AAAA Find the sum of the two numbers.') + p('<b>4(a)</b> BBBB Find the area of the square.') + p('<b>&nbsp;(b)</b> CCCC Find its perimeter.') + p('<b>5.</b> DDDD A box has 3 pens.')]) }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid))[0]?.imagePath, 20000); await openBook(lab, page, 1);
  const band = await page.evaluate(async () => { const m = mistakes[0], src = await qbSourceFor(m), items = await qbItemsOf((await src.src(1)).page), at = QBand.locate(items, 3, { words: m.question }); return items.filter(i => i.y >= at.top && i.y <= at.bot).map(i => i.s).join(' '); }); lab.ok('the picture holds question 3 alone', /AAAA/.test(band) && !/BBBB/.test(band), band);
  await page.evaluate(async () => { const u = await mistakeImageUrl(mistakes[0]), i = new Image(); i.src = u; i.style.cssText = 'position:fixed;inset:40px auto auto 40px;z-index:99999;max-width:900px;border:3px solid red;background:#fff'; document.body.append(i); await i.decode().catch(() => {}); }); await lab.shot(page, 'picture-of-3'); quiet(lab, page);
}
