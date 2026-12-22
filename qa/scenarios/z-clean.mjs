import { open, press, finished, marks, row, clean } from '../help.mjs';
import { errs, mistake, openBook, book, btn, again } from '../mist-help.mjs';
import { sheet, cleanAi, settled } from '../clean-help.mjs';
const wrong = p => JSON.stringify({ questions: [row(p, 1, { number: String(p * 3 - 1), question: 'The set-up below was left in the sun for two hours. What happens to the water level?', answer: 'It falls.', studentAnswer: 'It rises.', verdict: 'wrong', marks: '0/2', topic: 'Heat', feedback: 'Where does the water go?', explanation: 'The water gained heat and evaporated.' })] });
const paper = async (lab, n) => lab.pdf(Array.from({ length: n }, (_, i) => sheet(i * 3 + 2)));
const has = async (lab, p) => (await lab.bucket.file(p).exists())[0];
const card = '#mistList .mistCard';

// Marked, filed, read, cut, redrawn, checked, shown: with the real database, the real files and this repository's own function.
export async function allTheWay(lab) {
  marks(lab, wrong); cleanAi(lab);
  const { kid, id, page } = await open(lab, { pages: 3, pdf: await paper(lab, 3), subject: 'science', name: 'Term 4 Science' });
  await press(page); lab.ok('marked', await finished(lab, page)); const t = Date.now();
  lab.ok('all three are in the book as soon as the marks are up', (await book(lab, kid.uid)).length === 3, (await book(lab, kid.uid)).length);
  lab.ok('each has a picture within seconds', await lab.until(page, () => mistakes.length === 3 && mistakes.every(m => m.imagePath), null, 15000)); lab.note('pictures after ms', Date.now() - t);
  lab.ok('all three are cleaned up', await settled(lab, page, 3), await page.evaluate(() => mistakes.map(m => m.clean))); lab.note('after ms', Date.now() - t, lab.did);
  const b = await book(lab, kid.uid), files = b.flatMap(m => [m.imagePath, ...m.blocks.flatMap(x => [x.path, x.orig])]).filter(Boolean);
  lab.ok('read by the Plus model', lab.did.filter(x => x[0] === 'read').every(x => x[2] === 'gpt-6.3-astra') && b.every(m => m.clean.by === 'openai'));
  lab.ok('each keeps the clean one and the paper’s own', b.every(m => m.blocks.some(x => x.type === 'image' && x.path && x.orig)), b.map(m => m.blocks));
  lab.ok('every file is there', (await Promise.all(files.map(f => has(lab, f)))).every(Boolean), files);
  const [all] = await lab.bucket.getFiles({ prefix: 'tutor-mistakes/' + kid.uid + '/' }); lab.ok('and nothing is left over', all.length === new Set(files).size, all.map(f => f.name));
  lab.ok('the allowance was counted', (await lab.db.doc('users/' + kid.uid + '/serverStats/progress').get()).data()?.mistakeCleanReads === 3);
  await lab.wait(1500); const links = (await book(lab, kid.uid)).flatMap(m => [m.imageUrl, ...(m.figUrls || [])]); lab.ok('the teacher’s links open', links.length >= 6 && (await Promise.all(links.map(async u => (await fetch(u)).ok))).every(Boolean), links);
  await page.evaluate(() => { showView('mistake'); renderMistakes(); document.getElementById('mistFilters').scrollIntoView(); }); await lab.wait(1200); await lab.shot(page, 'ipad-clean', { quality: 70 });
  await page.locator(card + ' .mcSide', { hasText: 'Original' }).first().click(); await lab.wait(900); lab.ok('the original shows', await page.evaluate(() => document.querySelector('.mcSwitch .mcSide:nth-child(2)').getAttribute('aria-pressed') === 'true')); await lab.shot(page, 'ipad-original', { quality: 70 });
  await btn(page, 'Practise all', '#mistTools').click(); await lab.wait(900); await lab.shot(page, 'ipad-practise', { quality: 60 }); await page.evaluate(() => pracClose());
  await again(lab, page); await openBook(lab, page, 3); await lab.wait(800); lab.ok('Clean again next time', await page.evaluate(() => [...document.querySelectorAll('#mistList .mcSwitch .mcSide:nth-child(1)')].every(x => x.getAttribute('aria-pressed') === 'true')));
  lab.ok('nothing was paid for twice', lab.did.filter(x => x[0] === 'read').length === 3, lab.did.length); errs(lab, page);
  const phone = await lab.page({ user: kid, size: 'phone' }); await openBook(lab, phone, 3); await lab.wait(1000); await lab.shot(phone, 'phone-top', { quality: 60 }); await phone.evaluate(() => document.querySelector('#mistFilters').scrollIntoView()); await lab.wait(300); await lab.shot(phone, 'phone-bar', { quality: 60 }); await phone.evaluate(() => document.querySelector('.mcSwitch').scrollIntoView({ block: 'center' })); await lab.wait(300); await lab.shot(phone, 'phone-card', { quality: 60 }); lab.ok('nothing off the side', !(await lab.sideways(phone)).length, await lab.sideways(phone)); errs(lab, phone);
}
allTheWay.limit = 200000;
// The tab is closed in the middle of a redraw; the next visit finishes it, without reading the page again.
export async function tabClosedHalfWay(lab) {
  let slow = true; marks(lab, wrong); cleanAi(lab, { draw: async () => { if (slow) await lab.wait(60000); } });
  const { kid, page } = await open(lab, { pages: 1, pdf: await paper(lab, 1), subject: 'science' }); await press(page); await finished(lab, page);
  lab.ok('set out before the redraw is back', await lab.until(page, () => mistakes[0] && mistakes[0].blocks.length === 3, null, 20000)); await page.context().close(); slow = false;
  const ref = lab.db.collection('users').doc(kid.uid).collection('mistakes').doc((await book(lab, kid.uid))[0].id); await ref.update({ 'clean.run': Date.now() - 11 * 60000 });
  const two = await lab.page({ user: kid }); lab.ok('finished on the next visit', await settled(lab, two, 1)); lab.ok('the page was read once', lab.did.filter(x => x[0] === 'read').length === 1, lab.did); errs(lab, two);
}
// OpenAI has no credit: the backups read, the picture waits, the student still has the question.
export async function noCredit(lab) {
  marks(lab, (p, engine) => wrong(p)); const no = () => { throw lab.ai.fail(429, { error: { code: 'insufficient_quota', message: 'You exceeded your current quota' } }); };
  cleanAi(lab, { read: e => e === 'openai' ? no() : null, refine: e => e === 'openai' ? no() : null, compare: e => e === 'openai' ? no() : null, draw: async () => ({ status: 429, json: { error: { status: 'RESOURCE_EXHAUSTED', message: 'out of credit' } } }) });
  const { kid, page } = await open(lab, { pages: 1, pdf: await paper(lab, 1), subject: 'science' }); await press(page); await finished(lab, page);
  lab.ok('set out all the same', await lab.until(page, () => mistakes[0] && mistakes[0].blocks.length === 3 && !mistakes[0].clean.run, null, 40000), await page.evaluate(() => mistakes.map(m => m.clean))); const m = (await book(lab, kid.uid))[0]; lab.note(m.clean, m.blocks, lab.did); lab.ok('it says which engine read it', m.clean.by && m.clean.by !== 'openai', m.clean); lab.ok('the redraw waits its turn', m.clean.state === 'draw');
  await page.evaluate(() => showView('mistake')); await lab.wait(900); await lab.shot(page, 'no-credit'); errs(lab, page);
}
// The redraw changed a label, twice.
export async function changedRedraw(lab) {
  marks(lab, wrong); cleanAi(lab, { compare: () => ({ faithful: false, differences: ['"water" is missing'] }) });
  const { kid, page } = await open(lab, { pages: 1, pdf: await paper(lab, 1), subject: 'science' }); await press(page); await finished(lab, page); await settled(lab, page, 1); await page.evaluate(() => showView('mistake')); await lab.wait(900); await page.evaluate(() => document.querySelector('.mcNote').scrollIntoView({ block: 'center' })); await lab.wait(300); await lab.shot(page, 'kept-original');
  const m = (await book(lab, kid.uid))[0]; lab.ok('the paper’s own picture stays', m.blocks.some(b => b.kept === 'changed' && !b.orig), m.blocks); lab.ok('and the card says so', /did not match it/.test(await lab.text(page, '#mistList .mcNote'))); errs(lab, page);
}
// The bar, on a laptop, with a mixed book.
export async function bar(lab) {
  const kid = await lab.student(); const D = 1440;
  await mistake(lab, kid.uid, { id: 'a', number: '1', level: 'P5', subject: 'math', topic: 'Fractions', ago: 10 }); await mistake(lab, kid.uid, { id: 'b', number: '2', level: 'P4', subject: 'science', topic: 'Heat', question: 'Why does ice melt?', ago: 3 * D }); await mistake(lab, kid.uid, { id: 'c', number: '3', level: 'P6', subject: 'science', topic: 'Forces', question: 'Name the force.', ago: 12 * D }); await mistake(lab, kid.uid, { id: 'd', number: '4', level: 'P4', subject: 'math', topic: 'Division', question: 'Share 72 beads.', ago: 50 * D });
  const page = await lab.page({ user: kid, size: 'laptop' }); await openBook(lab, page, 4); const list = () => page.evaluate(() => [...document.querySelectorAll('#mistList .mistCard')].map(c => c.dataset.mid).join());
  await page.evaluate(() => document.getElementById('mistFilters').scrollIntoView()); await lab.wait(300); await lab.shot(page, 'bar-laptop', { quality: 70 });
  await page.selectOption('#mistSortSel', 'level'); await lab.wait(200); lab.ok('by level', await list() === 'b,d,a,c', await list()); await lab.shot(page, 'by-level', { quality: 60 }); await page.selectOption('#mistSortSel', 'old'); lab.ok('oldest first', await list() === 'd,c,b,a', await list());
  await page.selectOption('#mistLevelSel', 'P4'); lab.ok('P4', await list() === 'd,b'); await page.selectOption('#mistSubjectSel', 'math'); lab.ok('P4 maths', await list() === 'd'); await page.click('#mistClearBtn'); await page.selectOption('#mistDateSel', 'week'); lab.ok('last 7 days', await list() === 'b,a', await list()); errs(lab, page);
}
// An older question, cleaned up from the button; and cropped by hand afterwards.
export async function olderOne(lab) {
  cleanAi(lab); const kid = await lab.student(); const ws = await lab.worksheet(kid, { id: 'wsold1', pdf: await paper(lab, 1), pageCount: 1, subject: 'science' }); await mistake(lab, kid.uid, { id: 'o1', docId: ws, number: '2', subject: 'science', shot: 'page', cropV: 0, pic: 'A whole page', picH: 700 });
  const page = await lab.page({ user: kid }); await openBook(lab, page, 1); await lab.wait(2500); lab.ok('never started by itself', !lab.did.length, lab.did); await page.click('#mistCleanBtn'); lab.ok('cleaned up', await settled(lab, page, 1)); await lab.wait(500); const m = (await book(lab, kid.uid))[0]; lab.ok('off its own worksheet', m.blocks.some(b => b.orig), m.blocks); lab.ok('no button left', !(await page.locator('#mistCleanBtn').count())); errs(lab, page);
}
