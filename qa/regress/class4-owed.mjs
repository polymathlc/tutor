/* 📌 A paper uploaded with “Put it on my students’ shelves” reaches the class, whatever he does next, and never before its answer pages are known. */
import { open, card, tap, reach } from '../help-teacher.mjs';
import { clean } from '../class-help.mjs';
import { on } from '../saving-help.mjs';
const said = T => T.evaluate(() => (window.__said || [document.getElementById('toast').textContent]).join(' | '));
const doc = async (lab, c, id) => (await lab.db.collection(c).doc(id).get()).data();
const sets = async lab => (await lab.db.collection('tutorAssignments').get()).docs.map(d => ({ id: d.id, ...d.data() })).filter(a => a.active);
const file = (n, buffer) => ({ name: n + '.pdf', mimeType: 'application/pdf', buffer });
const pick = async (T, files, key) => { await T.click('#uploadBtn'); if (key) { const [k] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upKeyBtn')]); await k.setFiles(key); } const [ch] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upGo')]); await ch.setFiles(files); };
/* Page `last` is the key. The paper says what it is, and one answer takes `ms`. */
function ai(lab, last = 4, ms = 700) { lab.ai.times.chatFirst = ms; lab.ai.keyPage = n => ({ kind: n === last ? 'key' : 'question', confidence: 0.98 }); lab.ai.paper = { subject: 'math', level: 'P5', title: '', school: '', exam: false, topic: 'Division', keyPages: [last] }; }
/* A paper whose page was closed in the middle of it: on his shelf, owed to the class, never looked at. */
const owed = async (lab, name, o = {}) => lab.worksheet(lab.TEACHER, { name, pdf: await lab.pdf(3, { key: true }), pageCount: 4, level: '', subject: '', ...o, extra: { setOwed: { who: 'a tab that is gone', at: 0, name, typed: false, key: false }, ...(o.extra || {}) } });
const good = (a, name) => a && a.name === name && a.level === 'P5' && a.subject === 'math' && a.keyPages.join() === '4' && a.keyRows.length === 12 && a.keyScanVersion === 2 && !!a.cover;
const why = a => a && { name: a.name, level: a.level, keyPages: a.keyPages, rows: (a.keyRows || []).length, cover: (a.cover || '').length };
const looks = lab => lab.ai.log.filter(x => JSON.stringify(x.body).includes('Classify ONE original')).length;

export async function twoPapersOneAfterTheOther(lab) {
  await lab.teacher(); ai(lab, 4, 1200); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), pdf = await lab.pdf(3, { key: true });
  await pick(T, file('Monday paper', pdf)); await lab.until(T, () => currentDocId && view === 'ws'); await lab.wait(1200); await T.click('#backBtn'); await lab.until(T, () => view === 'home'); await pick(T, file('Tuesday paper', pdf));
  lab.ok('both are set for the class', await on(lab, async () => (await sets(lab)).length === 2, 45000), [await said(T), (await sets(lab)).map(why)]); const a = await sets(lab);
  for (const n of ['Monday paper', 'Tuesday paper']) lab.ok(n + ' went with its answer page known, its answers and its cover', good(a.find(x => x.name === n), n), why(a.find(x => x.name === n)));
  lab.ok('the second one is still the one on the screen', await T.evaluate(() => view === 'ws' && docName === 'Tuesday paper' && pages.length === 4)); lab.ok('he is told', await lab.until(T, () => window.__said.some(m => /Set for the class.*Monday paper/.test(m)), null, 8000), await said(T));
  await T.click('#backBtn'); await reach(lab, T, 'Monday paper'); lab.ok('its card says so', await lab.until(T, () => { const c = [...document.querySelectorAll('#wsList .wsCard')].map(x => x.innerText); return ['Monday paper', 'Tuesday paper'].every(n => c.some(t => t.includes(n))) && c.every(t => /Set for the class/.test(t)); })); lab.ok('nothing is owed any more', (await lab.db.collection('tutorWorksheets').get()).docs.every(d => !d.data().setOwed && d.data().pushed === true)); clean(lab, T);
}
twoPapersOneAfterTheOther.limit = 120000;

/* He opens an old paper and writes on it; and a whole pile he walks away from. */
export async function heWalksAwayFromAPile(lab) {
  await lab.teacher(); ai(lab, 4, 500); const old = await lab.worksheet(lab.TEACHER, { name: 'Old paper', pageCount: 1, extra: {} }), T = await open(lab, lab.TEACHER, { size: 'ipad' }), pdf = await lab.pdf(3, { key: true }); await reach(lab, T, 'Old paper');
  await pick(T, ['One paper', 'Two paper', 'Three paper'].map(n => file(n, pdf))); await lab.until(T, () => currentDocId && view === 'ws'); await T.evaluate(i => openWorksheet(i), old); await lab.until(T, i => currentDocId === i && view === 'ws' && !wsKey.scanPending, old, 30000); await lab.write(T, 1);
  lab.ok('all three are set behind it', await on(lab, async () => (await sets(lab)).length === 3, 60000), [await said(T), (await sets(lab)).map(why)]); lab.ok('…each with its answer page', (await sets(lab)).every(a => good(a, a.name)), (await sets(lab)).map(why));
  lab.ok('the paper he is writing on is untouched', await T.evaluate(i => currentDocId === i && view === 'ws' && annotations.length === 1 && pages.length === 1 && !wsKey.pages.length, old)); clean(lab, T);
}
heWalksAwayFromAPile.limit = 120000;

/* The page is loaded again before the check is over. */
export async function aReloadInTheMiddle(lab) {
  await lab.teacher(); ai(lab, 4, 1500); const T = await open(lab, lab.TEACHER, { size: 'ipad' }); await pick(T, file('Monday paper', await lab.pdf(3, { key: true }))); await on(lab, async () => (await lab.db.collection('tutorWorksheets').get()).size === 1); await lab.wait(300); lab.ok('(it was not set yet)', !(await sets(lab)).length);
  ai(lab, 4, 300); await T.reload(); await lab.again(T, lab.TEACHER); await reach(lab, T, 'Monday paper'); lab.ok('it is finished by itself', await on(lab, async () => (await sets(lab)).length === 1, 30000)); const [a] = await sets(lab); lab.ok('…with its level, its answer page and its cover', good(a, 'Monday paper'), why(a));
  lab.ok('the card stops saying it is being checked', await lab.until(T, () => /Set for the class/.test(document.querySelector('#wsList .wsCard').innerText)), await card(T, 'Monday paper').innerText()); clean(lab, T);
}
aReloadInTheMiddle.limit = 90000;

/* Deleted, or taken over by his phone, while it is being checked. */
export async function deletedMeanwhile(lab) {
  await lab.teacher(); ai(lab, 4, 2500); const id = await owed(lab, 'Monday paper'), T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Monday paper'); lab.ok('(it is being checked)', await lab.until(T, i => owedNow === i, id)); await tap(T, 'Monday paper', 'Delete'); await T.locator('#delYes:enabled').click(); await on(lab, async () => !(await doc(lab, 'tutorWorksheets', id))); lab.ok('(it was still being checked)', await T.evaluate(() => owedBusy));
  await lab.until(T, () => !owedBusy, null, 20000); await lab.wait(1000); lab.ok('it does not come back', !(await doc(lab, 'tutorWorksheets', id))); lab.ok('and the class is given nothing', !(await sets(lab)).length); clean(lab, T);
}
deletedMeanwhile.limit = 60000;
export async function onTwoDevices(lab) {
  await lab.teacher(); ai(lab, 4, 700); const id = await owed(lab, 'Monday paper'), two = await Promise.all([open(lab, lab.TEACHER, { size: 'laptop' }), open(lab, lab.TEACHER, { size: 'phone' })]); lab.ok('it is set', await on(lab, async () => (await sets(lab)).length === 1, 30000)); const a = (await sets(lab))[0], n = looks(lab); lab.ok('one of them did the work', n === 1, n); lab.ok('it is whole', good(a, 'Monday paper'), why(a));
  /* …and once he has taken it off, neither gives it out again. */
  await lab.db.collection('tutorAssignments').doc(id).update({ active: false }); for (const p of two) await p.evaluate(i => { owedAdd(i); }, id); await lab.wait(2500); lab.ok('taken off, it stays off', !(await sets(lab)).length); clean(lab, ...two);
}
onTwoDevices.limit = 90000;

/* Nobody can say which pages are the key. */
export async function notSureWhichPages(lab) {
  await lab.teacher(); ai(lab, 4, 200); lab.ai.keyPage = () => ({ kind: 'question', confidence: 0.4 }); lab.ai.paper.keyPages = []; const id = await owed(lab, 'Monday paper', { pdf: await lab.pdf(3) }), T = await open(lab, lab.TEACHER, { size: 'laptop' });
  lab.ok('he is told that the class has not got it, and what to do', await lab.until(T, () => window.__said.some(m => /Monday paper.*not set for the class yet.*Open it/.test(m)), null, 20000), await said(T)); lab.ok('so does the card', await lab.until(T, () => /Not set yet: open it/.test(document.querySelector('#wsList .wsCard').innerText)), await card(T, 'Monday paper').innerText()); lab.ok('nothing went out', !(await sets(lab)).length);
  const n = looks(lab); await T.reload(); await lab.again(T, lab.TEACHER); await reach(lab, T, 'Monday paper'); await lab.wait(1500); lab.ok('it is not asked about again and again', looks(lab) === n, [n, looks(lab)]);
  await tap(T, 'Monday paper', 'Open'); await lab.until(T, () => view === 'ws' && wsKey.scanPaused, null, 20000); await T.click('#keyScanShow'); lab.ok('once he says they are all questions, it goes by itself', await on(lab, async () => (await sets(lab)).length === 1, 25000), await said(T)); lab.ok('…to the right class', (await doc(lab, 'tutorAssignments', id)).level === 'P5'); clean(lab, T);
}
notSureWhichPages.limit = 90000;

/* No AI to be had; and then there is. He presses Set himself meanwhile, at a level of his own. */
export async function noAiForAWhile(lab) {
  await lab.teacher(); ai(lab, 4, 200); const chat = lab.ai.chat; lab.ai.chat = () => { throw lab.ai.fail(500, {}); }; lab.ai.gemini = () => { throw lab.ai.fail(500, {}); }; const id = await owed(lab, 'Monday paper', { level: 'P5', subject: 'math' }), T = await open(lab, lab.TEACHER, { size: 'laptop' });
  lab.ok('he is told that it waits', await lab.until(T, () => window.__said.some(m => /Monday paper.*not set for the class yet.*by itself/.test(m)), null, 40000), await said(T)); await tap(T, 'Monday paper', 'Set for my students'); await T.locator('#pushGradeGrid > *').first().click(); const want = await T.evaluate(() => pushGrade); await T.click('#pushGo'); lab.ok('Set says that it is still being checked', await lab.until(T, () => window.__said.some(m => /still being checked/.test(m))), await said(T)); lab.ok('nothing went out unchecked', !(await sets(lab)).length); await lab.until(T, () => !owedBusy, null, 30000);
  lab.ai.chat = chat; await T.evaluate(() => { window.dispatchEvent(new Event('online')); }); lab.ok('when there is one, it goes', await on(lab, async () => (await sets(lab)).length === 1, 30000), await said(T)); lab.ok('…at the level he chose', (await doc(lab, 'tutorAssignments', id)).guidance === want, (await doc(lab, 'tutorAssignments', id)).guidance); clean(lab, T);
}
noAiForAWhile.limit = 150000;

/* The answer key as a PDF of its own. */
export async function withAnAnswerKeyOfItsOwn(lab) {
  await lab.teacher(); ai(lab, 9, 1200); lab.ai.paper.keyPages = []; const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await pick(T, file('Monday paper', await lab.pdf(2)), file('Monday key', await lab.pdf(1))); await on(lab, async () => (await lab.db.collection('tutorWorksheets').get()).size === 1); await T.click('#backBtn'); await lab.worksheet(lab.TEACHER, { id: 'other', name: 'Other', pageCount: 1 }); await T.evaluate(async () => { await loadWorksheets(); openWorksheet('other'); });
  lab.ok('it goes with its key', await on(lab, async () => (await sets(lab)).length === 1, 40000), await said(T)); const [a] = await sets(lab); lab.ok('…attached and read', a && a.keyPath && a.keyRows.length === 12, a && [a.keyPath, a.keyRows.length]);
  await owed(lab, 'No key', { level: 'P5', subject: 'math', extra: { setOwed: { who: 'x', at: 0, name: 'No key', typed: false, key: true } } }); await T.evaluate(() => loadWorksheets()); lab.ok('a key that never went up is asked for, and the paper waits', await lab.until(T, () => window.__said.some(m => /No key.*not set for the class yet.*attach the key/.test(m)), null, 25000), await said(T)); lab.ok('…it is not given out without it', (await sets(lab)).length === 1); clean(lab, T);
}
withAnAnswerKeyOfItsOwn.limit = 120000;
