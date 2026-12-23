/* Shared by qa/regress/page5*.mjs. Not a scenario file. Made-up people only. */
import { KEYED, quiet as calm, words, said } from './saving-help.mjs';
export { KEYED, calm, words, said };
/* (Safari reports the database's own line, cut by a reload, as an error of the page.) */
export const noErrors = (lab, page) => { const e = page.errors.filter(x => !/access control checks/.test(x)); lab.ok('no script errors', !e.length, e); };
export const ink = (id, page = 1, y = 140) => ({ id, page, type: 'pen', color: '#1A1A1A', width: 3, points: [{ x: 60, y }, { x: 200, y: y + 6 }] });
export const box = (id, page, text) => ({ id, page, type: 'text', x: 90, y: 120, w: 200, h: 30, text, color: '#1A1A1A', fontSize: 16 });
export const where = page => page.evaluate(() => { const v = document.getElementById('viewerArea'), r = v.getBoundingClientRect(), p = pages.find(q => q.wrap.getBoundingClientRect().bottom > r.top + 60); return { doc: docName, page: p && p.num, top: Math.round(v.scrollTop) }; });
/* As a finger leaves it: page n under the top of the screen. */
export const goTo = async (lab, page, n) => { await page.evaluate(i => { const a = document.getElementById('viewerArea'); a.scrollTop += pages[i - 1].wrap.getBoundingClientRect().top - a.getBoundingClientRect().top + 40; }, n); await lab.wait(250); return where(page); };
export const open = async (lab, page, id) => { await page.evaluate(i => { openWorksheet(i); }, id); await lab.until(page, i => view === 'ws' && currentDocId === i && pages.length && !wsKey.scanPending, id, 25000); await lab.wait(350); return where(page); };
export const home = async (lab, page) => { await page.click('#backBtn'); await lab.until(page, () => view === 'home' && !savingNow); };
export const isHome = (lab, page) => lab.until(page, () => currentUser && worksheetsLoaded && assignmentsLoaded && _rosterRead && !_listGoing && view === 'home', null, 25000);
export const away = page => page.evaluate(() => { for (const [k, v] of [['hidden', true], ['visibilityState', 'hidden']]) Object.defineProperty(document, k, { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
export const back = page => page.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
/* The page's clock goes on by itself: minutes later, or a day. */
export const later = (page, ms) => page.evaluate(n => { const now = Date.now.bind(Date); Date.now = () => now() + n; }, ms);
export const marked = { score: { correct: 9, attempted: 12, last: false }, diagnostic: { subject: 'math', at: 1, rows: [{ t: '', lo: '', n: 'Division', q: 12, tot: 24, got: 18, att: 24, c: 9, p: 0, w: 3, b: 0 }] } };
