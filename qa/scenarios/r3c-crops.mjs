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
async function crops(lab, name, kidOpts = {}) {
  const kid = await lab.student(), spec = LIST[name]; marks(lab, p => JSON.stringify({ questions: spec.of(p) }));
  const inks = Array.from({ length: spec.pages }, (_, i) => ({ id: 'i' + i, page: i + 1, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y: 150 }, { x: 140, y: 160 }] }));
  const { page } = await K.open(lab, kid, name, { pages: spec.pages, annotations: inks, opts: kidOpts }); await page.evaluate(() => openBuddy('marking')); await press(page); await ended(lab, page); const want = Array.from({ length: spec.pages }, (_, i) => spec.of(i + 1).length).reduce((a, b) => a + b);
  await until(async () => { const b = await book(lab, kid.uid); return b.length >= want && b.every(m => m.imagePath); }, 40000); await lab.wait(1500);
  const b = (await book(lab, kid.uid)).sort((x, y) => x.page - y.page || Number(x.number) - Number(y.number)), items = [], bad = []; lab.ok(name + ': every wrong question is in the book', b.length === want, [b.length, want]);
  for (const m of b) { if (!m.imagePath) { bad.push([m.number, 'no picture']); continue; } const url = 'data:image/jpeg;base64,' + (await lab.bucket.file(m.imagePath).download())[0].toString('base64'), s = await K.measure(page, url); if (s.green.length !== 1) bad.push([m.number, m.shot, 'squares ' + s.green.length, s.W + 'x' + s.H]); items.push([`p${m.page} Q${m.number} ${m.shot} ${s.W}x${s.H}`, url]); }
  lab.ok(name + ': each picture holds its own question and no other', !bad.length, bad); await K.wall(lab, 'crops-' + name, items, 260); K.quiet(lab, page);
}
export const turnedCrops = lab => crops(lab, 'turned.pdf');
export const boxCrops = lab => crops(lab, 'boxes.pdf');
export const mixedCrops = lab => crops(lab, 'mixed.pdf');
export const columnCrops = lab => crops(lab, 'columns.pdf');
export const photoCrops = lab => crops(lab, 'photo-size.pdf');
export const scanCrops = lab => crops(lab, 'scan.pdf', { engine: 'webkit' });
/* The close-up a hint is asked about, on a page as big as a photo. */
export async function theCloseUp(lab) {
  const kid = await lab.student(), wall = []; for (const [n, x, y] of [['photo-size.pdf', 300, 2900], ['scan.pdf', 60, 640]]) { const { page } = await K.open(lab, kid, n, { pages: 2 }); const u = await page.evaluate(async ([a, b]) => { await ensurePageRaster(pages[0]); return hintImagesFor(pages[0], { x: a, y: b }).map(i => 'data:image/jpeg;base64,' + i.data); }, [x, y]); u.slice(0, 2).forEach((v, i) => wall.push([n + ' ' + ['close-up', 'whole'][i], v])); await page.context().close(); } await K.wall(lab, 'close-ups', wall, 330);
}
