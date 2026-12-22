import { open, press, finished, seen, book, saved, clean, marks, four, row, KEY, ink } from '../help.mjs';
/* Remark-all / first run when the notes or the key will not load; the exam box and the mistake book; the only-run's tail */
export async function answerKeyMarking(lab) {
  let sys = ''; marks(lab, (p, e, b) => { sys = b.messages[0].content; return JSON.stringify({ questions: [row(p, 1, { keyed: true }), row(p, 2, { keyed: true, verdict: 'partial', marks: '1.5/3' }), row(p, 4)] }); });
  const rows = [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ number: String(n), answer: '24 beads', working: '72 / 3', marks: '2' }));
  const { kid, page } = await open(lab, { pages: 3, inkOn: [1, 2], body: { key: { ...KEY, pages: [3], rows } } }); await press(page); lab.ok('ends', await finished(lab, page)); const s = await seen(page); lab.note(s, lab.asked.map(a => a.p));
  lab.ok('the key page is not marked', lab.asked.every(a => a.p < 3) && s.strip.length === 2); lab.ok('the marker is given the key', /24 beads/.test(sys)); lab.ok('half marks', /11 \/ 14/.test(s.score), s.score); await lab.shot(page, 'keyed'); clean(lab, page);
}
export async function examBoxBeforeMarking(lab) {
  marks(lab, p => JSON.stringify({ questions: [row(p, 1), row(p, 2, { studentAnswer: '', verdict: '', feedback: '', marks: '0/2' })] })); const { kid, id, page } = await open(lab, { pages: 2 });
  await page.click('.markBlanksToggle input'); await press(page); await finished(lab, page); const s = await seen(page); lab.note(s.items, s.tally); const b = await book(lab, kid); lab.note('ticked before marking → book', b.map(x => x.number + ' ' + x.verdict)); lab.ok('exam: both blanks in the book as wrong', b.length === 2);
  await page.click('.markBlanksToggle input'); await lab.wait(3500); lab.note('unticked → score', (await seen(page)).tally, 'book', (await book(lab, kid)).map(x => x.number + ' ' + x.verdict + ' ' + x.studentAnswer)); lab.note((await lab.db.collection('studentProfiles').doc(kid.uid).get()).data().tutorLos, (await saved(lab, id)).score); clean(lab, page);
}
export async function remarkAllWithNotesThatHang(lab) {
  marks(lab, p => four(p)); const { id, page } = await open(lab, { pages: 2 }); await press(page); await finished(lab, page); await lab.wait(3000);
  await page.evaluate(() => { window.loadTeachingNotes = loadTeachingNotes = () => new Promise(() => {}); }); await press(page); await page.click('.markChoiceBtn:has-text("Remark all")'); await lab.until(page, () => !marking.running, null, 20000); await lab.wait(300); const s = await seen(page); lab.note(s); await lab.wait(3500); lab.note(await saved(lab, id)); lab.ok('marks kept when the run could not even start', s.items.length === 8, s.toast); clean(lab, page);
}
