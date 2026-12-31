/* The mistake book: it follows the marks, loses nothing on a bad line, and belongs to one child. */
import { start, press, ended, again, marks, table, Q, R, filed, book, openBook, btn, mistake, until, quiet, sheet, net, door, ink, KEY } from '../mark2-help.mjs';
const four = v => R([1, 2, 3, 4].map(n => Q(String(n), v, v === 'correct' ? '2/2' : '0/2', { y: n })));
const list = page => page.evaluate(() => [...document.querySelectorAll('#mistList .mistCard')].map(c => c.dataset.mid).sort().join());

/* MARKS-7, STORY-4. Skipped then answered; wrong then right; sorted long ago and left alone. */
export async function theBookFollowsTheMarks(lab) {
  const t = { 1: [Q('1', '', '0/2', { answer: '' }), Q('2', '', '0/2', { y: 1 }), Q('3', 'wrong', '0/2', { y: 2 }), Q('4', 'wrong', '0/2', { y: 3 }), Q('5', 'correct', '1/1', { y: 4 })] }; table(lab, t);
  const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); await until(async () => await filed(lab, kid.uid) === '1,2,3,4');
  await openBook(lab, page, 4); const four4 = (await book(lab, kid.uid)).find(m => m.number === '4').id;
  lab.ok('nothing in the book is ticked off by hand any more', await page.locator('#mistList .mistCard button', { hasText: 'I can do this now' }).count() === 0);
  // Question 4 was sorted by the pupil before the two-in-a-row rule came: such a one stays sorted.
  await lab.db.collection('users').doc(kid.uid).collection('mistakes').doc(four4).update({ cleared: true, sortedBy: 'pupil' });
  await page.evaluate(() => { showView('ws'); openBuddy('marking'); });
  t[1] = [Q('1', 'wrong', '0/2', { studentAnswer: '72 / 3 = 23' }), Q('2', 'correct', '2/2', { y: 1 }), Q('3', 'correct', '2/2', { y: 2 }), Q('4', 'wrong', '0/2', { y: 3 }), Q('5', 'correct', '1/1', { y: 4 })]; await again(lab, page);
  lab.ok('what is right now is right once, and what the pupil sorted stays sorted', await until(async () => await filed(lab, kid.uid) === '1,2 once,3 once,4 done'), await filed(lab, kid.uid)); const due = (await book(lab, kid.uid)).filter(m => m.run).map(m => (m.due - Date.now()) / 864e5); lab.ok('…to come back in two weeks', due.length === 2 && due.every(d => d > 12.9 && d <= 14.1), due);
  await again(lab, page); await lab.wait(800); lab.ok('the same go marked once more is still one right answer', await filed(lab, kid.uid) === '1,2 once,3 once,4 done', await filed(lab, kid.uid));
  const one = (await book(lab, kid.uid)).find(m => m.number === '1'); lab.ok('question 1 says what was written, not that it was left blank', !one.skipped && one.studentAnswer === '72 / 3 = 23' && !!one.answer, one); quiet(lab, page);
}
/* A paper marked, and a book filled, by an older version: opened, and marked again with the same answers, nothing in either moves. */
export async function anOldPaperAndBookStayAsTheyAre(lab) {
  const nums = ['1', '2(a)', 'Q2b', '3'], rows = nums.map((n, y) => Q(n, y < 3 ? 'wrong' : 'correct', y < 3 ? '0/2' : '2/2', { y })), kid = await lab.student(), docId = 'oldpaper';
  const items = rows.map(r => ({ ...r, endPage: 1, marked: true, at: { y: r.at[0], x: r.at[1] }, atPage: 1, sylTopic: '' })); marks(lab, () => R(rows));
  await lab.worksheet(kid, { id: docId, pageCount: 1, body: { annotations: [ink(1)], hints: [], chat: [], marking: { items, runAt: Date.now() - 864e5, unread: [] }, key: KEY } });
  for (const [i, r] of rows.slice(0, 3).entries()) await mistake(lab, kid.uid, { id: 'old' + i, docId, key: docId + '|1|' + r.number, number: r.number, question: r.question, answer: r.answer, explanation: r.explanation, studentAnswer: r.studentAnswer, feedback: r.feedback, marks: r.marks, cleared: i === 1, blocks: [{ type: 'text', text: 'SET OUT ' + i }], ago: 60 + i });
  await mistake(lab, kid.uid, { id: 'twice', docId, key: docId + '|1|Q2a', number: 'Q2a', question: rows[1].question, studentAnswer: rows[1].studentAnswer, cleared: true, ago: 90 });
  const look = async () => JSON.stringify((await book(lab, kid.uid)).sort((a, b) => a.id < b.id ? -1 : 1).map(m => [m.id, m.key, m.number, m.cleared, m.studentAnswer, m.verdict, m.marks, m.blocks, m.createdAt.toMillis()])), had = await look();
  const page = await lab.page({ user: kid }); await lab.openWs(page, docId); await page.evaluate(() => openBuddy('marking')); const said = () => page.evaluate(() => marking.items.map(i => markNumKey(i.number) + i.verdict + i.marks).join()), was = '1wrong0/2,2awrong0/2,2bwrong0/2,3correct2/2';
  lab.ok('the old marks are all there', await said() === was, await said()); await again(lab, page); lab.ok('…and the same after marking again', await said() === was, await said()); lab.ok('…and the book has nothing more to come', await lab.until(page, () => !mistOwedList(currentUser.uid).length), await page.evaluate(() => mistOwedList(currentUser.uid).map(x => [x.docId, x.attempt, x.runAt])));
  await page.click('#mistakesBtn'); await lab.until(page, () => mistakes.length === 4); lab.ok('nothing in the book was filed again, changed or un-sorted', await look() === had, [had, await look()]); quiet(lab, page);
}
/* r1-1, STORM-13. The line dies as the marks land: the marking lets go, and the book is written on the next visit. */
export async function theBookIsOwedNotLost(lab) {
  const held = door(); let asked = 0; marks(lab, async () => { asked++; await held; return four('wrong'); }); const { kid, page } = await start(lab, { pages: 1 }), line = await net(page);
  await press(page); await until(() => asked > 0); line.set('dead'); held.open(); await lab.until(page, () => marking.items.length === 4 && marking.runAt);
  lab.ok('“preparing your mistake book” does not stay up for ever', await lab.until(page, () => !document.getElementById('markProgress').classList.contains('on') && _markFiling !== wsEpoch, null, 40000), await lab.text(page, '#markProgress'));
  lab.ok('nothing could be written yet', !(await book(lab, kid.uid)).length); await page.reload({ waitUntil: 'load' }).catch(() => {}); line.set('ok'); await page.unroute(/127\.0\.0\.1:8080\//); await page.reload({ waitUntil: 'load' }); await lab.signIn(page);
  lab.ok('the next visit files all four, without opening the paper', await until(async () => await filed(lab, kid.uid) === '1,2,3,4', 25000), await filed(lab, kid.uid));
  await page.reload({ waitUntil: 'load' }); await lab.signIn(page); await openBook(lab, page, 4); lab.ok('…once', (await book(lab, kid.uid)).length === 4, await filed(lab, kid.uid)); quiet(lab, page);
}
theBookIsOwedNotLost.limit = 150000;
/* r1-2. The same paper marked on two devices at the same moment. */
export async function twoDevicesFileEachMistakeOnce(lab) {
  marks(lab, () => four('wrong')); const { kid, id, page } = await start(lab, { pages: 1 }), two = await lab.page({ user: kid }); await lab.openWs(two, id); await two.evaluate(() => openBuddy('marking'));
  await Promise.all([press(page), press(two)]); await Promise.all([ended(lab, page), ended(lab, two)]); await until(async () => (await book(lab, kid.uid)).length >= 4); await lab.wait(800);
  lab.ok('four mistakes, not eight', await filed(lab, kid.uid) === '1,2,3,4', await filed(lab, kid.uid)); quiet(lab, page); quiet(lab, two);
}
/* STORM-8, r1-3. The book cannot be read: it says so, keeps what it had, and nothing sorted comes undone. */
export async function aBookThatCannotBeRead(lab) {
  marks(lab, () => four('wrong')); const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid)).length === 4);
  const col = lab.db.collection('users').doc(kid.uid).collection('mistakes'); for (const m of await book(lab, kid.uid)) await col.doc(m.id).update({ cleared: true, blocks: [{ type: 'text', text: 'SET OUT' }] });
  await page.click('#mistakesBtn'); await lab.until(page, () => mistakes.length === 4 && mistakes.every(m => m.cleared)); await btn(page, 'Sorted', '#mistFilters').click(); await lab.until(page, () => document.querySelectorAll('#mistList .mistCard').length === 4 && mistakes.every(m => m.cleared));
  const line = await net(page); line.set('refuse'); await page.evaluate(() => { MIST_READ_MS = 4000; loadMistakes(); }); await lab.until(page, () => document.querySelector('#mistakeView .mistStale'), null, 25000);
  lab.ok('the four questions are still on screen, with a word that they may be old', await page.evaluate(() => document.querySelectorAll('#mistList .mistCard').length === 4 && !!document.querySelector('#mistakeView .mistStale')), (await lab.text(page, '#mistList') || '').slice(0, 200));
  await page.evaluate(() => { showView('ws'); openBuddy('marking'); }); await again(lab, page); line.set('ok'); await page.evaluate(() => dispatchEvent(new Event('online')));
  lab.ok('what the pupil had sorted is still sorted and set out, each once', await until(async () => { const b = await book(lab, kid.uid); return b.length === 4 && b.every(m => m.cleared && m.blocks.length); }) && await lab.until(page, () => !mistOwedList(currentUser.uid).length, null, 20000) && (await book(lab, kid.uid)).every(m => m.cleared && m.blocks.length), (await book(lab, kid.uid)).map(m => [m.number, m.cleared, m.blocks.length])); quiet(lab, page);
}
aBookThatCannotBeRead.limit = 150000;
/* r1-5. A tick, and a removal, that the server refused. */
export async function whatWasNotSavedGoesBack(lab) {
  const kid = await lab.student(); await mistake(lab, kid.uid, { id: 'm1', pic: 'Picture' }); await mistake(lab, kid.uid, { id: 'm2', number: '2', ago: 1, run: 1, due: Date.now() - 60000 }); const page = await lab.page({ user: kid, size: 'ipadWide' }); page.on('dialog', d => d.accept()); await openBook(lab, page, 2);
  await page.evaluate(() => { const P = firebase.firestore.DocumentReference.prototype; window.__no = 0; P.update = P.delete = () => { window.__no++; return Promise.reject(Object.assign(new Error('refused'), { code: 'permission-denied' })); }; });
  const n = () => page.evaluate(() => window.__no); let was = await n(); await page.locator('#mistList .mistCard[data-mid=m2] button', { hasText: 'Ask me again now' }).click(); await until(async () => await n() > was); lab.ok('what it had been right once goes back', await until(async () => await list(page) === 'm1,m2' && await page.evaluate(() => mistakeById('m2').run === 1 && /ready for the second time/.test(document.querySelector('#mistList .mistCard[data-mid=m2] .mistTurn')?.textContent || ''))), [await list(page), await page.evaluate(() => mistakeById('m2').run)]);
  was = await n(); await page.locator('#mistList .mistCard[data-mid=m1] button', { hasText: 'Remove' }).click(); await page.waitForFunction(() => { const y = document.getElementById('delYes'); return y && !y.disabled && document.getElementById('delModal').classList.contains('open'); }); await page.click('#delYes'); await until(async () => await n() > was); lab.ok('the question is still there', await until(async () => await list(page) === 'm1,m2'), await list(page));
  lab.ok('…with its picture', (await lab.bucket.file('tutor-mistakes/' + kid.uid + '/m1.jpg').exists())[0]); quiet(lab, page);
}
/* r1-6, STORY-2. Two children on one account. */
export async function eachChildHasTheirOwnBook(lab) {
  const kid = await lab.student({ students: [{ name: 'Caius Tan', level: 'P5', subject: 'both' }, { name: 'Mei Tan', level: 'P3', subject: 'science' }] });
  await mistake(lab, kid.uid, { id: 'big' }); await mistake(lab, kid.uid, { id: 'small', level: 'P3', subject: 'science', topic: 'Materials', docId: 'wsmall', number: '2', ago: 1 });
  await lab.worksheet(kid, { id: 'wsold', pageCount: 1 }); await lab.worksheet(kid, { id: 'wsmall', level: 'P3', subject: 'science', name: 'Mei worksheet', pageCount: 1, body: { annotations: [ink(1)], hints: [], chat: [], marking: { items: [] }, key: KEY } });
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await page.click('#mistakesBtn'); await until(async () => await list(page) === 'big'); lab.ok('Caius sees only the P5 question', await list(page) === 'big', await list(page));
  await page.click('#whoAmI'); lab.ok('changing child changes the book there and then', await until(async () => await list(page) === 'small'), await list(page)); lab.ok('…and the name on it', /Mei/.test(await lab.text(page, '#lotHost')));
  await page.click('#mistBackBtn'); await page.click('#quickPracBtn'); await lab.until(page, () => document.querySelector('#qpModal.open #qpGo')); lab.ok('Quick practice offers one question', /\b1\b/.test(await lab.text(page, '#qpGo')) && !/\b2\b/.test(await lab.text(page, '#qpGo')), await lab.text(page, '#qpGo')); await page.keyboard.press('Escape');
  marks(lab, () => four('wrong')); await lab.openWs(page, 'wsmall'); await page.evaluate(() => openBuddy('marking')); await page.evaluate(() => { runMarking(); }); await lab.until(page, () => marking.runAt); await ended(lab, page);
  lab.ok('a paper Mei marks is filed as Mei’s', await until(async () => (await book(lab, kid.uid)).filter(m => m.child === 'Mei Tan').length >= 3), (await book(lab, kid.uid)).map(m => [m.number, m.child])); quiet(lab, page);
}
/* LOOK-13. The part that was pressed is drawn again: the keyboard's place is not lost. LOOK-15: the topic tag can be tapped. */
export async function theKeyboardKeepsItsPlace(lab) {
  const kid = await lab.student(); for (let i = 0; i < 4; i++) await mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i, topic: i % 2 ? 'Division' : 'Angles', level: i ? 'P5' : 'P4' });
  const page = await lab.page({ user: kid, size: 'laptop' }); await openBook(lab, page, 4); const lost = [], tried = [];
  const press = async (sel, key = 'Enter') => { for (let i = 0, n = Math.min(await page.locator(sel).count(), 4); i < n; i++) { const b = page.locator(sel).nth(i); if (!await b.isVisible().catch(() => false)) continue; await b.focus(); await page.keyboard.press(key); await lab.wait(120); tried.push(sel); if (await page.evaluate(() => document.activeElement === document.body || !document.activeElement.checkVisibility())) lost.push(sel + ' ' + i); } };
  const tag = await page.evaluate(() => [...document.querySelectorAll('#mistList button.mTag')].map(n => Math.round(n.getBoundingClientRect().height))); lab.ok('a topic tag is big enough for a finger', tag.every(h => h >= 40), tag);
  await press('#mistFilters button'); await press('#mistFilters select', 'ArrowDown'); await press('#mistPickAll'); await press('#lotHost [role=tab]'); await press('#lotHost select', 'ArrowDown'); await page.evaluate(() => { showView('home'); qpOpen(true); }); await lab.until(page, () => document.querySelector('#qpModal.open #qpGo')); await press('#qpModal .modalBody button');
  lab.ok('the focus stays on what was pressed', tried.length > 8 && !lost.length, { lost, tried: tried.length }); quiet(lab, page);
}
/* studyBuddyMistake from end to end: the page is read, the figure cut out, redrawn and checked. Question 2's redraw changed a label. */
export async function aMistakeIsCleanedUp(lab) {
  const beaker = w => '<svg width="420" height="190" style="display:block;margin:14px 0 14px 60px"><g fill="none" stroke="#333" stroke-width="4"><path d="M120 20 V160 H260 V20"/><path d="M120 80 H260"/><path d="M262 110 H330"/></g><text x="335" y="116" font-size="20">' + w + '</text></svg>';
  const pdf = await lab.pdf(['<p><b>1.</b> The beaker holds some water. What is the level?</p>' + beaker('water') + '<p style="margin-top:80px"><b>2.</b> The jar holds some oil. What floats on it?</p>' + beaker('oil')]);
  marks(lab, () => R([Q('1', 'wrong', '0/2', { question: 'The beaker holds some water. What is the level?' }), Q('2', 'wrong', '0/2', { y: 4, question: 'The jar holds some oil. What floats on it?' })]));
  const kid = await lab.student({ subject: 'science' }), { page } = await sheet(lab, kid, { subject: 'science', pdf, name: 'Beakers' });
  const box = await page.evaluate(async () => { const pg = await pdfDoc.getPage(1), v = pg.getViewport({ scale: 1 }), y = {}; (await pg.getTextContent()).items.forEach(i => { if (/^(water|oil)$/.test(i.str.trim())) y[i.str.trim()] = 1000 * (v.height - i.transform[5]) / v.height; }); return y; });
  lab.ai.clean.read = words => { const y = box[/water/.test(words) ? 'water' : 'oil']; return { blocks: [{ type: 'text', text: words.trim() }, { type: 'image', page: 1, box_2d: [Math.round(y - 100), 100, Math.round(y + 60), 800] }], questionBox: [Math.round(y - 150), 40, Math.round(y + 70), 960], questionPage: 1 }; };
  lab.ai.clean.compare = said => /oil/.test(said) ? { faithful: false, differences: ['the label is missing'] } : { faithful: true, differences: [] };
  lab.fn.openAiImage = async d => ({ json: { result: { b64: d.images[0].data, mimeType: d.images[0].mimeType, model: 'stand-in' } } });
  await press(page); await ended(lab, page);
  const b = await until(async () => { const x = await book(lab, kid.uid); return x.length === 2 && x.every(m => m.clean?.state === 'done') && x; }, 60000) || await book(lab, kid.uid), fig = n => b.find(m => m.number === n)?.blocks?.find(x => x.type === 'image') || {};
  lab.ok('question 1 has a clean picture with the paper’s own beside it', !!fig('1').path && !!fig('1').orig && fig('1').path !== fig('1').orig, b.map(m => [m.number, m.clean, m.blocks])); lab.ok('question 2 keeps the paper’s own picture', !!fig('2').path && !fig('2').orig && fig('2').kept === 'changed', fig('2'));
  lab.ok('every picture named is really there', (await Promise.all([fig('1').path, fig('1').orig, fig('2').path].map(async p => !!p && (await lab.bucket.file(p).exists())[0]))).every(Boolean));
  await openBook(lab, page, 2); const one = page.locator('#mistList .mistCard[data-mid="' + b.find(m => m.number === '1').id + '"]'), src = () => one.locator('img').first().getAttribute('src'); const was = await until(src);
  await one.locator('.mcSide', { hasText: 'Original' }).click(); lab.ok('Original shows the other picture', await until(async () => await src() !== was)); quiet(lab, page);
}
aMistakeIsCleanedUp.limit = 120000;
