/* Round 3: whose mistakes, which question, and which page's words. */
import { start, press, ended, again, table, marks, Q, R, KEY, ink, shown, filed, book, until, quiet, sheet, door, openBook, btn, mistake } from '../mark2-help.mjs';
const PCT = { lo: 'P5.PCT.1.3', topic: 'Percentage' }, row = async (lab, uid) => (await lab.db.collection('studentProfiles').doc(uid).get()).data() || {};
const line = (page, sel) => page.evaluate(s => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' '), sel);
const home = async (lab, page) => { await page.click('#backBtn'); await lab.until(page, () => view === 'home'); };

/* 1 and 10. Mei presses ✅, and her brother taps the name while it runs. The teacher reads whose it is. */
export async function herMistakesStayHers(lab) {
  const d = door(); marks(lab, async p => { if (p > 1) await d; return R([Q(String(p), 'wrong', '0/2')]); });
  const fam = await lab.student({ students: [{ name: 'Mei Tan', level: 'P5', subject: 'math' }, { name: 'Jun Tan', level: 'P6', subject: 'math' }] }), { page } = await sheet(lab, fam, { pages: 2 });
  await page.evaluate(() => { window.__said = []; const t0 = toast; window.toast = toast = (m, n) => { window.__said.push(String(m)); return t0(m, n); }; });
  await press(page); await lab.until(page, () => marking.pages?.[1] === 'done'); await page.click('#whoAmI'); await lab.until(page, () => activeStudent().name === 'Jun Tan'); d.open(); await ended(lab, page);
  const b = await until(async () => { const x = await book(lab, fam.uid); return x.length === 2 && x; }); lab.ok('both are in the book as Mei’s', b && b.every(m => m.child === 'Mei Tan'), b && b.map(m => m.child));
  const said = await page.evaluate(() => window.__said.filter(t => /mistake book/.test(t))); lab.ok('Jun is not told they are his', said.length && said.every(t => /Mei Tan’s paper/.test(t) && !/your mistake book/.test(t)), said);
  const n = () => page.evaluate(() => myMistakes().length); lab.ok('his own book is empty', await lab.until(page, () => mistakes.length === 2) && await n() === 0, await n()); await page.click('#whoAmI'); lab.ok('…and hers has two', await lab.until(page, () => activeStudent().name === 'Mei Tan' && myMistakes().length === 2), await n());
  await until(async () => ((await row(lab, fam.uid)).tutorMistakes || []).length === 2); await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await T.click('#peopleBtn'); await T.locator('.peopleRow', { hasText: 'Mei' }).click(); await lab.until(T, () => document.querySelector('#personModal.open .mmRow'));
  lab.ok('the teacher reads whose mistake it is', /^Mei Tan/.test(await line(T, '#personBody .mmRow')), await line(T, '#personBody .mmRow')); await T.click('#personClose'); await T.click('#peopleMist'); await lab.until(T, () => document.querySelector('.mmTopic')); lab.ok('…in the class’s list too', await T.locator('.mmWho').first().innerText() === 'Mei Tan', await line(T, '.mmRow')); quiet(lab, page); quiet(lab, T);
}
/* 2. The topics of a Chinese paper. */
export async function aChineseTopicOpensOnItsOwn(lab) {
  table(lab, { 1: [Q('1', 'wrong', '0/2', { topic: '语文应用', question: '选出正确的汉语拼音。', answer: 'gāo xìng' }), Q('2', 'partial', '1/2', { y: 1, topic: '阅读理解', question: '小明为什么迟到？', answer: '因为下大雨。' })] });
  const kid = await lab.student({ subject: 'chinese' }), { page } = await sheet(lab, kid, { subject: 'chinese', name: '华文试卷二' }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid)).length === 2); await lab.until(page, () => !dirty && !savingNow); await home(lab, page);
  await page.click('#progressBtn'); await page.locator('#progressBody tr.repGroup', { hasText: '阅读理解' }).click(); await lab.until(page, () => document.querySelector('.lpBack.open')); const t = await line(page, '.lpBack.open');
  lab.ok('阅读理解 opens on its own mistake only', /1 mistake\b/.test(t) && /Q2/.test(t) && !/Q1/.test(t), t.slice(0, 400)); quiet(lab, page);
}
/* 3. The questions are on page 1, the shaded answers on page 2. */
export async function theAnswersOnTheAnswerSheet(lab) {
  const mc = (n, y) => Q(String(n), '', '0/1', { type: 'mcq', question: 'Question ' + n + ': which of these is right for number ' + n + '?', options: [1, 2, 3, 4].map(i => ({ label: String(i), text: 'thing ' + n + i })), option: '2', answer: 'thing ' + n + '2', y });
  const t = { 1: [1, 2, 3, 4].map(mc), 2: [1, 2, 3, 4].map((n, y) => Q(String(n), n === 4 ? '' : 'x', '0/1', { type: 'mcq', question: 'Answer sheet', verdict: '', option: '', answer: '', studentAnswer: n === 4 ? '' : n === 3 ? '(4)' : '(2)', y })) }; table(lab, t);
  const { kid, page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page); const want = '1:correct 1/1 | 2:correct 1/1 | 3:wrong 0/1 | 4:blank 0/1';
  lab.ok('four questions, each with its answer', await shown(page) === want, await shown(page)); lab.ok('only question 3 is a mistake', await until(async () => await filed(lab, kid.uid) === '3'), await filed(lab, kid.uid));
  t[2][3] = { ...t[2][3], studentAnswer: '(2)' }; await lab.write(page, 2, [[60, 600], [200, 605], [300, 600]]); await page.locator('#buddyFoot button', { hasText: 'Mark it again' }).click(); await page.locator('.markChoiceBtn', { hasText: 'Mark remaining' }).click(); await lab.until(page, () => marking.running); await ended(lab, page);
  lab.ok('the last one, shaded later, is marked too', await shown(page) === want.replace('4:blank 0/1', '4:correct 1/1'), await shown(page)); quiet(lab, page);
}
/* 4. A passage on page 1, its questions on page 2, and a marker that lists one of page 1's. */
export async function theMarkerHasThePassage(lab) {
  const said = {}; const kid = await lab.student({ subject: 'english' }); table(lab, { 1: [Q('1', 'correct', '1/1', { question: 'Name the pet that Mei Ling kept at home.' })], 2: [Q('1', 'wrong', '0/1', { question: 'Name the pet that Mei Ling kept at home.' }), Q('2', 'correct', '1/1', { question: 'Why did Mei Ling open the window?' })], 3: [Q('3', 'correct', '1/1', { question: 'Fill in the blank with the right word.' })] });
  const chat = lab.ai.chat; lab.ai.chat = (b, e) => { const u = JSON.stringify(b.messages.find(m => m.role === 'user')?.content || ''), n = /picture is page (\d)/.exec(u); if (n) said[n[1]] = u; return chat(b, e); };
  const { page } = await sheet(lab, kid, { subject: 'english', pages: 3, pdf: await lab.pdf(['<p>Read the passage. Mei Ling kept a ZEBRAFISH in a jar.</p><p>1. Name the pet that Mei Ling kept at home.</p>', '<p>2. Why did Mei Ling open the window?</p>', '<p>3. Fill in the blank with the right word. She ___ to school.</p>']) }); await press(page); await ended(lab, page);
  lab.ok('page 2 is marked with the passage in hand', /ZEBRAFISH/.test(said[2]), said[2]); lab.ok('pages with no need of it go alone', !/REFERENCE ONLY/.test(said[1] + said[3]), said[3]); lab.ok('the question listed from the passage’s page is not there twice', await shown(page) === '1:correct 1/1 | 2:correct 1/1 | 3:correct 1/1', await shown(page)); quiet(lab, page);
}
/* 5. Two of three pages are marked when the tab is thrown away, or another paper is opened. */
const cut = how => async lab => {
  marks(lab, async p => { if (p > 2) await new Promise(() => {}); return R([Q(String(p), 'correct', '1/1')]); }); const { kid, id, page } = await start(lab, { pages: 3 }); const two = how === 'left' && await lab.worksheet(kid, { name: 'Second', pageCount: 1, body: { annotations: [], hints: [], chat: [], marking: { items: [] }, key: KEY } });
  await press(page); await lab.until(page, () => marking.pages?.[1] === 'done' && marking.pages?.[2] === 'done');
  if (two) { await home(lab, page); await page.evaluate(() => loadWorksheets(true)); await lab.openWs(page, two); await home(lab, page); }
  else { lab.ok('what is marked is saved while the rest is read', await until(async () => (await lab.saved(id)).body.marking.items.length === 2, 25000)); await page.reload({ waitUntil: 'load' }); await lab.signIn(page); }
  await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); lab.ok('the two marked pages are still marked', await shown(page) === '1:correct 1/1 | 2:correct 1/1', await shown(page));
  lab.ok('…page 3 is offered, and there is no score for the card yet', await page.evaluate(() => marking.unread.join()) === '3' && !(await lab.saved(id)).score?.attempted, (await lab.saved(id)).score); quiet(lab, page);
};
export const aReloadKeepsTheMarkedPages = cut('reload');
export const anotherPaperKeepsTheMarkedPages = cut('left');
/* 6. "Correct.", no verdict at all, and handwriting nobody can read. */
export async function noAnswerVanishes(lab) {
  table(lab, { 1: [Q('1', 'Correct.', '1/1'), Q('2', 'x', '0/2', { y: 1, verdict: '' }), Q('3', 'almost', '1/2', { y: 2 }), Q('4', 'x', '0/2', { y: 3, verdict: '', studentAnswer: 'unclear' })] });
  const { kid, id, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); const t = await line(page, '#markSummary');
  lab.ok('each has its verdict', await shown(page) === '1:correct 1/1 | 2:wrong 0/2 | 3:partial 1/2 | 4: 0/2', await shown(page)); lab.ok('the marks and the count are of the same three', /2 \/ 5 marks/.test(t) && /1 out of 3 right/.test(t), t); lab.ok('the fourth is said to be not read, on the panel and its card', /1 answer could not be read/.test(t) && /Could not be read/.test(await page.locator('#markList .ansCard').nth(3).innerText()), t);
  await until(async () => (await lab.saved(id)).score?.attempted); lab.ok('it is no mistake', await filed(lab, kid.uid) === '2,3', await filed(lab, kid.uid)); lab.ok('it is left for next time', await page.evaluate(() => markRemainingCount().blank) === 1);
  await page.evaluate(() => openReport()); lab.ok('the report says so too', /could not be read/i.test(await line(page, '#reportBody'))); quiet(lab, page);
}
/* 7 and 8. Two halves of a paper, then the exam box: the teacher's numbers follow. */
export async function theTeachersNumbersFollow(lab) {
  const t = { 1: [Q('1', 'correct', '2/2', PCT), Q('2', 'wrong', '0/2', { y: 1, ...PCT }), Q('3', '', '0/2', { y: 2, ...PCT }), Q('4', '', '0/2', { y: 3, ...PCT })] }; table(lab, t); const { kid, id, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page);
  t[1] = [t[1][0], t[1][1], Q('3', 'partial', '1/2', { y: 2, ...PCT }), t[1][3]]; await again(lab, page, 'Mark remaining'); await page.evaluate(() => usageFlush());
  const u = await until(async () => { const x = (await row(lab, kid.uid)).tutorUsage; return x?.partial && x; }) || {}; lab.ok('4 questions, 1 blank, 3 marks of 6', u.questions === 4 && u.blank === 1 && u.awarded === 3 && u.total === 6, u);
  const los = async () => JSON.stringify((await row(lab, kid.uid)).tutorLos?.[id]?.r || ''); await until(async () => /4=-/.test(await los())); await page.click('.markBlanksToggle input'); lab.ok('the objective table counts the blank as wrong at once', await until(async () => /4=0\/2/.test(await los())), await los()); quiet(lab, page);
}
/* 9 and 12. One paper done again, and a topic that is on two papers. */
export async function doingItAgainKeepsTheLastGo(lab) {
  table(lab, { 1: [Q('1', 'wrong', '0/2', PCT), Q('2', 'correct', '1/1', { y: 1, ...PCT })] }); const { kid, id, page } = await start(lab, { pages: 1 }); page.on('dialog', d => d.accept().catch(() => {})); await press(page); await ended(lab, page); await until(async () => (await lab.saved(id)).score?.attempted === 2);
  const goAgain = async () => { await page.locator('#buddyFoot button', { hasText: 'Practise again' }).click(); await lab.until(page, () => !marking.items.length && !dirty && !savingNow); }; await goAgain();
  const s = await lab.saved(id); lab.ok('the paper is blank, and keeps the numbers of the last go', !s.body.marking.items.length && s.score?.attempted === 2 && s.diagnostic?.rows?.length === 1, [s.score, s.diagnostic]);
  await page.reload({ waitUntil: 'load' }); await lab.signIn(page); await lab.openWs(page, id); await lab.write(page, 1); await lab.until(page, () => !dirty && !savingNow); lab.ok('…opened again and written on too', (await lab.saved(id)).diagnostic?.rows?.length === 1);
  table(lab, { 1: [Q('1', 'correct', '1/1', { lo: 'P5.PCT.1.4', topic: 'Percentage' })] }); const b = await lab.worksheet(kid, { name: 'Second', pageCount: 1, body: { annotations: [ink(1)], hints: [], chat: [], marking: { items: [] }, key: KEY } }); await home(lab, page); await page.evaluate(() => loadWorksheets(true)); lab.ok('its card says which go that is', /Last go/.test(await line(page, '.chipScore')), await line(page, '.chipScore'));
  await lab.openWs(page, b); await page.evaluate(() => openBuddy('marking')); await press(page); await ended(lab, page); await lab.until(page, () => !dirty && !savingNow); await home(lab, page); await page.click('#progressBtn'); await lab.until(page, () => document.querySelector('#progressBody .repGroup'));
  const g = await line(page, '#progressBody .repGroup'); lab.ok('the topic is on 2 papers, 2 marks of 4, and is named once', /^Percentage(?!: ).* 2 4 2 50%/.test(g), g); quiet(lab, page);
}
/* 11, 13 and 14. Practising: what was shown goes to the back, what was not marked is not wrong, and the last one sorted is good news. */
export async function practiceCountsFairly(lab) {
  const kid = await lab.student(); for (let i = 0; i < 2; i++) await mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i, question: 'Case ' + i + ': 72 beads in 3 groups?', tag: 'concept-gap' }); let mute = false; const old = lab.ai.chat; lab.ai.chat = async (b, e) => { if (!String(b.messages[0].content).includes('marking one question a student has come back to')) return old(b, e); return mute ? '{"verdict":"","feedback":""}' : '{"verdict":"Correct.","feedback":"Yes."}'; };
  const page = await lab.page({ user: kid }); await openBook(lab, page, 2); await page.evaluate(() => qpOpen(false)); await page.fill('#qpOwn', '1'); await page.click('#qpGo'); const a = await page.evaluate(() => pracCurrent().id); await btn(page, 'Show me the answer', '#pracFoot').click(); lab.ok('a question that was shown is stamped as practised', await page.evaluate(i => !!qpSeen()[i], a)); await btn(page, 'Stop', '#pracFoot').click();
  await btn(page, 'Practise all', '#mistTools').click(); for (const w of ['Next question', 'Finish']) { mute = w === 'Finish'; await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed, null, 60000); await page.evaluate(() => document.querySelector('.adv-celebration')?.remove()); if (w !== 'Finish') lab.ok('“Correct.” is right, and nothing is “not understood yet”', await page.evaluate(() => prac.result.verdict === 'correct' && !document.querySelector('#pracBody .gapBox')), await line(page, '#pracBody')); await btn(page, w, '#pracFoot').click(); }
  const t = await line(page, '#pracBody'); lab.ok('1 of 1 right, and one not marked', /1 of 1 right/.test(t) && /One you got right comes back on \d+ \w{3}\./.test(t) && /One is under “Still to redo”/.test(t) && /1 could not be marked/.test(t), t); await btn(page, 'Done', '#pracFoot').click(); mute = false;
  const right = async (...words) => { await btn(page, 'Practise all', '#mistTools').click(); for (const w of words) { await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed, null, 60000); await page.evaluate(() => document.querySelector('.adv-celebration')?.remove()); await btn(page, w, '#pracFoot').click(); } const said = await line(page, '#pracBody'); await btn(page, 'Done', '#pracFoot').click(); return said; };
  await right('Finish'); lab.ok('all right once: nothing to redo today, and the day they come back', await lab.until(page, () => /Nothing to redo today/.test(document.getElementById('mistList').innerText) && /2 questions you got right once come back, the first on \d+ \w{3}/.test(document.getElementById('mistList').innerText)), await line(page, '#mistList'));
  await btn(page, 'See the ones coming back', '#mistList').click(); lab.ok('…with the way to them', await lab.until(page, () => document.querySelectorAll('#mistList .mistCard .mistTurn').length === 2), await line(page, '#mistList')); await btn(page, 'Still to redo', '#mistFilters').click();
  // Two weeks later: right again, both of them.
  lab.ok('both are kept as right once', await until(async () => (await book(lab, kid.uid)).every(m => m.run === 1 && !m.cleared)), (await book(lab, kid.uid)).map(m => [m.id, m.run, m.cleared]));
  for (const m of await book(lab, kid.uid)) await lab.db.collection('users').doc(kid.uid).collection('mistakes').doc(m.id).update({ due: Date.now() - 60000 }); await page.evaluate(() => loadMistakes(true)); await lab.until(page, () => document.querySelectorAll('#mistList .mistCard').length === 2);
  const out = await right('Next question', 'Finish'); lab.ok('the last page says that both are out', /2 were right for the second time, so they have left your mistakes/.test(out), out); lab.ok('all sorted is good news', await lab.until(page, () => /Every mistake is sorted/.test(document.getElementById('mistList').innerText)), await line(page, '#mistList'));
  await btn(page, 'See the ones you sorted', '#mistList').click(); lab.ok('…with the way to them', await lab.until(page, () => document.querySelectorAll('#mistList .mistCard').length === 2)); quiet(lab, page);
}
