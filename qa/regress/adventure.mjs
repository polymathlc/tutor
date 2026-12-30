/* ✦ Rewards: earned once, never thrown away; levels, companions and the league. */
import { quiet, mistake, openBook, btn, marks, poll } from '../practice-help.mjs';
const game = async (lab, uid) => (await lab.db.collection('tutorGameProfiles').get()).docs.map(d => ({ id: d.id, ...d.data() })).find(d => d.uid === uid);
const six = [1, 2, 3, 4].map(n => ({ marked: true, verdict: 'correct', page: 1, question: 'There are ' + n * 24 + ' beads in ' + n + ' groups. How many in each?', studentAnswer: '24 beads' }));
export async function theOtherSubjectKeepsTheRewards(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await lab.until(page, () => document.getElementById('adventureSubject').options.length === 2); lab.ai.times.respFirst = 600;
  await page.evaluate(q => StudyAdventure.marked(q, StudyAdventure.capture('math')), six); await poll(lab, () => lab.ai.log.some(x => x.kind === 'responses')); await page.selectOption('#adventureSubject', 'science');
  lab.ok('every answer is still rewarded', await poll(lab, async () => (await game(lab, kid.uid))?.completed === 4), (await game(lab, kid.uid))?.completed);
  lab.ok('one day is "1 day"', await lab.until(page, () => /1\s*day of discovery/.test(document.querySelector('.adv-rhythm-count')?.textContent || '')), await lab.text(page, '.adv-rhythm-count')); quiet(lab, page);
}
export async function aDrawnAnswerIsCheckedWithItsInk(lab) {
  const kid = await lab.student(); await mistake(lab, kid.uid, { id: 'mp', question: 'Circle the triangle with a right angle in the figure.', pic: '<b>9.</b> Circle the triangle with a right angle.<br><svg width=500 height=150><polygon points="20,130 20,20 160,130" fill="none" stroke="#000"/></svg>' }); marks(lab, 50);
  let sent = null; lab.fn.studyBuddyGame = async body => { if (body.action === 'attempt') sent = body; return { status: 503, json: {} }; };
  const page = await lab.page({ user: kid }); await openBook(lab, page, 1); await btn(page, 'Practise all', '#mistTools').click(); await lab.until(page, () => document.querySelector('#pracBody .pdInk')?.getBoundingClientRect().height > 60); const b = await page.locator('#pracBody .pdWrap:not(.pdPad) .pdInk').boundingBox();
  await page.mouse.move(b.x + 20, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 160, b.y + 120, { steps: 8 }); await page.mouse.up(); await btn(page, 'Check my answer', '#pracFoot').click(); await poll(lab, () => sent);
  lab.ok('the check is told the answer is drawn', /drawn on the attached picture/i.test(sent?.answer || ''), sent?.answer);
  const ink = sent?.questionImage && await page.evaluate(async src => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0, k = 0; for (let i = 0; i < d.length; i += 4) { if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 90) n++; if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) k++; } return [n, k]; }, sent.questionImage);
  lab.ok('…and gets the coloured strokes on the printed question', ink && ink[0] > 60 && ink[1] > 60, ink); quiet(lab, page);
}
export async function levelsCompanionsAndTheLeague(lab) {
  const kid = await lab.student({ level: 'P5', subject: 'math' }), page = await lab.page({ user: kid }); await lab.until(page, () => /Level 1/.test(document.getElementById('adventureNav').textContent));
  await page.evaluate(q => StudyAdventure.marked(q, StudyAdventure.capture('math')), six.slice(0, 1)); const g = await poll(lab, () => game(lab, kid.uid)); await poll(lab, async () => (await game(lab, kid.uid)).xp > 0);
  const ref = lab.db.collection('tutorGameProfiles').doc(g.id), refresh = () => page.evaluate(() => StudyAdventure.refresh()), pick = n => page.locator('.adv-companion-card', { hasText: n }).locator('button');
  await ref.update({ xp: 392 }); await refresh(); await page.click('#adventureNav'); lab.ok('level 2: Pip is still locked', await pick('Pip').isDisabled());
  await page.click('.adv-close'); await page.evaluate(q => StudyAdventure.marked(q, StudyAdventure.capture('math')), six.slice(1, 2)); lab.ok('ten more points make level 3', await lab.until(page, () => /Level 3/.test(document.getElementById('adventureNav').textContent)));
  await page.evaluate(() => document.querySelector('.adv-celebration')?.remove()); await page.click('#adventureNav'); await pick('Pip').click(); lab.ok('Pip can be chosen', await poll(lab, async () => (await game(lab, kid.uid)).companion === 'pip')); lab.ok('Nova is not open yet', await pick('Nova').isDisabled());
  await ref.update({ xp: 800 }); await refresh(); lab.ok('level 5 opens Nova', await lab.until(page, () => [...document.querySelectorAll('.adv-companion-card')].some(c => /Nova/.test(c.textContent) && !c.querySelector('button').disabled))); await page.click('.adv-close');
  // The league: only after the teacher says so.
  await page.evaluate(() => StudyAdventure.open('leaderboard')); lab.ok('the league is shut until the teacher approves', await page.locator('.adv-switch').isDisabled());
  const t = await lab.teacher(), desk = await lab.page({ user: t, size: 'laptop' }); await desk.evaluate(async uid => { const host = document.createElement('div'); host.id = 'qaHost'; host.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#fff'; document.body.append(host); StudyAdventure.teacherControls({ id: uid, learners: [{ name: 'Caius Tan', level: 'P5', subject: 'math' }] }, host); }, kid.uid);
  await desk.locator('#qaHost button', { hasText: 'Approve' }).click(); lab.ok('approved', await lab.until(desk, () => /✓ Approved/.test(document.getElementById('qaHost').textContent)), await lab.text(desk, '#qaHost'));
  await refresh(); await lab.until(page, () => !document.querySelector('.adv-switch').disabled); await page.click('.adv-switch'); lab.ok('the pupil can join', await poll(lab, async () => (await game(lab, kid.uid)).optIn === true));
  await page.click('.adv-close'); await page.evaluate(q => StudyAdventure.marked(q, StudyAdventure.capture('math')), six.slice(2, 3)); await page.evaluate(() => StudyAdventure.open('leaderboard')); lab.ok('and is on the board under a nickname', await lab.until(page, () => /\(you\)|You/.test(document.querySelector('.adv-rank-list-full')?.textContent || '')) && !/Caius/.test(await lab.text(page, '.adv-league-body')), await lab.text(page, '.adv-league-body')); quiet(lab, page); quiet(lab, desk);
}
