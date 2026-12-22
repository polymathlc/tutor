/* ✦ The adventure, round two: what a child has earned is theirs, whoever is on screen. */
import { quiet, poll } from '../practice-help.mjs';
import { start, press, ended, marks } from '../help-marking.mjs';
const q = (n, x = {}) => ({ marked: true, verdict: 'correct', page: 1, question: 'There are ' + n * 24 + ' beads in ' + n + ' equal groups. How many in each group?', studentAnswer: '24 beads', ...x });
const games = async (lab, uid) => (await lab.db.collection('tutorGameProfiles').get()).docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.uid === uid);
const send = (page, items, sub = 'math') => page.evaluate(([i, s]) => StudyAdventure.marked(i, StudyAdventure.capture(s)), [items, sub]);
const up = (lab, page) => lab.until(page, () => /Level \d/.test(document.getElementById('adventureNav').textContent));
const verdict = lab => { const old = lab.ai.responses; lab.ai.responses = b => b.text?.format?.name === 'practice_verification' ? JSON.stringify({ relevant: true, confident: true, correct: JSON.parse(b.input[0].content[0].text).studentAnswer !== '23 beads' }) : old(b); };
export async function twoChildrenOneIPad(lab) {
  lab.ai.times.respFirst = 400; const fam = await lab.student({ students: [{ name: 'Mei Goh', level: 'P5', subject: 'both' }, { name: 'Jun Goh', level: 'P3', subject: 'science' }] }), page = await lab.page({ user: fam }); await up(lab, page);
  await send(page, [q(1), q(2), q(3)]); await poll(lab, () => lab.ai.log.some(x => x.kind === 'responses')); await page.evaluate(() => (document.getElementById('whoSwitch').checkVisibility() ? document.getElementById('whoSwitch') : document.getElementById('whoAmI')).click()); await lab.until(page, () => activeStudent().name === 'Jun Goh'); await lab.wait(1200);
  lab.ok('nothing is counted for the brother', !(await games(lab, fam.uid)).some(x => x.completed && x.completed > 1), (await games(lab, fam.uid)).map(x => x.completed)); await page.evaluate(() => (document.getElementById('whoSwitch').checkVisibility() ? document.getElementById('whoSwitch') : document.getElementById('whoAmI')).click()); await lab.until(page, () => activeStudent().name === 'Mei Goh');
  lab.ok('all three are counted once the sister is back', await poll(lab, async () => (await games(lab, fam.uid)).some(x => x.completed === 3), 15000), (await games(lab, fam.uid)).map(x => x.completed)); quiet(lab, page);
}
export async function afterTheDaysLimit(lab) {
  verdict(lab); lab.ai.times.respFirst = 60; const kid = await lab.student({}), page = await lab.page({ user: kid }); await up(lab, page); await send(page, [q(1)]); await poll(lab, async () => (await games(lab, kid.uid))[0]?.xp === 15); const ref = lab.db.collection('tutorGameProfiles').doc((await games(lab, kid.uid))[0].id);
  await ref.update({ 'daily.xp': 200 }); await send(page, [q(6, { studentAnswer: '23 beads', verdict: 'wrong' })]); lab.ok('past the limit an answer is still kept, for 0 XP', await poll(lab, async () => { const g = (await games(lab, kid.uid))[0]; return g.completed === 2 && g.xp === 15; }), (await games(lab, kid.uid))[0]);
  await ref.update({ daily: { day: '2020-01-01', xp: 200, quests: [] }, lastDay: '2020-01-01' }); await page.evaluate(i => StudyAdventure.practice(i, '24 beads', StudyAdventure.capture('math')), { ...q(6), id: 'w6' }); lab.ok('put right the next day, it earns its comeback', await poll(lab, async () => (await games(lab, kid.uid))[0].corrected === 1), (await games(lab, kid.uid))[0]);
  // Badges earned long ago, and the first read of the day is lost.
  await ref.update({ xp: 850, completed: 40, corrected: 12, bestStreak: 4 }); lab.offlineFns.add('studyBuddyGame'); await page.reload(); await lab.signIn(page); await lab.until(page, () => document.querySelector('.adv-notice')); lab.offlineFns.delete('studyBuddyGame');
  await send(page, [q(2)]); await lab.until(page, () => document.querySelector('.adv-celebration')); const c = await page.evaluate(() => document.querySelector('.adv-celebration').innerText); lab.ok('old badges are not announced as new', !/Star scholar|Resilience|explorer|Comeback|spark|unlocked/i.test(c), c); quiet(lab, page);
}
export async function aBlankIsNotAnAnswer(lab) {
  const row = (n, verdict, mk) => ({ continuation: false, number: n, page: 1, type: 'open', question: 'Question ' + n + ' asks something of its own about shape ' + n + '.', options: [], option: '', answer: '24 beads', explanation: '', studentAnswer: verdict ? 'my answer to ' + n : '', verdict, marks: mk, at: [200 + 100 * n, 600], feedback: '', tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: '' });
  marks(lab, () => JSON.stringify({ questions: [row('1', 'correct', '2/2'), row('2', '', '0/3'), row('3', '', '0/2')] })); const { page } = await start(lab, { pages: 1 }); await page.click('.markBlanksToggle input'); await press(page); await ended(lab, page);
  const asked = () => lab.ai.log.filter(x => x.kind === 'responses' && x.body.text?.format?.name === 'practice_verification').map(x => JSON.parse(x.body.input[0].content[0].text).studentAnswer); await poll(lab, () => asked().length); await lab.wait(1500); lab.ok('only the answer is checked for a reward', asked().length === 1 && !/blank/.test(asked().join()), asked()); quiet(lab, page);
}
