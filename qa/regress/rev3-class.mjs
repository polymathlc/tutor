/* After the third round was joined: an answer sheet read before its questions, an answer on the page after its question, and a paper renamed while it is checked. */
import { press, choose, ended, table, marks, Q, R, KEY, shown, filed, until, quiet, sheet } from '../mark2-help.mjs';
import { open, reach } from '../help-teacher.mjs';
import { clean } from '../class-help.mjs';
import { on } from '../saving-help.mjs';
const doc = async (lab, c, id) => (await lab.db.collection(c).doc(id).get()).data() || {};
const usage = async (lab, page, uid, ok) => { await page.evaluate(() => usageFlush()); return await until(async () => { const u = (await doc(lab, 'studentProfiles', uid)).tutorUsage; return u && ok(u) && u; }) || (await doc(lab, 'studentProfiles', uid)).tutorUsage; };

/* The page with the questions cannot be read; its answer sheet can, and the paper's key marks it. */
export async function theAnswerSheetCameFirst(lab) {
  const kid = await lab.student(), key = { ...KEY, rows: [1, 2, 3].map(n => ({ number: String(n), answer: '(3)', working: '' })) }; let down = true;
  const mc = n => Q(String(n), '', '0/1', { y: n, type: 'mcq', question: 'Question ' + n + ': which of these is right for number ' + n + '?', options: [1, 2, 3, 4].map(i => ({ label: String(i), text: 'thing ' + n + i })), answer: '' });
  const oval = (n, said) => Q(String(n), !said ? '' : said === 3 ? 'correct' : 'wrong', said === 3 ? '1/1' : '0/1', { y: n, type: 'mcq', question: 'Answer sheet', option: '3', answer: said ? '(3)' : '', studentAnswer: said ? '(' + said + ')' : '', keyed: true });
  marks(lab, p => { if (p === 1 && down) throw lab.ai.fail(500, {}); return R(p === 1 ? [1, 2, 3].map(mc) : [oval(1, 3), oval(2, 1), oval(3, 0)]); });
  const id = await lab.worksheet(kid, { name: 'Paper 1', subject: 'math', level: 'P5', pageCount: 2, body: { annotations: [{ id: 'i1', page: 2, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y: 200 }, { x: 200, y: 208 }] }], hints: [], chat: [], marking: { items: [] }, key } });
  const page = await lab.page({ user: kid }); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await press(page); await ended(lab, page, 100000);
  lab.ok('(page 1 was not read, its answers were)', await page.evaluate(() => marking.unread.join()) === '1' && await shown(page) === '1:correct 1/1 | 2:wrong 0/1 | 3:blank 0/1', await shown(page));
  lab.ok('no mistake is filed without its question', await filed(lab, kid.uid) === '', await filed(lab, kid.uid));
  const a = await usage(lab, page, kid.uid, u => u.questions === 3); lab.ok('the teacher counts three questions', a && a.questions === 3 && a.correct === 1 && a.wrong === 1, a);
  down = false; await choose(page, 'Mark remaining'); await lab.until(page, () => marking.running); await ended(lab, page);
  lab.ok('three questions, each once', await shown(page) === '1:correct 1/1 | 2:wrong 0/1 | 3:blank 0/1' && await page.evaluate(() => marking.items.every(i => i.page === 1 && i.options.length === 4)), await shown(page));
  lab.ok('question 2 is in the book, once', await until(async () => await filed(lab, kid.uid) === '2'), await filed(lab, kid.uid));
  await page.evaluate(() => usageFlush()); await lab.wait(1500); const b = (await doc(lab, 'studentProfiles', kid.uid)).tutorUsage; lab.ok('…and the teacher still counts three', b.questions === 3 && b.correct === 1 && b.wrong === 1 && b.blank === 1, b); quiet(lab, page);
}
theAnswerSheetCameFirst.limit = 200000;

/* Question 2 is printed under the passage; its lines, and the answer, are on the next page. */
export async function theAnswerIsOnTheNextPage(lab) {
  const two = 'Why did Mei Ling open the window so early in the morning?', kid = await lab.student({ subject: 'english' });
  table(lab, { 1: [Q('1', 'correct', '1/1', { question: 'Name the pet that Mei Ling kept at home.' }), Q('2', '', '0/2', { y: 1, question: two })], 2: [Q('2', 'correct', '2/2', { question: two, continuation: true, studentAnswer: 'To let the bird out.' }), Q('3', 'wrong', '0/1', { y: 1, question: 'Fill in the blank with the right word.' })] });
  const { page } = await sheet(lab, kid, { subject: 'english', pages: 2, pdf: await lab.pdf(['<p>Read the passage. Mei Ling kept a bird in a cage.</p><p>1. Name the pet that Mei Ling kept at home.</p><p>2. ' + two + '</p>', '<p>_______________________</p><p>3. Fill in the blank with the right word. She ___ to school.</p>']) });
  await press(page); await ended(lab, page); lab.ok('the answer is marked, on its question', await shown(page) === '1:correct 1/1 | 2:correct 2/2 | 3:wrong 0/1', await shown(page)); lab.ok('it is no mistake', await until(async () => await filed(lab, kid.uid) === '3'), await filed(lab, kid.uid)); quiet(lab, page);
}

/* He renames the paper on his phone at the very moment the check is written down. */
export async function renamedWhileItIsChecked(lab) {
  await lab.teacher(); lab.ai.times.chatFirst = 300; lab.ai.keyPage = n => ({ kind: n === 4 ? 'key' : 'question', confidence: 0.98 }); lab.ai.paper = { subject: 'math', level: 'P5', title: '', school: '', exam: false, topic: 'Division', keyPages: [4] };
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await T.exposeFunction('__rename', i => lab.db.collection('tutorWorksheets').doc(i).update({ name: 'Tuesday paper', level: 'P6' }).then(() => 1));
  await T.evaluate(() => { const save = owedSave, raw = readBodyRaw; let id = ''; window.owedSave = owedSave = (i, k, r) => { id = i; return save(i, k, r); }; window.readBodyRaw = readBodyRaw = async d => { const i = id; id = ''; if (i) await window.__rename(i); return raw(d); }; });
  const id = await lab.worksheet(lab.TEACHER, { name: 'Monday paper', pdf: await lab.pdf(3, { key: true }), pageCount: 4, level: 'P5', subject: 'math', extra: { setOwed: { who: 'a tab that is gone', at: 0, name: 'Monday paper', typed: true, key: false } } });
  await T.evaluate(() => loadWorksheets()); lab.ok('it is set', await on(lab, async () => (await doc(lab, 'tutorAssignments', id)).active, 40000));
  const w = await doc(lab, 'tutorWorksheets', id), a = await doc(lab, 'tutorAssignments', id); lab.ok('under the name and the level he gave it', [w.name, a.name].join() === 'Tuesday paper,Tuesday paper' && [w.level, a.level].join() === 'P6,P6', [w.name, a.name, w.level, a.level]);
  lab.ok('…without its answer page', (a.keyPages || []).join() === '4', a.keyPages); await reach(lab, T, 'Tuesday paper'); clean(lab, T);
}
renamedWhileItIsChecked.limit = 90000;

/* His laptop checks the paper and sets it; his phone has it open, still looking, and does not find the same pages. */
export async function openOnHisPhoneMeanwhile(lab) {
  let go; const door = new Promise(r => { go = r; }), chat = lab.ai.chat; lab.ai.times.chatFirst = 700; lab.ai.paper = { subject: 'math', level: 'P5', title: '', school: '', exam: false, topic: 'Division', keyPages: [3, 4] };
  lab.ai.keyPage = n => ({ kind: n === 4 ? 'key' : 'question', confidence: 0.98 });      // the laptop has page 3 from the reading of the paper; the phone only looks at it
  lab.ai.chat = async (b, e) => { if (/Classify original page 3 /.test(JSON.stringify(b.messages))) await door; return chat(b, e); };
  await lab.teacher(); const L = await open(lab, lab.TEACHER, { size: 'laptop' }), P = await open(lab, lab.TEACHER, { size: 'phone' }), id = await lab.worksheet(lab.TEACHER, { name: 'Monday paper', pdf: await lab.pdf(3, { key: true }), pageCount: 4, level: 'P5', subject: 'math', extra: { setOwed: { who: 'a tab that is gone', at: 0, name: 'Monday paper', typed: true, key: false } } });
  await L.evaluate(() => loadWorksheets()); await lab.until(L, i => owedNow === i, id); await P.evaluate(async i => { await loadWorksheets(); openWorksheet(i); }, id); await lab.until(P, i => currentDocId === i && view === 'ws', id);
  await on(lab, async () => (await doc(lab, 'tutorAssignments', id)).active, 40000); const at = await doc(lab, 'tutorAssignments', id), look = () => P.evaluate(() => [wsKey.pages.join(), wsKey.scanPending]); lab.ok('(it is set without its two answer pages, and the phone is still looking)', (at.keyPages || []).join() === '3,4' && (await look()).join() === ',true', [at.keyPages, await look()]);
  go(); await lab.until(P, () => !wsKey.scanPending && !keyScanJob && !wsKey.reading, null, 30000); await lab.wait(3000); const a = await doc(lab, 'tutorAssignments', id);
  lab.ok('neither answer page has come back to the class', [...a.keyPages].sort().join() === '3,4', a.keyPages); lab.ok('…and the answers are there', a.keyRows.length > 0, a.keyRows.length);
  await P.evaluate(() => toggleKeyPage(3, false)); lab.ok('a page he shows by hand is shown', await on(lab, async () => (await doc(lab, 'tutorAssignments', id)).keyPages.join() === '4', 8000), (await doc(lab, 'tutorAssignments', id)).keyPages); clean(lab, L, P);
}
openOnHisPhoneMeanwhile.limit = 120000;
