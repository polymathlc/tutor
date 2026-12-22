/* ✦ The adventure, counted by hand. */
import { mistake, openBook, btn, marks as retry, poll, quiet } from '../practice-help.mjs';
const q = (n, extra = {}) => ({ marked: true, verdict: 'correct', page: 1, question: 'There are ' + n * 24 + ' beads in ' + n + ' equal groups. How many in each group?', studentAnswer: '24 beads', ...extra });
const games = async lab => (await lab.db.collection('tutorGameProfiles').get()).docs.map(d => ({ id: d.id, ...d.data() }));
const game = async (lab, uid) => (await games(lab)).find(d => d.uid === uid);
const send = (page, items, sub = 'math') => page.evaluate(([i, s]) => StudyAdventure.marked(i, StudyAdventure.capture(s)), [items, sub]);
const nav = page => page.evaluate(() => document.getElementById('adventureNav').textContent);
const card = page => page.evaluate(() => { const c = document.querySelector('.adv-celebration'); return c && c.innerText.replace(/\s+/g, ' '); });
const verdict = (lab, f) => { const old = lab.ai.responses; lab.ai.responses = b => b.text?.format?.name === 'practice_verification' ? JSON.stringify({ relevant: true, confident: true, correct: true, ...f(JSON.parse(b.input[0].content[0].text)) }) : old(b); };
export async function everyPointCounted(lab) {
  verdict(lab, x => ({ correct: x.studentAnswer !== '23 beads' })); lab.ai.times.respFirst = 60; const kid = await lab.student({}), page = await lab.page({ user: kid }); await lab.until(page, () => /Level 1/.test(document.getElementById('adventureNav').textContent)); await lab.shot(page, 'adv-home');
  const xp = async (n, what, done) => { const ok = await poll(lab, async () => { const g = await game(lab, kid.uid); return g && g.xp === n && (done === undefined || g.completed === done); }, 25000); const g = await game(lab, kid.uid); lab.ok(what + ' = ' + n + ' XP', ok, g && { xp: g.xp, completed: g.completed, corrected: g.corrected, daily: g.daily }); };
  await send(page, [q(1)]); await xp(15, 'the first answer: 10 + 5 for making time', 1); await lab.wait(500); lab.note('card', await card(page));
  await send(page, [q(2, { studentAnswer: '23 beads', verdict: 'wrong' })]); await xp(25, 'a wrong answer still earns 10', 2);
  await send(page, [q(3)]); await xp(50, 'the third: 10 + 15 for three questions', 3); await send(page, [q(3), q(1), q(2, { studentAnswer: '24 beads' })]); await lab.wait(1200); await xp(50, 'the same three again earn nothing', 3);
  const wrong = { ...q(2), id: 'w', studentAnswer: '23 beads' };
  await page.evaluate(i => StudyAdventure.practice(i, '23 beads', StudyAdventure.capture('math')), wrong); await lab.wait(1200); await xp(50, 'a comeback that is still wrong', 3);
  await page.evaluate(i => StudyAdventure.practice(i, '24 beads', StudyAdventure.capture('math')), wrong); await xp(85, 'the comeback: 15 + 20', 3); await page.evaluate(i => StudyAdventure.practice(i, '24 beads!', StudyAdventure.capture('math')), wrong); await lab.wait(1000); await xp(85, 'the comeback again', 3);
  await lab.wait(600); await lab.shot(page, 'adv-earned'); const home = await lab.text(page, '#adventureHome'); lab.ok('the page says 85', /85/.test(home) && /3 \/ 3/.test(home) && /1 \/ 1/.test(home), home.slice(0, 900));
  // the day's ceiling
  const g = await game(lab, kid.uid), ref = lab.db.collection('tutorGameProfiles').doc(g.id); await ref.update({ 'daily.xp': 195 }); await send(page, [q(5)]); await xp(90, 'only 5 left of today\'s 200', 4); lab.note('card at the cap', await card(page), await page.evaluate(() => document.getElementById('adventureRewardStatus').textContent));
  await send(page, [q(6, { studentAnswer: '23 beads', verdict: 'wrong' })]); await lab.wait(1200); await xp(90, 'over the ceiling', 4); lab.note('over the cap', await page.evaluate(() => document.getElementById('adventureRewardStatus').textContent)); await lab.shot(page, 'adv-cap');
  // the next day that mistake is put right
  await ref.update({ daily: { day: '2020-01-01', xp: 200, quests: [] }, lastDay: '2020-01-01' }); await page.evaluate(i => StudyAdventure.practice(i, '24 beads', StudyAdventure.capture('math')), { ...q(6), id: 'w6' }); await lab.wait(1500); const after = await game(lab, kid.uid);
  lab.ok('a mistake made after the ceiling, put right the next day, earns its comeback', after.xp === 130, after.xp); lab.note( await page.evaluate(() => document.getElementById('adventureRewardStatus').textContent)); quiet(lab, page);
}
everyPointCounted.limit = 200000;
export async function oldBadgesAreNotNew(lab) {
  lab.ai.times.respFirst = 60; const kid = await lab.student({}), page = await lab.page({ user: kid }); await lab.until(page, () => /Level 1/.test(document.getElementById('adventureNav').textContent)); await send(page, [q(1)]); await poll(lab, async () => (await game(lab, kid.uid))?.xp === 15); const g = await game(lab, kid.uid); await lab.db.collection('tutorGameProfiles').doc(g.id).update({ xp: 850, completed: 40, corrected: 12, bestStreak: 4 });
  // the first read of the day is lost, then a paper is marked
  lab.offlineFns.add('studyBuddyGame'); await page.reload(); await lab.signIn(page); await lab.wait(1500); await lab.shot(page, 'adv-offline'); lab.note('offline', (await lab.text(page, '#adventureHome')).slice(0, 300), await nav(page)); lab.offlineFns.delete('studyBuddyGame');
  await send(page, [q(2)]); await lab.until(page, () => document.querySelector('.adv-celebration')); await lab.wait(200); const c = await card(page); await lab.shot(page, 'adv-oldbadges'); lab.ok('badges earned long ago are not announced as new', !/badge|Star scholar|Resilience|discover/i.test(c || ''), c); quiet(lab, page);
}
export async function twoChildrenTwoSubjects(lab) {
  lab.ai.times.respFirst = 500; const fam = await lab.student({ students: [{ name: 'Mei Goh', level: 'P5', subject: 'both' }, { name: 'Jun Goh', level: 'P3', subject: 'science' }] }), page = await lab.page({ user: fam }); await lab.until(page, () => /Level 1/.test(document.getElementById('adventureNav').textContent));
  await send(page, [q(1), q(2), q(3)]); await poll(lab, () => lab.ai.log.some(x => x.kind === 'responses')); lab.note('switching while three are checked'); const how = await page.evaluate(() => [...document.querySelectorAll('#whoSwitch,#whoAmI,[title*="tudent"]')].filter(n => n.checkVisibility()).map(n => n.id + ':' + n.innerText)); lab.note(how); await page.evaluate(() => (document.getElementById('whoSwitch').checkVisibility() ? document.getElementById('whoSwitch') : document.getElementById('whoAmI')).click()); await lab.wait(2500); const all = (await games(lab)).filter(x => x.uid === fam.uid); lab.note('profiles', all.map(x => ({ xp: x.xp, completed: x.completed })), await page.evaluate(() => activeStudent().name), await nav(page)); await lab.shot(page, 'adv-second-child'); lab.ok('all three answers of the first child were counted', all.some(x => x.completed === 3), all.map(x => x.completed)); quiet(lab, page);
}
export async function theGameWhenTheServerRests(lab) {
  lab.ai.times.respFirst = 60; const kid = await lab.student({}), page = await lab.page({ user: kid }); await lab.until(page, () => /Level 1/.test(document.getElementById('adventureNav').textContent)); let bad = 503; lab.fn.studyBuddyGame = async b => { if (b.action === 'attempt') return { status: bad, json: { error: { code: 'x', message: 'Your work is saved. Reward checking is busy; try again in a moment.' } } }; return { status: 503, json: {} }; };
  await send(page, [q(1), q(2)]); await lab.wait(1500); lab.note(await page.evaluate(() => [document.getElementById('adventureRewardStatus').textContent, document.querySelector('.adv-notice')?.innerText])); await lab.shot(page, 'adv-busy'); delete lab.fn.studyBuddyGame;
  await lab.wait(8000); lab.note('left alone for 8 s', (await game(lab, kid.uid))?.xp ?? 0); await page.locator('.adv-notice button').first().click(); lab.ok('Try again brings both rewards', await poll(lab, async () => (await game(lab, kid.uid))?.completed === 2)); quiet(lab, page);
}
