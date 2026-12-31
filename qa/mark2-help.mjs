/* Shared by qa/regress/mark2.mjs and book2.mjs: a marker's reply written out row by row, and a line that can fail. */
import { start, press, choose, ended, marks, ink, KEY } from './help-marking.mjs';
import { book } from './practice-help.mjs';
export { start, press, choose, ended, marks, ink, KEY };
export { door, until } from './help-marking.mjs';
export { book, taken, openBook, btn, mistake, cleared } from './practice-help.mjs';
export const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
/* One question of a reply: Q('3(a)', 'partial', '1/2', { y: 2 }). An empty verdict is a blank. */
export const Q = (number, verdict, mk, { y = 0, ...x } = {}) => ({ continuation: false, number, page: 1, type: 'open', question: 'Question ' + number + ' asks something of its own about shape ' + number + '.', options: [], option: '', answer: '24 beads', explanation: 'Because 72 divided by 3 is 24.', studentAnswer: verdict ? 'my answer to ' + number : '', verdict, marks: mk, at: [200 + 100 * y, 600], feedback: verdict ? 'A word about ' + number + '.' : '', tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: 'Divide', ...x });
export const R = rows => JSON.stringify({ questions: rows });
/* What is said of each page: rows, a whole reply, or a function giving either. Change the object and the next reading changes. */
export const table = (lab, t) => marks(lab, p => { const v = typeof t[p] === 'function' ? t[p]() : t[p]; return typeof v === 'string' ? v : R(v || []); });
export const shown = page => page.evaluate(() => marking.items.map(i => (i.number || '-') + ':' + (i.marked ? i.verdict : 'blank') + ' ' + i.marks).join(' | '));
export const score = page => page.evaluate(() => { const m = markMarkTally(); return m.awarded + '/' + m.attempted; });
export const filed = async (lab, uid) => (await book(lab, uid)).map(m => m.number + (m.cleared ? ' done' : m.run ? ' once' : '')).sort().join();
/* More is written, and the paper is marked again. */
export async function again(lab, page, how = 'Remark all') {
  await lab.write(page, 1, [[60, 600], [200, 605], [300, 600]]); await choose(page, how);
  await lab.until(page, () => marking.running); return ended(lab, page);
}
/* A marked-up worksheet for a pupil the caller made. */
export async function sheet(lab, kid, { pages = 1, name = 'Division practice', subject = 'math', level = 'P5', pdf, page: o = {} } = {}) {
  const id = await lab.worksheet(kid, { name, subject, level, pdf, pageCount: pages, body: { annotations: Array.from({ length: pages }, (_, i) => ink(i + 1)), hints: [], chat: [], marking: { items: [] }, key: KEY } });
  const page = await lab.page({ user: kid, ...o }); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); return { id, page };
}
/* The line to the database: 'ok', 'refuse', or 'dead' (nothing ever answers, until it is 'ok' again). */
export async function net(page) {
  const n = { mode: 'ok', held: [] };
  await page.route(/127\.0\.0\.1:8080\//, async r => {
    if (n.mode === 'ok' || r.request().method() === 'OPTIONS') return r.fallback().catch(() => {});
    if (n.mode === 'refuse') return r.abort('connectionfailed').catch(() => {});
    await new Promise(go => n.held.push(go)); return r.fallback().catch(() => {});
  });
  n.set = m => { n.mode = m; if (m !== 'dead') n.held.splice(0).forEach(go => go()); }; return n;
}
