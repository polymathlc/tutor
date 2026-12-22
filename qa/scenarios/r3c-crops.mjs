/* The picture of each wrong question in the mistake book: the right question, whole, the right way up. */
import * as K from '../r3-kit.mjs';
import { marks, press, ended, row, until } from '../help-marking.mjs';
import { book } from '../practice-help.mjs';
const beads = q => `A box holds ${q + 2} rows of ${q + 5} beads. How many beads are there?`;
const wrong = (n, words, y, more = {}) => row(1, 1, { number: String(n), question: words, verdict: 'wrong', marks: '0/2', at: [y, 500], ...more });
const LIST = {
  'turned.pdf': { pages: 4, of: p => [0, 1, 2].map(i => wrong((p - 1) * 3 + 1 + i, beads((p - 1) * 3 + 1 + i), 110 + i * 280)) },
  'boxes.pdf': { pages: 2, of: p => [0, 1, 2].map(i => wrong((p - 1) * 3 + 1 + i, beads((p - 1) * 3 + 1 + i), 110 + i * 280)) },
  'mixed.pdf': { pages: 5, of: p => [0, 1, 2].map(i => wrong((p - 1) * 3 + 1 + i, beads((p - 1) * 3 + 1 + i), 110 + i * 280)) },
  'columns.pdf': { pages: 2, of: p => p === 1 ? [1, 2, 3, 4].map(n => wrong(n, beads(n), n % 2 ? 170 : 550)) : [0, 1, 2, 3, 4, 5, 6, 7].map(i => wrong(i + 5, `${i + 12} x ${i + 3} =`, 120 + (i >> 1) * 178)) },
  'photo-size.pdf': { pages: 2, of: p => [0, 1, 2].map(i => wrong((p - 1) * 3 + 1 + i, 'Which material lets light through?', 100 + i * 278)) },
  'scan.pdf': { pages: 2, of: p => [0, 1, 2].map(i => wrong((p - 1) * 3 + 1 + i, 'Which material lets light through?', 100 + i * 278)) }
};
async function crops(lab, name, kidOpts = {}, noAi = false) {
  const kid = await lab.student(), spec = LIST[name]; marks(lab, p => JSON.stringify({ questions: spec.of(p) }));
  // where the AI says the question is, when the page has no words of its own: right, as a good reader would be
  lab.ai.clean.read = (words, said) => { const n = Number(/number[^0-9]{0,12}(\d+)/i.exec(said)?.[1]) || 1, i = (n - 1) % 3; return { blocks: [{ type: 'text', text: words.trim() }], questionBox: [85 + i * 278, 40, 85 + i * 278 + 90, 960], questionPage: 1 }; }; if (noAi) lab.fn.studyBuddyMistake = async () => ({ status: 503, json: { error: { code: 'busy' } } });
  const inks = Array.from({ length: spec.pages }, (_, i) => ({ id: 'i' + i, page: i + 1, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y: 150 }, { x: 140, y: 160 }] }));
  const { page } = await K.open(lab, kid, name, { pages: spec.pages, annotations: inks, opts: kidOpts }); await page.evaluate(() => openBuddy('marking')); await press(page); await ended(lab, page); const want = Array.from({ length: spec.pages }, (_, i) => spec.of(i + 1).length).reduce((a, b) => a + b);
  await until(async () => { const b = await book(lab, kid.uid); return b.length >= want && b.every(m => m.imagePath && (noAi || m.clean?.state === 'done')); }, 45000); await lab.wait(1200);
  const b = (await book(lab, kid.uid)).sort((x, y) => x.page - y.page || Number(x.number) - Number(y.number)), items = [], bad = []; lab.ok(name + ': every wrong question is in the book', b.length === want, [b.length, want]);
  for (const m of b) { if (!m.imagePath) { bad.push([m.number, 'no picture']); continue; } const url = 'data:image/jpeg;base64,' + (await lab.bucket.file(m.imagePath).download())[0].toString('base64'), s = await K.measure(page, url); if (s.green.length !== 1) bad.push([m.number, m.shot, 'squares ' + s.green.length, s.W + 'x' + s.H]); items.push([`p${m.page} Q${m.number} ${m.shot} ${s.W}x${s.H}`, url]); }
  lab.ok(name + ': each picture holds its own question and no other', !bad.length, bad); await K.wall(lab, 'crops-' + name + (noAi ? '-noai' : ''), items, 260); K.quiet(lab, page); return { page, kid, b };
}
export const turnedCrops = lab => crops(lab, 'turned.pdf');
export const columnCrops = lab => crops(lab, 'columns.pdf');
export const photoCrops = lab => crops(lab, 'photo-size.pdf');
export const scanCrops = lab => crops(lab, 'scan.pdf', { engine: 'webkit' });
/* Questions that begin with a figure, a dollar sign or a Chinese word. */
LIST['sums.pdf'] = { pages: 1, of: () => ['Siti has 45 beads and Ali has 67. How many altogether?', '345 + 67 = ____', '$4.50 is shared by 3 boys. How much does each get?', 'Which number is a factor of 18?'].map((q, i) => wrong(i + 1, q, 130 + i * 208)) };
LIST['chinese-sums.pdf'] = { pages: 1, of: () => ['小明有五个苹果，他吃了两个，还剩几个？', '小华有八支铅笔，送给弟弟三支，还剩几支？', '妈妈买了十个鸡蛋，用了四个，还剩几个？'].map((q, i) => wrong(i + 1, q, 130 + i * 238)) };
export async function sumsCrops(lab) {
  const { page, b } = await crops(lab, 'sums.pdf'); await page.click('#mistakesBtn'); await lab.wait(1500); await lab.shot(page, 'book-sums', { full: true }); await sheet(lab, page, 'sheet-sums', b.map(m => m.id));
}
export async function sumsNoAi(lab) { const { page, b } = await crops(lab, 'sums.pdf', {}, true); await page.click('#mistakesBtn'); await lab.wait(1500); await lab.shot(page, 'book-sums-noai'); await sheet(lab, page, 'sheet-sums-noai', b.map(m => m.id)); await page.evaluate(id => pracStart([id]), b[0].id).catch(e => lab.note(e.message.slice(0, 90))); await lab.wait(1200); await lab.shot(page, 'practice-sums-noai'); }
/* With the AI working: a question that leans on a figure is shown as this picture, so the pupil sees three questions under one number. */
export async function sumsWithAFigure(lab) { const was = LIST['sums.pdf'].of; LIST['sums.pdf'].of = p => was(p).map((q, i) => i ? q : { ...q, question: 'The figure below shows some beads. How many altogether?' }); const { page, b } = await crops(lab, 'sums.pdf'); LIST['sums.pdf'].of = was; await page.click('#mistakesBtn'); await lab.wait(1200); await page.evaluate(id => pracStart([id]), b[0].id); await lab.wait(1200); await page.setViewportSize({ width: 820, height: 1180 }); await lab.wait(500); await lab.shot(page, 'practice-figure'); lab.note(b.map(m => [m.number, m.blocks?.length, m.shot, m.clean?.state, m.clean?.q])); }
export const chineseCrops = lab => crops(lab, 'chinese-sums.pdf');
async function sheet(lab, page, name, ids) { await page.evaluate(l => new Promise(r => { window.print = () => r(); mwsExport(l, true); }), ids); await lab.wait(300); const out = await page.pdf({ preferCSSPageSize: true, format: 'A4' }), pics = await page.evaluate(async b => { const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b), c => c.charCodeAt(0)) }).promise, r = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 1 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; r.push(c.toDataURL('image/jpeg', .7)); } return r; }, out.toString('base64')); await K.wall(lab, name, pics.map((u, i) => ['sheet ' + (i + 1), u]), 330); await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); }
export async function theReportOnPaper(lab) { const { page } = await crops(lab, 'mixed.pdf'); await page.evaluate(() => { openReport(); }); await lab.wait(400); await lab.shot(page, 'report'); await page.evaluate(() => { window.print = () => {}; }); await page.click('#repPrint'); const out = await page.pdf({ preferCSSPageSize: true, format: 'A4' }); const pics = await page.evaluate(async b => { const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b), c => c.charCodeAt(0)) }).promise, r = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 1 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; r.push(c.toDataURL('image/jpeg', .7)); } return r; }, out.toString('base64')); await K.wall(lab, 'report-paper', pics.map((u, i) => ['sheet ' + (i + 1), u]), 330); }
/* The close-up a hint is asked about, on a page as big as a photo. */
export async function theCloseUp(lab) {
  const kid = await lab.student(), wall = []; for (const [n, x, y] of [['photo-size.pdf', 300, 2900], ['scan.pdf', 60, 640]]) { const { page } = await K.open(lab, kid, n, { pages: 2 }); const u = await page.evaluate(async ([a, b]) => { await ensurePageRaster(pages[0]); return hintImagesFor(pages[0], { x: a, y: b }).map(i => 'data:image/jpeg;base64,' + i.data); }, [x, y]); u.slice(0, 2).forEach((v, i) => wall.push([n + ' ' + ['close-up', 'whole'][i], v])); await page.context().close(); } await K.wall(lab, 'close-ups', wall, 330);
}
