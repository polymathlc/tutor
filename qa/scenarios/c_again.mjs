import { open, press, finished, seen, book, saved, clean, marks, four, row, KEY, ink } from '../help.mjs';
const blank = (p, q) => row(p, q, { studentAnswer: '', verdict: '', feedback: '', marks: '0/2' });
const choice = (page, t) => page.click('.markChoiceBtn:has-text("' + t + '")');

export async function examConditionsSurviveAReopen(lab) {
  marks(lab, p => JSON.stringify({ questions: [row(p, 1), blank(p, 2), row(p, 4), blank(p, 3)] }));
  const { kid, id, page } = await open(lab, { pages: 2 }); await press(page); await finished(lab, page); lab.note('before', await seen(page), 'book', (await book(lab, kid)).map(b => b.number + (b.verdict || 'skipped')));
  await page.click('.markBlanksToggle input'); await lab.wait(500); const a = await seen(page); lab.note('ticked', a.tally, a.score); await lab.shot(page, 'exam-ticked');
  lab.ok('4 to redo', /4\s*❌ to redo/.test(a.tally), a.tally); await lab.wait(3500); lab.note('book after the tick', (await book(lab, kid)).map(b => b.number + (b.verdict || 'skipped')));
  await page.click('#backBtn'); await lab.wait(1500); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await lab.wait(500);
  lab.ok('still ticked after opening it again', await page.isChecked('.markBlanksToggle input'));
  await press(page); await lab.wait(300); await lab.shot(page, 'choice-card'); lab.ok('the card is ticked too', await page.isChecked('.markBlanksToggle input'));
  await choice(page, 'Remark all'); await lab.wait(300); await finished(lab, page); const s = await seen(page); lab.note('remarked', s);
  lab.ok('the box the pupil left ticked is still ticked', await page.isChecked('.markBlanksToggle input'));
  lab.ok('…and blanks still count as wrong', /4\s*❌ to redo/.test(s.tally), s.tally); clean(lab, page);
}
export async function remarkAllWhenTheAiIsAway(lab) {
  marks(lab, p => four(p)); const { id, page } = await open(lab, { pages: 2 }); await press(page); await finished(lab, page); await lab.wait(3500); lab.note('marked', (await saved(lab, id)).score);
  marks(lab, () => { throw lab.ai.fail(500, {}); }); await press(page); await choice(page, 'Remark all'); const t = Date.now();
  lab.ok('ends', await lab.until(page, () => !marking.running && !_markFiling, null, 90000)); lab.note('after', Date.now() - t); const s = await seen(page); lab.note(s); await lab.shot(page, 'remark-all-failed'); await lab.wait(3500);
  lab.ok('the marks they already had are not wiped by a run that read nothing', s.items.length === 8, s.items); lab.note('saved', await saved(lab, id)); clean(lab, page);
}
export async function unreadPageThenRead(lab) {
  let bad = true; marks(lab, p => { if (p === 2 && bad) throw lab.ai.fail(500, {}); return four(p); });
  const { kid, id, page } = await open(lab, { pages: 3, size: 'phone' }); await press(page); lab.ok('ends', await finished(lab, page, 90000)); const s = await seen(page); lab.note(s); await lab.shot(page, 'unread-phone');
  lab.ok('page 2 named', String(s.unread) === '2'); lab.ok('others marked', s.items.length === 8); bad = false; lab.asked = []; await lab.wait(3000);
  await page.dblclick('.markUnread .btn'); lab.ok('ends', await lab.until(page, () => !marking.running && !_markFiling && marking.items.length === 12, null, 60000), await seen(page));
  const e = await seen(page); lab.note(e, lab.asked); lab.ok('page 2 read once, in its place', e.items.map(x => x.split(' ')[1]).join() === Array.from({ length: 12 }, (_, i) => 'q' + (i + 1)).join(), e.items);
  lab.ok('asked once', lab.asked.length === 1, lab.asked); lab.ok('3 mistakes', (await book(lab, kid)).length === 3); await lab.shot(page, 'phone-done'); clean(lab, page);
}
unreadPageThenRead.limit = 200000;
export async function markWhatIsLeft(lab) {
  let round = 1; marks(lab, p => JSON.stringify({ questions: [1, 2, 3, 4].map(q => round === 1 && q > 2 ? blank(p, q) : row(p, q, round === 2 ? { verdict: q < 3 ? 'wrong' : 'correct', marks: '1/2', question: 'Reworded ' + q + ' how many beads are in each group on page ' + p } : {})) }));
  const { kid, page } = await open(lab, { pages: 2 }); await press(page); await finished(lab, page); await lab.wait(500); lab.note((await seen(page)).items, lab.asked.length);
  round = 2; await page.evaluate(() => { annotations.push({ id: 'n1', page: 1, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y: 500 }, { x: 300, y: 505 }] }); setDirty(true); });
  await press(page); await page.locator('.markChoiceBtn').first().dblclick(); await lab.wait(300); await finished(lab, page); const s = await seen(page); lab.note(s); await lab.shot(page, 'mark-left');
  lab.ok('old marks kept, new ones added, nothing twice', s.items.join('|') === 'p1 q1 correct 2/2|p1 q2 correct 2/2|p1 q3 correct 2/2|p1 q4 correct 2/2|p2 q5 correct 2/2|p2 q6 correct 2/2|p2 q7 blank 0/2|p2 q8 blank 0/2', s.items); clean(lab, page);
}
export async function questionOverThePageBreak(lab) {
  const wrong = { verdict: 'wrong', marks: '0/4' };
  marks(lab, async (p, e, body) => { const said = JSON.stringify(body.messages?.[1] || ''); if (p === 1) { await lab.wait(2500); return JSON.stringify({ questions: [row(1, 1), row(1, 4, { studentAnswer: '', verdict: '', feedback: '', marks: '0/4' })] }); }
    const carry = /ended part-way/.test(said); lab.note('page 2 asked, carry:', carry); return JSON.stringify({ questions: [row(2, 9, { continuation: true, number: '', question: 'Show your working here.', studentAnswer: '18', ...(carry ? wrong : { verdict: 'correct', marks: '4/4' }) }), row(2, 1)] }); });
  const { kid, page } = await open(lab, { pages: 2 }); await press(page); await lab.until(page, () => marking.items.length, null, 9000); lab.note('early', (await seen(page)).items); await finished(lab, page); const s = await seen(page); lab.note(s);
  lab.ok('one question over two pages, the last verdict stands', s.items.join('|') === 'p1 q1 correct 2/2|p1 q4 wrong 0/4|p2 q5 correct 2/2', s.items); const b = await book(lab, kid); lab.ok('one mistake', b.length === 1 && b[0].number === '4', b.map(x => x.number));
  await page.click('.markPage >> nth=1'); await lab.wait(300); await finished(lab, page); lab.ok('reading page 2 again keeps it one question', (await seen(page)).items.length === 3, (await seen(page)).items); lab.ok('still one mistake', (await book(lab, kid)).length === 1); clean(lab, page);
}
export async function dailyCapOfflineAndNothingWritten(lab) {
  marks(lab, p => four(p)); const { kid, page } = await open(lab, { pages: 2, inkOn: [] });
  await press(page); await lab.wait(400); lab.note('nothing written:', (await seen(page)).toast); lab.ok('nothing written: no run', !(await seen(page)).running && !lab.asked.length);
  await page.evaluate(() => { annotations.push({ id: 'n1', page: 1, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y: 500 }, { x: 300, y: 505 }] }); setDirty(true); });
  await lab.db.doc('users/' + kid.uid + '/serverStats/progress').set({ openAiDay: new Date(Date.now() + 288e5).toISOString().slice(0, 10), openAiCount: 120 });
  await press(page); lab.ok('over the pupils’ cap: still marked', await finished(lab, page)); lab.note(lab.asked, (await seen(page)).items.length);
  await page.context().setOffline(true); await press(page); const t = Date.now(); await choice(page, 'Remark all'); lab.ok('offline: the run ends', await lab.until(page, () => !marking.running && !_markFiling, null, 100000)); lab.note('offline run ms', Date.now() - t); const s = await seen(page); lab.note(s); await lab.shot(page, 'offline');
  await page.context().setOffline(false); await lab.wait(1000); const b = page.locator('.markUnread .btn'); if (await b.count()) { await b.click(); lab.ok('back on line: read again works', await lab.until(page, () => !marking.running && marking.items.length === 8, null, 60000), await seen(page)); } clean(lab, page);
}
dailyCapOfflineAndNothingWritten.limit = 220000;
