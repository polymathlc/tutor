import { start, press, choose, ended, marks, until, paper, ink, KEY } from '../help-marking.mjs';
import { book, openBook, btn, mistake, mcq, poll, picture } from '../practice-help.mjs';
import { quiet, Q, R, table, shown, line, usage } from '../marks-kit.mjs';
const subj = async (lab, o) => { const kid = await lab.student({ subject: o.subject }), id = await lab.worksheet(kid, { name: o.name, subject: o.subject, level: 'P5', pageCount: o.pages || 1, pdf: o.pdf, body: { annotations: Array.from({ length: o.pages || 1 }, (_, i) => ink(i + 1)), hints: [], chat: [], marking: { items: [] }, key: { ...KEY, ...(o.key || {}) } } }), page = await lab.page({ user: kid, ...(o.page || {}) }); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); return { kid, id, page }; };

/* Every tick beside its own answer, at every size, in both engines. */
async function pins(lab, engine) {
  table(lab, { 1: [Q('1', 'correct', '2/2', { at: [180, 880] }), Q('2', 'wrong', '0/2', { at: [330, 100] }), Q('3', 'partial', '1/2', { at: [480, 995] }), Q('4', 'correct', '2/2', { at: [500, 940] }), Q('5', 'correct', '1/1', { at: [2, 2] }), Q('6', 'wrong', '0/1', { at: [998, 500] }), Q('7', 'wrong', '0/1', { at: [1200, 500] }), Q('8', 'wrong', '0/1', { at: [] })], 2: [Q('9', 'correct', '2/2', { at: [330, 100] })] });
  const { page } = await start(lab, { pages: 2, page: { size: 'ipad', engine } }); await press(page); await ended(lab, page); await page.evaluate(() => { document.querySelector('.adv-celebration')?.remove(); closeBuddy(); });
  const where = () => page.evaluate(() => [...document.querySelectorAll('g[data-mark]')].map(g => { const it = marking.items[+g.dataset.mark], p = pages.find(x => x.num === (it.atPage || it.page)), s = p.svg.getBoundingClientRect(), d = g.querySelector('.markPin').getBoundingClientRect(); return { n: it.number, dx: Math.round(d.left - s.left - s.width * it.at.x / 1000), dy: Math.round((d.top + d.bottom) / 2 - s.top - s.height * it.at.y / 1000), w: Math.round(d.width), h: Math.round(d.height), out: d.left < s.left - 1 || d.right > s.right + 1 || d.top < s.top - 14 || d.bottom > s.bottom + 14 }; }));
  for (const z of [0.5, 1, 2, 4]) { await page.evaluate(k => zoomBy(k / scale), z); await lab.wait(900); const w = await where(); lab.note(z, await page.evaluate(() => scale), JSON.stringify(w)); lab.ok(engine + ' ' + z + ': each tick on its spot', w.length === 7 && w.every(p => Math.abs(p.dy) <= 3 && (Math.abs(p.dx) <= 3 || Math.abs(p.dx + p.w) < p.w) && !p.out), w); await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); await lab.wait(300); await lab.shot(page, engine + '-pins-' + z); }
  quiet(lab, page);
}
export const pinsChromium = lab => pins(lab, 'chromium');
export const pinsSafari = lab => pins(lab, 'webkit');

/* From the marked worksheet straight to the mistake book, by the button in the header. */
export async function theTrackerKnowsThePaperJustMarked(lab) {
  table(lab, { 1: [Q('1', 'wrong', '0/2', { topic: '', lo: 'wat-change' }), Q('2', 'correct', '2/2', { y: 1, lo: 'wat-change' }), Q('3', 'correct', '2/2', { y: 2, lo: 'wat-evap' })] });
  const { kid, page } = await subj(lab, { name: 'Science SA2', subject: 'science' }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid)).length === 1);
  await page.evaluate(() => document.querySelector('.adv-celebration')?.remove()); await page.click('#mistakesBtn'); await lab.until(page, () => view === 'mistake'); await lab.wait(8000); const t = await lab.text(page, '#lotHost'); lab.note((t || '').slice(0, 500)); lab.note(await page.evaluate(() => worksheets.map(w => [w.name, w.score, !!w.diagnostic])));
  lab.ok('after 8 s it shows 67% and one marked paper', /67%/.test(t) && /across 1 marked paper/.test(t)); await lab.shot(page, 'straight-to-book'); quiet(lab, page);
}
/* Section A question 1 left blank, Section B question 1 marked; then A1 is done and the rest is marked. */
export async function remainingWithTwoSections(lab) {
  let turn = 1; const A = 'Section A. Which number is the largest of these four?', B = 'Section B. A baker had 72 tarts and packed them into boxes of 3.';
  marks(lab, () => R([Q('1', turn === 1 ? '' : 'wrong', '0/1', { question: A }), Q('2', 'correct', '1/1', { y: 1, question: 'Section A. Round 4 582 to the nearest hundred.' }), Q('1', 'correct', '3/3', { y: 4, question: B })]));
  const { page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); lab.note(await shown(page));
  turn = 2; await lab.write(page, 1, [[60, 600], [200, 605], [300, 600]]); await choose(page, 'Mark remaining'); await lab.until(page, () => marking.running); await ended(lab, page);
  const s = await page.evaluate(() => marking.items.map(i => [i.number, i.question.slice(0, 9), i.verdict, i.marks])); lab.note(s, await line(page)); lab.ok('A1, A2 and B1, each with its own mark', s.length === 3 && s[0][1] === 'Section A' && s[0][2] === 'wrong' && s[2][1] === 'Section B' && s[2][3] === '3/3', s); quiet(lab, page);
}
/* The last question of a reply that was cut off is not a blank the child went past. */
export async function aCutOffQuestionIsNotSkipped(lab) {
  const full = R([Q('1', 'correct', '1/1'), Q('2', 'correct', '1/1', { y: 1 }), Q('3', 'correct', '2/2', { y: 2, question: 'Find the total number of beads in the bag.' })]);
  table(lab, { 1: () => full.slice(0, full.indexOf('"studentAnswer":"my answer to 3"')), 2: [Q('4', 'correct', '1/1')] });
  const { kid, page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page, 100000); await lab.wait(1000); lab.note(await shown(page), await line(page)); const b = await book(lab, kid.uid);
  lab.ok('question 3, which was answered, is not in the book as skipped', !b.length, b.map(m => [m.number, m.skipped])); lab.note((await lab.text(page, '#markSummary')).slice(-120)); lab.note(await page.evaluate(() => [...document.querySelectorAll('.markPage')].map(b => b.title))); await lab.shot(page, 'cut'); quiet(lab, page);
}
/* The practice window: multiple choice, a written one, a drawn one; and the printed sheet. */
export async function practiceAndPaper(lab) {
  const kid = await lab.student({ subject: 'math' });
  await mcq(lab, kid.uid, 0); await mistake(lab, kid.uid, { id: 'num', number: '2', ago: 1, type: 'mcq', question: 'How many sides has a triangle?', options: [{ label: '1', text: '3' }, { label: '2', text: '5' }, { label: '3', text: '7' }, { label: '4', text: '9' }], option: '', answer: '3', studentAnswer: '(2) 5' });
  await mistake(lab, kid.uid, { id: 'draw', number: '3', ago: 2, question: 'Match each shape to its name.', answer: 'A joins circle, B joins square.', studentAnswer: 'x', pic: '<b>3.</b> Match each shape to its name. A . . circle<br><br>B . . square' });
  await mistake(lab, kid.uid, { id: 'long', number: '4', ago: 3, question: 'A '.repeat(5) + 'very long question about beads. '.repeat(30), answer: '24 beads' });
  const page = await lab.page({ user: kid, size: 'ipad' }); await openBook(lab, page, 4); await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  await btn(page, 'Practise all', '#mistTools').click(); lab.note('order', await page.evaluate(() => prac.ids));
  await page.locator('#pracBody label', { hasText: '21' }).first().click(); await btn(page, 'Check', '#pracBody').click(); await lab.until(page, () => prac.revealed); lab.ok('MCQ right', await page.evaluate(() => prac.right === 1)); await lab.shot(page, 'mcq-right'); await btn(page, 'Next question', '#pracFoot').click();
  lab.note('mcq 2', (await lab.text(page, '#pracBody')).slice(0, 200)); await page.locator('#pracBody label', { hasText: '3' }).first().click(); await btn(page, 'Check', '#pracBody').click(); await lab.until(page, () => prac.revealed, null, 8000); lab.note('chose the 3-sided one:', (await lab.text(page, '#pracBody'))?.slice(0, 400)); lab.ok('the option that says 3 is right when the key is 3', await page.evaluate(() => prac.right === 2)); await lab.shot(page, 'mcq-key3'); await btn(page, 'Next question', '#pracFoot').click();
  await lab.wait(1200); await lab.shot(page, 'draw'); await btn(page, 'Show me the answer', '#pracFoot').click(); await btn(page, 'Next question', '#pracFoot').click(); await page.fill('#pracAnswer', '24'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed); await lab.shot(page, 'long'); await btn(page, 'Finish', '#pracFoot').click(); await lab.wait(300); lab.note('end', await lab.text(page, '#pracBody')); await lab.shot(page, 'practice-end'); await page.evaluate(() => pracClose());
  await page.evaluate(() => { mistFilter = 'all'; renderMistakes(); return mwsExport(['q0', 'num', 'draw', 'long'], true); }); await lab.wait(500); await page.emulateMedia({ media: 'print' }); lab.note('printed', await page.evaluate(() => [window.__printed, document.getElementById('mistSheet').innerText.slice(0, 1500)])); await lab.shot(page, 'sheet', { full: true }); await page.emulateMedia({ media: 'screen' }); quiet(lab, page);
}
/* Sorting and filters, counted by hand; and the Clean | Original switch. */
export async function theBookSorted(lab) {
  const kid = await lab.student({ subject: 'both' }), D = 1440, up = async (n, html) => { const p = 'tutor-mistakes/' + kid.uid + '/' + n + '.jpg'; await lab.bucket.file(p).save(await picture(lab, html, 500, 200), { contentType: 'image/jpeg', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); return p; };
  const clean = await up('c', '<b>CLEAN DRAWING</b>'), orig = await up('o', '<b style="background:#ccc">OLD PHOTO</b>');
  const rows = [['a', 'P5', 'math', 0], ['b', 'P5', 'math', 3 * D], ['c', 'P5', 'science', 8 * D], ['d', 'P4', 'math', 1 * D], ['e', 'P4', 'science', 40 * D], ['f', '', 'math', 2 * D], ['g', 'P5', 'science', 0.01 * D]];
  for (const [id, level, subject, ago] of rows) await mistake(lab, kid.uid, { id, level, subject, ago, number: id, question: 'Question ' + id + ' about something.', topic: subject === 'math' ? 'Division' : 'Heat', cleared: id === 'b', ...(id === 'a' ? { blocks: [{ type: 'text', text: 'Question a about something.' }, { type: 'image', path: clean, orig }], clean: { v: 1, state: 'done', q: '' } } : {}) });
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await openBook(lab, page, 6); const ids = () => page.evaluate(() => [...document.querySelectorAll('#mistList .mistCard')].map(c => c.dataset.mid).join(''));
  const opts = s => page.evaluate(q => [...document.querySelector(q).options].map(o => o.textContent), s); const root = s => page.evaluate(q => { const n = document.querySelector(q); return n.tagName === 'SELECT' ? q : q + ' select'; }, s); const S = {}; for (const k of ['Sort', 'Level', 'Subject', 'Date']) S[k] = await root('#mist' + k + 'Sel');
  lab.note(await opts(S.Level), await opts(S.Subject), await opts(S.Date)); lab.note('topic order', await ids());
  const pick = async (k, v) => { await page.selectOption(S[k], v); await lab.wait(150); return ids(); };
  lab.ok('newest first', await pick('Sort', 'new') === 'agdfce' , await ids()); lab.ok('oldest first', await pick('Sort', 'old') === 'ecfdga', await ids()); lab.note('level', await pick('Sort', 'level')); lab.note('subject', await pick('Sort', 'subject')); await pick('Sort', 'new');
  lab.ok('P4 only', await pick('Level', 'P4') === 'de', await ids()); lab.ok('P4 science', await pick('Subject', 'science') === 'e', await ids()); await pick('Level', 'all'); lab.ok('science', await ids() === 'gce', await ids()); await pick('Subject', 'all'); lab.ok('last 7 days', await pick('Date', 'week') === 'agdf', await ids()); lab.note(await opts(S.Date)); await pick('Date', 'all');
  await lab.shot(page, 'book-filters', { full: true }); const pic = () => page.evaluate(() => { const c = document.querySelector('.mistCard[data-mid=a]'); return [c.querySelector('img')?.src.slice(-60), [...c.querySelectorAll('.mcSide')].map(b => b.textContent + b.getAttribute('aria-pressed')).join()]; }); const p1 = await pic(); await page.locator('.mistCard[data-mid=a] .mcSide', { hasText: 'Original' }).click(); await lab.wait(1200); const p2 = await pic(); lab.note(p1, p2); lab.ok('the switch changes the picture', p1[0] !== p2[0] && /Originaltrue/.test(p2[1])); quiet(lab, page);
}
