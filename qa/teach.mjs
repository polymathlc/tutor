// helpers for the TEACH scenarios
export async function watchToasts(page) {
  await page.evaluate(() => { if (window.__toasts) return; window.__toasts = []; const t = document.getElementById('toast'); new MutationObserver(() => { const s = t.textContent; if (s && window.__toasts.at(-1) !== s) window.__toasts.push(s); }).observe(t, { childList: true, characterData: true, subtree: true }); });
}
export const toasts = page => page.evaluate(() => window.__toasts.splice(0));
export const toastText = page => page.evaluate(() => window.__toasts.join(' | '));
export const card = (page, name, scope = '#wsList') => page.locator(scope + ' .wsCard', { has: page.locator('h3', { hasText: name }) }).first();
export const cardBtn = async (page, name, btn, scope) => { const b = card(page, name, scope).locator('button', { hasText: btn }).first(); await b.scrollIntoViewIfNeeded().catch(() => {}); await b.click({ timeout: 8000 }); };
export const cardText = async (page, name, scope) => { const c = card(page, name, scope); return await c.count() ? (await c.innerText()).replace(/\s+/g, ' ') : null; };
export async function teacherPage(lab, o = {}) { await lab.teacher(); const p = await lab.page({ user: lab.TEACHER, size: 'laptop', ...o }); await watchToasts(p); p.on('dialog', d => { (p.dialogs ||= []).push(d.message()); (p.answer === false ? d.dismiss() : d.accept()).catch(() => {}); }); return p; }
export async function pupilPage(lab, kid, o = {}) { const p = await lab.page({ user: kid, ...o }); await watchToasts(p); p.on('dialog', d => { (p.dialogs ||= []).push(d.message()); d.accept().catch(() => {}); }); return p; }
export const keyBody = (pages = [], rows = [{ number: '1', answer: 'SECRET42', working: '', marks: '2' }], extra = {}) => ({ annotations: [], hints: [], marking: { items: [] }, chat: [], key: { pages, rows, path: '', name: '', scanned: true, shared: false, scanVersion: 2, scanCursor: 0, scanFound: [], scanPending: false, scanHoldFrom: 1, manualShown: [], ...extra } });
// a paper of three question pages and one key page (page 4), already checked
export async function paper(lab, name = 'Division practice', o = {}) {
  const pdf = o.pdf || await lab.pdf(3, { key: true });
  return lab.worksheet(lab.TEACHER, { name, pdf, pageCount: 4, body: keyBody(o.keyPages || [4]), ...o, extra: { keyPages: o.keyPages || [4], ...(o.extra || {}) } });
}
export const doc = async (lab, c, id) => { const d = await lab.db.collection(c).doc(id).get(); return d.exists ? d.data() : null; };
export const copies = async (lab, uid) => (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', uid).get()).docs.map(d => ({ id: d.id, ...d.data() }));
export async function setPaper(page, name, { level, lock } = {}) {
  await cardBtn(page, name, 'Set for my students');
  if (level) await page.locator('#pushGradeGrid').getByText(level).first().click();
  if (lock === false) await page.click('#pushLockOff');
  await page.click('#pushGo');
}
export const reload = async (lab, page) => { await page.reload({ waitUntil: 'load' }); await watchToasts(page); await page.waitForFunction(() => currentUser && !document.getElementById('homeSignedIn').classList.contains('hidden'), null, { timeout: 25000 }); await lab.wait(900); };
export const clean = (lab, ...pages) => { for (const p of pages) { lab.ok('no script errors', !p.errors.length, p.errors); const l = p.logs.filter(x => !/Failed to load resource|dropbox/i.test(x)); if (l.length) lab.note('logs', [...new Set(l)].slice(0, 8)); if (p.leaks.length) lab.note('leaks', [...new Set(p.leaks)].slice(0, 5)); } };
