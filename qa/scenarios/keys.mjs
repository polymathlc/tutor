import { quiet, hear, said } from '../files-help.mjs';
const P = (size, body) => `<div style="font:${size}pt 'Times New Roman',Times,serif;line-height:1.35">${body}</div>`;
const q = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `<p>${a + i}. In 45 ${600 + i}, what does the digit 5 stand for?<br>(1) 5 ones &nbsp; (2) 5 tens &nbsp; (3) 5 hundreds &nbsp; (4) 5 thousands</p>`).join('');
/* An ordinary Singapore paper: the cover, then Booklet A, whose first page tells the pupil to shade the Optical Answer Sheet. */
export async function theOpticalAnswerSheetIsNotAKey(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await hear(page); const said_ = [];
  const forms = {
    'one line each, 12pt': [12, '<b>BOOKLET A</b><br>For each question from 1 to 28, four options are given.<br>One of them is the correct answer.<br>Make your choice (1, 2, 3 or 4).<br>Shade the correct oval (1, 2, 3 or 4) on the Optical Answer Sheet.<br>(56 marks)'],
    'PSLE Maths wording, 14pt': [14, 'Questions <b>1</b> to <b>10</b> carry 1 mark each. Questions <b>11</b> to <b>15</b> carry 2 marks each. For each question, four options are given. One of them is the correct answer. Make your choice (1, 2, 3 or 4) and shade your answer on the Optical Answer Sheet. All diagrams in this paper are not drawn to scale unless stated otherwise. (20 marks)'],
    'PSLE Science wording, 12pt': [12, 'For each question from 1 to 28, four options are given. One of them is the correct answer. Make your choice (1, 2, 3 or 4). Shade your answer on the Optical Answer Sheet. (56 marks)'],
    'PSLE Science wording, 14pt': [14, 'For each question from 1 to 28, four options are given. One of them is the correct answer. Make your choice (1, 2, 3 or 4). Shade your answer on the Optical Answer Sheet. (56 marks)'],
    'English wording, 12pt': [12, 'For each question from 1 to 10, four options are given. One of them is the correct answer. Make your choice (1, 2, 3 or 4) and shade your answer on the Optical Answer Sheet. (10 marks)'],
  };
  for (const [k, [size, words]] of Object.entries(forms)) {
    const pdf = await lab.pdf([P(size, '<h2 style="text-align:center">MERLION PRIMARY SCHOOL</h2><h3 style="text-align:center">PRELIMINARY EXAMINATION</h3><p>Name: ______________ ( &nbsp; )</p><p>Class: Primary 6 ____</p>'), P(size, words + q(1, 6)), P(size, q(7, 12))]), id = await lab.worksheet(kid, { name: k, pdf });
    await page.evaluate(() => { worksheetsLoaded && loadWorksheets(); }); await lab.openWs(page, id); await lab.until(page, () => !wsKey.scanPending, null, 20000);
    const r = await page.evaluate(async () => ({ hidden: wsKey.pages, chip: document.getElementById('keyChip').textContent, seen: studentPages().map(p => p.num), text: (await pageText(pages[1])).split('\n').slice(0, 6).map(s => s.trim()) }));
    lab.ok(k + ': the pupil has every question page', !r.hidden.length, r); if (r.hidden.length && !said_.length) { said_.push(1); await lab.shot(page, 'oas-hidden'); }
    await page.click('#backBtn'); await lab.until(page, () => view === 'home');
  }
  quiet(lab, page);
}
theOpticalAnswerSheetIsNotAKey.limit = 200000;
