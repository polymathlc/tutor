/* Shared by the teacher's scenarios. */
export async function open(lab, user, o = {}) { const p = await lab.page({ user, ...o }); await p.evaluate(() => { window.__said = []; const t = toast; toast = (m, n) => { window.__said.push(m); return t(m, n); }; }); return p; }
export const said = p => p.evaluate(() => window.__said.join(' | '));
export const keyed = (pages = [], rows = [{ number: '1', answer: 'SECRET42', working: '', marks: '2' }]) => ({ annotations: [], hints: [], marking: { items: [] }, chat: [], key: { pages, rows, path: '', name: '', scanned: true, shared: false, scanVersion: 2, scanCursor: 0, scanFound: [], scanPending: false, scanHoldFrom: 1, manualShown: [] } });
/* Three question pages and an answer page (page 4) on the teacher's own shelf. */
export const mine = async (lab, name, keyPages = [4], o = {}) => lab.worksheet(lab.TEACHER, { name, pdf: await lab.pdf(3, { key: true }), pageCount: 4, body: keyed(keyPages, keyPages.length ? undefined : []), ...o, extra: { keyPages } });
export const card = (p, name) => p.locator('#wsList .wsCard', { has: p.locator('h3', { hasText: name }) }).first();
export const tap = (p, name, btn) => card(p, name).locator('button', { hasText: btn }).first().click({ timeout: 8000 });
export const set = async (lab, p, name) => { await tap(p, name, 'Set for my students'); await p.click('#pushGo'); return lab.until(p, n => assignments.some(a => a.name === n), name); };
export const reach = (lab, p, name) => lab.until(p, n => [...document.querySelectorAll('#wsList .wsCard h3')].some(h => h.textContent.includes(n)), name);
