import { quiet, hear, said, makePdf } from '../files-help.mjs';
const WORDS = {
  maths: 'Questions <b>1</b> to <b>10</b> carry 1 mark each. Questions <b>11</b> to <b>15</b> carry 2 marks each. For each question, four options are given. One of them is the correct answer. Make your choice (1, 2, 3 or 4). Shade the correct oval (1, 2, 3 or 4) on the Optical Answer Sheet.',
  science: 'For each question from 1 to 28, four options are given. One of them is the correct answer. Make your choice (1, 2, 3 or 4). Shade your answer on the Optical Answer Sheet.',
  english: 'For each question from 1 to 10, four options are given. One of them is the correct answer. Make your choice (1, 2, 3 or 4) and shade your answer on the Optical Answer Sheet. (10 marks)' };
const q = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `<p style="margin:14px 0">${a + i}. Which one of the following is a living thing?<br>(1) mould &nbsp; (2) paper &nbsp; (3) sand &nbsp; (4) a cup</p>`).join('');
const sheet = (size, pad, body, font = 'Times New Roman') => `<div style="font:${size}pt '${font}',Times,serif;line-height:1.3;padding:0 ${pad}px">${body}</div>`;
/* An ordinary Singapore paper: Booklet A's first page of questions tells the pupil to shade the Optical Answer Sheet. Of many ordinary sizes and margins, how many are taken for an answer key? */
export async function theOpticalAnswerSheetIsNotAKey(lab) {
  const kid = await lab.student({ subject: 'science' }), page = await lab.page({ user: kid }), made = [];
  for (const [k, w] of Object.entries(WORDS)) for (const font of ['Times New Roman', 'Arial']) for (const size of [11, 12, 13, 14]) for (const pad of [0, 20, 40, 60]) made.push({ k, font, size, pad, html: sheet(size, pad, (k === 'science' ? '<b>Booklet A (56 marks)</b><br>' : '') + w + q(1, 4), font) });
  const all = await lab.pdf(made.map(m => m.html)); const r = await page.evaluate(async b64 => { const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)) }).promise, out = []; for (let i = 1; i <= d.numPages; i++) { const t = await pageText({ page: await d.getPage(i) }); out.push([keyPageLooksLikeKey(t), t.split('\n').map(s => s.trim()).filter(Boolean).find(s => /Answer Sheet/.test(s)) || '']); } return out; }, all.toString('base64'));
  const bad = made.map((m, i) => ({ ...m, hit: r[i] })).filter(m => m.hit[0]); lab.note('pages', r.length, 'of', made.length, 'taken for a key:', bad.length); for (const k of Object.keys(WORDS)) lab.note(k, bad.filter(b => b.k === k).length, 'of', made.filter(b => b.k === k).length, bad.filter(b => b.k === k).slice(0, 3).map(b => [b.font, b.size, b.pad, b.hit[1]]));
  lab.ok('no page of questions is taken for an answer key', !bad.length, bad.length + ' of ' + made.length);
  const pick = bad.find(b => b.k === 'science') || bad[0]; if (!pick) return;
  // …and what the pupil then sees, on a real upload with the AI answering that every page is questions
  await hear(page); lab.ai.paper = { subject: 'science', level: 'P6', title: 'P6 Science Prelim', school: 'Merlion Primary School', exam: true, topic: '', keyPages: [] };
  const paper = await lab.pdf([sheet(12, 0, '<h2>MERLION PRIMARY SCHOOL</h2><h3>PRELIMINARY EXAMINATION</h3><h3>PRIMARY 6 SCIENCE</h3><p>Name: ______________</p>'), pick.html, sheet(12, 0, q(5, 9))]); await lab.upload(page, { pdf: paper, name: '' }); await lab.wsReady(page); await lab.until(page, () => !wsKey.scanPending, null, 20000); await lab.wait(800);
  const now = await page.evaluate(() => ({ hidden: wsKey.pages, chip: document.getElementById('keyChip').textContent, seen: studentPages().map(p => p.num) })); lab.ok('the pupil has questions 1 to 4', now.seen.join() === '1,2,3', now); lab.note(await said(page)); await lab.shot(page, 'oas-hidden'); quiet(lab, page);
}
/* The key at the back, in the middle, nowhere, everywhere; scanned (no words in the file) and typed. */
async function whereTheKeyIs(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await hear(page); lab.ai.paper = {};
  const pg = (n, t) => ({ w: 595, h: 842, title: t || 'Section ' + n, lines: t ? Array.from({ length: 12 }, (_, i) => `${i + 1}. ${(i % 4) + 1}`) : ['1. How many beads are there?', '2. Work out 72 / 3.'] });
  const cases = [['typed, at the back', 6, [6], true], ['typed, in the middle', 8, [4, 8], true], ['scan, at the back', 6, [5, 6], false], ['scan, in the middle', 12, [6, 12], false], ['no key', 5, [], false], ['only a key', 2, [1, 2], true]];
  for (const [what, n, key, typed] of cases) {
    lab.ai.keyPage = i => ({ kind: key.includes(i) ? 'key' : 'question', confidence: 0.98 }); const pdf = makePdf(Array.from({ length: n }, (_, i) => pg(i + 1, typed && key.includes(i + 1) ? 'Answer Key' : '')));
    await lab.upload(page, { pdf, name: what }); await lab.wsReady(page); await lab.until(page, () => !wsKey.scanPending, null, 30000); const r = await page.evaluate(() => ({ hidden: wsKey.pages.join(), seen: studentPages().map(p => p.num).join(), chip: document.getElementById('keyChip').textContent })); lab.note(what, 'key is', key.join(), r, await said(page));
    lab.ok(what + ': the key is away and the questions are there', what === 'only a key' ? r.seen === '1,2' : r.hidden === key.join(), r); await page.evaluate(() => performSave(true)); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(300);
  }
  quiet(lab, page);
}
whereTheKeyIs.limit = 200000;
/* The AI is slow: how long is the page blank, and what does the pupil read meanwhile? */
async function aSlowCheck(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid, size: 'ipad' }); await hear(page); lab.ai.times.chatFirst = 12000; const t = Date.now(); await lab.upload(page, { name: 'Slow', pdf: makePdf(Array.from({ length: 3 }, () => ({ w: 595, h: 842 }))) }); await lab.until(page, () => view === 'ws', null, 15000); await lab.wait(1500); await lab.shot(page, 'slow-2s'); await lab.wait(9000); await lab.shot(page, 'slow-10s'); const b = page.locator('#keyScanShow'); const v = await b.isVisible(); lab.ok('after ten seconds there is a way to the pages', v); if (v) { await b.click(); await lab.wait(1200); lab.ok('and it works', await page.evaluate(() => studentPages().length) === 3); await lab.shot(page, 'slow-shown'); } lab.note(await said(page), Date.now() - t); await lab.write(page, 1); await lab.wait(26000); lab.ok('what was written is still there and its page too', await page.evaluate(() => annotations.length === 1 && studentPages().some(p => p.num === 1))); quiet(lab, page);
}

/* The teacher sets that paper for the class: can a pupil do questions 1 to 4? */
export async function aSetPaperKeepsItsQuestions(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await hear(T); lab.ai.paper = { subject: 'science', level: 'P6', title: 'P6 Science Prelim', school: 'Merlion Primary School', exam: true, topic: '', keyPages: [] };
  const pdf = await lab.pdf([sheet(12, 0, '<h2>MERLION PRIMARY SCHOOL</h2><h3>PRIMARY 6 SCIENCE</h3>'), sheet(12, 0, '<b>Booklet A (56 marks)</b><br>' + WORDS.science + q(1, 4)), sheet(12, 0, q(5, 9))]); await lab.upload(T, { pdf, name: '' }); await lab.until(T, () => assignments.length > 0, null, 40000); lab.note(await said(T)); const a = (await lab.db.collection('tutorAssignments').get()).docs.map(d => d.data())[0]; lab.note('set with key pages', a?.keyPages);
  const kid = await lab.student({ level: 'P6', subject: 'science' }), P = await lab.page({ user: kid }); await lab.until(P, () => assignmentsForMe().length > 0); await P.locator('#wsList .wsCard button', { hasText: 'Start it' }).first().click(); await lab.until(P, () => view === 'ws' && currentDocId && !wsKey.scanPending, null, 30000); await lab.wait(1000); const r = await P.evaluate(() => ({ seen: studentPages().map(p => p.num), chip: document.getElementById('keyChip').textContent })); lab.ok('the pupil has questions 1 to 4', r.seen.join() === '1,2,3', r); await P.click('#keyChip'); await lab.wait(400); await lab.shot(P, 'set-oas'); lab.note('tapping the chip', await P.evaluate(() => document.getElementById('toast').textContent), await P.evaluate(() => !!document.querySelector('#keyModal.open'))); quiet(lab, P); quiet(lab, T);
}
