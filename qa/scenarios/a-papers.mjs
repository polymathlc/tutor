/* Six Singapore papers on one account, each figure on every screen added up by hand here and compared. */
import { press, choose, ended, table, Q, KEY, ink, quiet, until, shown } from '../mark2-help.mjs';
const n2 = x => String(Math.round(x * 100) / 100);
// what is replied, and what it must come to
const X = (number, verdict, marks, want, more = {}) => ({ row: Q(number, verdict, marks, more), want });
const mcq = (n, said, right, y, more = {}) => ({ type: 'mcq', options: [1, 2, 3, 4].map(i => ({ label: String(i), text: 'choice ' + i + ' of ' + n })), option: String(right), answer: 'choice ' + right + ' of ' + n, studentAnswer: said ? '(' + said + ')' : '', y, ...more });
const M = 'math', PCT = { lo: 'P5.PCT.1.3', topic: 'Percentage' }, FR = { lo: 'P5.FR.2.6', topic: 'Fractions: Four Operations' }, RAT = { lo: 'P5.RAT.1.3', topic: 'Ratio' };
const W = { lo: 'wat-change', topic: 'Water' }, E = { lo: 'wat-evap', topic: 'Water' };
const PAPERS = [
  { name: 'Maths Paper 1', subject: M, pages: { 1: [
    X('1', 'correct', '1/1', 'correct 1 1', mcq('1', 3, 3, 0, PCT)), X('2', 'wrong', '0/1', 'wrong 0 1', mcq('2', 2, 4, 1, PCT)), X('3', '', '0/2', 'blank 0 2', mcq('3', 0, 1, 2, FR)), X('4', 'correct', '2/2', 'correct 2 2', mcq('4', 1, 1, 3, FR))],
    2: [X('16', 'correct', '2/2', 'correct 2 2', { answer: '36 cm', ...FR }), X('17', 'partial', '1/2', 'partial 1 2', { y: 1, answer: '45 min', studentAnswer: '45', ...RAT }), X('18(a)', 'correct', '1/1', 'correct 1 1', { y: 2, ...RAT }), X('18(b)', '', '0/1', 'blank 0 1', { y: 3, ...RAT })] } },
  { name: 'Maths Paper 2', subject: M, pages: { 1: [X('6', 'partial', '2/3', 'partial 2 3', FR), X('7', 'partial', '1.5/3', 'partial 1.5 3', { y: 2, ...FR })],
    2: [X('8(a)', 'correct', '2/2', 'correct 2 2', PCT), X('8(b)', 'partial', '½/2', 'partial 0.5 2', { y: 1, ...PCT }), X('8(c)', 'wrong', '0/1', 'wrong 0 1', { y: 2, ...PCT })],
    3: [X('9', 'correct', '5/5', 'correct 5 5', RAT), X('10', 'wrong', '0/4', 'wrong 0 4', { y: 3, ...RAT })] } },
  { name: 'Science Booklets', subject: 'science', pages: { 1: [X('1', 'correct', '2/2', 'correct 2 2', mcq('1', 2, 2, 0, W)), X('2', 'wrong', '0/2', 'wrong 0 2', mcq('2', 1, 4, 1, E)), X('3', 'correct', '2/2', 'correct 2 2', mcq('3', 4, 4, 2, E))],
    2: [X('29(a)', 'partial', '1/2', 'partial 1 2', W), X('29(b)', 'wrong', '0/2', 'wrong 0 2', { y: 1, ...E }), X('30', '', '0/3', 'blank 0 3', { y: 4, ...W })] } },
  { name: 'English Paper 2', subject: 'english', pages: { 1: [X('1', 'correct', '1/1', 'correct 1 1', { topic: 'Grammar' }), X('2', 'wrong', '0/1', 'wrong 0 1', { y: 1, topic: 'Grammar' }), X('3', 'correct', '1/1', 'correct 1 1', { y: 2, topic: 'Vocabulary' })], 2: [X('71', 'partial', '1/2', 'partial 1 2', { topic: 'Comprehension' }), X('72', 'correct', '2/2', 'correct 2 2', { y: 2, topic: 'Comprehension' })] } },
  { name: '华文试卷二', subject: 'chinese', pages: { 1: [X('一、1', 'correct', '2/2', 'correct 2 2', { topic: '语文应用', question: '选出正确的词语填在括号里。', answer: '高兴' }), X('一、2', '错误', '0/2', 'wrong 0 2', { y: 1, topic: '语文应用', question: '选出正确的汉语拼音。', answer: 'gāo xìng' }), X('第3题', '部分正确', '1/2分', 'partial 1 2', { y: 2, topic: '阅读理解', question: '小明为什么迟到？', answer: '因为下大雨。' })] } },
  { name: 'No marks printed', subject: M, pages: { 1: [X('1', 'correct', '1/1', 'correct 1 1', PCT), X('2', 'wrong', '0/1', 'wrong 0 1', { y: 1, ...PCT }), X('3', 'correct', '3/3', 'correct 3 3', { y: 2, ...FR })] } }];
const sum = p => { const t = { correct: 0, partial: 0, wrong: 0, blank: 0, got: 0, att: 0, left: 0, n: 0 }; for (const x of Object.values(p.pages).flat()) { const [v, g, m] = x.want.split(' '); t[v]++; t.n++; if (v === 'blank') t.left += +m; else { t.got += +g; t.att += +m; } } return t; };
const add = list => list.reduce((a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; return a; }, {});
const run = (who, subs) => async lab => {
  await lab.teacher(); const kid = await lab.student({ name: 'Caius Tan', subject: who }), mine = PAPERS.filter(p => subs.includes(p.subject));
  const page = await lab.page({ user: kid, size: 'laptop' }), ids = [];
  for (const [i, p] of mine.entries()) {
    const np = Object.keys(p.pages).length, t = sum(p);
    table(lab, Object.fromEntries(Object.entries(p.pages).map(([k, v]) => [k, v.map(x => x.row)])));
    const id = await lab.worksheet(kid, { name: p.name, subject: p.subject, level: 'P5', pageCount: np, body: { annotations: Array.from({ length: np }, (_, k) => ink(k + 1)), hints: [], chat: [], marking: { items: [] }, key: KEY } }); ids.push(id);
    await page.evaluate(() => loadWorksheets(true)); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await press(page); lab.ok(p.name + ': marked', await ended(lab, page));
    const s = await page.evaluate(() => { const T = q => (document.querySelector(q)?.innerText || '').replace(/\s+/g, ' '); return { line: T('#markSummary .scoreLine'), tally: T('#markSummary .tally'), cards: [...document.querySelectorAll('#markList .ansCard')].map(c => (c.querySelector('.ansNum')?.innerText || '') + ' ' + c.querySelector('.verdict').innerText + ' ' + (c.querySelector('.ansMarks')?.innerText || '')), pins: [...document.querySelectorAll('.markPin')].map(x => x.innerText.trim()).join() }; });
    lab.ok(p.name + ': the panel’s marks', s.line.startsWith(n2(t.got) + ' / ' + n2(t.att) + ' marks') && (!t.left || s.line.includes(n2(t.left) + ' more mark')), [s.line, t]);
    lab.ok(p.name + ': the counts', s.tally.replace(/ /g, '') === (t.correct + '✅right' + t.partial + '🟡nearly' + t.wrong + '❌toredo' + (t.blank ? t.blank + '○blank' : '')), [s.tally, t]); lab.note(s.cards.join(' | '), 'PINS', s.pins);
    await page.click('.markTools .btnPrimary'); await lab.until(page, () => document.querySelector('#reportModal.open .repTotal'));
    const r = await page.evaluate(() => ({ big: document.querySelector('.repBig').innerText, sub: document.querySelector('.repBigSub').innerText, counts: document.querySelector('.repCounts').innerText.replace(/\s+/g, ' '), totals: [...document.querySelectorAll('#reportBody .repTotal')].map(x => x.innerText.replace(/\s+/g, ' ')), rows: [...document.querySelectorAll('#reportBody table:not(.diagTable) .repRow')].map(x => [x.querySelector('.repMarks').innerText, x.querySelector('.repVerdict').innerText].join(' ')), text: reportAsText(), diag: [...document.querySelectorAll('#reportBody .diagTable .repGroup')].map(x => [...x.cells].map(c => c.innerText.replace(/\s+/g, ' ')).join(' ; ')) }));
    lab.ok(p.name + ': the report’s marks', r.big === n2(t.got) + ' / ' + n2(t.att) && r.sub.includes(Math.round(t.got / t.att * 100) + '%'), [r.big, r.sub]);
    lab.ok(p.name + ': the report’s total', r.totals.at(-1).includes(n2(t.got) + '/' + n2(t.att + t.left)), r.totals); lab.ok(p.name + ': a row a question', r.rows.length === t.n, r.rows); lab.note(r.diag.join(' || ')); if (!i) { lab.note(r.text); await lab.shot(page, 'report'); await page.emulateMedia({ media: 'print' }); await lab.shot(page, 'report-print', { full: true }); await page.emulateMedia({ media: 'screen' }); }
    await page.evaluate(() => closeReport());
    await page.evaluate(() => openSheetLoReport()); await lab.wait(400); if (!i) await lab.shot(page, 'objective-report'); lab.note('OBJ', (await page.evaluate(() => (document.querySelector('.lpBack.open')?.innerText || '').replace(/\s+/g, ' ').slice(0, 900)))); await page.evaluate(() => LoPractice.close?.());
    const d = await until(async () => { const x = await lab.saved(id); return x.score?.attempted && x; }); const ds = d.diagnostic.rows.reduce((a, x) => ({ got: a.got + x.got, att: a.att + x.att, tot: a.tot + x.tot, q: a.q + x.q }), { got: 0, att: 0, tot: 0, q: 0 });
    lab.ok(p.name + ': what is saved', d.score.correct === t.correct && d.score.attempted === t.correct + t.partial + t.wrong && ds.got === t.got && ds.att === t.att && ds.tot === t.att + t.left && ds.q === t.n, [d.score, ds]);
    await page.click('#backBtn'); await lab.until(page, () => view === 'home');
    const chip = await page.evaluate(n => [...document.querySelectorAll('.wsCard')].filter(c => c.querySelector('h3').textContent === n).map(c => c.querySelector('.chipScore')?.textContent), p.name); lab.ok(p.name + ': the card', chip.length && chip.every(c => c === '✅ ' + t.correct + '/' + (t.correct + t.partial + t.wrong)), chip);
  }
  await lab.shot(page, 'shelf'); await page.click('#progressBtn'); await lab.until(page, () => document.querySelector('#progressModal.open .repTotal'));
  for (const [sub, label] of [['math', 'Maths|Math'], ['science', 'Science'], ['english', 'English'], ['chinese', 'Chinese']].filter(x => subs.includes(x[0]))) {
    const t = add(PAPERS.filter(p => p.subject === sub).map(sum)); if (subs.length > 1) await page.locator('.progChip').filter({ hasText: new RegExp('^(' + label + ')') }).click();
    const tot = await page.evaluate(() => [...document.querySelector('#progressBody .repTotal').cells].map(c => c.innerText.replace(/\s+/g, ' ')).join(' ; ')); const g = await page.evaluate(() => [...document.querySelectorAll('#progressBody .diagTable .repGroup, #progressBody .diagTable .repObjRow')].map(x => [...x.cells].map(c => c.innerText.replace(/\s+/g, ' ')).join(' ; ')));
    lab.ok('My progress, ' + sub, tot.includes('; ' + n2(t.att + t.left) + ' ; ' + n2(t.got) + ' ; ' + Math.round(t.got / t.att * 100) + '%'), [tot, t]); lab.note(g.join(' || ')); if (sub === 'math') { await lab.shot(page, 'progress'); lab.note('LM', await page.evaluate(() => (document.querySelector('.lmHost')?.innerText || '').replace(/\s+/g, ' ').slice(0, 1500))); }
  }
  await page.evaluate(() => closeProgress()); await page.click('#mistakesBtn'); await lab.until(page, () => view === 'mistake' && mistakes.length);
  for (const sub of subs) { const t = add(PAPERS.filter(p => p.subject === sub).map(sum)); await page.evaluate(s => { lotSubject = s; mistSubject = s; renderMistakes(); }, sub); const x = await page.evaluate(() => document.querySelector('#lotHost').innerText.replace(/\s+/g, ' ')); lab.ok('the tracker, ' + sub, x.includes(Math.round(t.got / t.att * 100) + '%'), x.slice(0, 500)); if (sub === 'math') { await lab.shot(page, 'tracker'); lab.note(x.slice(0, 900)); } }
  const all = add(mine.map(sum)); lab.note('BY HAND', all); await page.evaluate(() => { mistSubject = 'all'; renderMistakes(); });
  lab.note('BOOK', await page.evaluate(() => mistakes.map(m => m.docName + ' ' + m.number + ' ' + (m.skipped ? 'skipped' : m.verdict) + ' ' + m.marks).sort().join(' | ')));
  await page.evaluate(async () => { await usageFlush(); }); await lab.wait(800);
  const row = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data(), u = row.tutorUsage; lab.note('USAGE', u); lab.ok('the teacher’s counters', u.questions === all.n && u.correct === all.correct && u.partial === all.partial && u.wrong === all.wrong && u.blank === all.blank && u.awarded === all.got, [u, all]);
  lab.note('LOS', JSON.stringify(row.tutorLos).slice(0, 1500)); lab.note('MIRROR', (row.tutorMistakes || []).length, row.tutorMistakeCount);
  const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await T.click('#peopleBtn'); await lab.until(T, () => document.querySelector('.peopleRow')); await lab.shot(T, 'people'); await T.locator('.peopleRow', { hasText: 'Caius' }).click(); await lab.until(T, () => document.querySelector('#personModal.open')); lab.note('TEACHER', await T.evaluate(() => document.getElementById('personBody').innerText.replace(/\s+/g, ' ').slice(0, 1200))); await lab.shot(T, 'person'); quiet(lab, page); quiet(lab, T);
};
export const mathsAndScienceAgree = run('both', ['math', 'science']);
export const englishAgrees = run('english', ['english']);
export const chineseAgrees = run('chinese', ['chinese']);
mathsAndScienceAgree.limit = 300000;
