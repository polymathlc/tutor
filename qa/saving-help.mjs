/* Shared by qa/regress/saving*.mjs. */
export const KEYED = { annotations: [], hints: [], marking: { items: [] }, chat: [], key: { pages: [], rows: [], scanned: true, scanVersion: 2, scanPending: false } };
export const pen = (id, y = 140) => ({ id, page: 1, type: 'pen', color: '#1A1A1A', width: 3, points: [{ x: 60, y }, { x: 200, y: y + 6 }] });
export const COMMIT = /:8080\/.*:commit/, READ = /:8080\//, FILES = /:9199\//;
/* Requests that match wait at the gate until it is opened. */
export async function gate(page, match, want = () => true) {
  const g = { shut: true, seen: 0, held: [], refuse: false };
  await page.route(match, async r => {
    if (r.request().method() === 'OPTIONS' || !want(r.request()) || (!g.shut && !g.refuse)) return r.fallback().catch(() => {});
    g.seen++; if (g.refuse) return r.abort().catch(() => {});
    await new Promise(go => g.held.push(go)); await r.continue().catch(() => {});
  });
  g.open = () => { g.shut = false; g.held.splice(0).forEach(go => go()); };
  g.waiting = async (n = 1) => { for (let i = 0; i < 100 && g.held.length < n; i++) await new Promise(r => setTimeout(r, 60)); return g.held.length >= n; };
  return g;
}
export const line = (lab, page, y) => lab.write(page, 1, [[60, y], [240, y + 8]]);
export const ink = async (lab, id) => ((await lab.saved(id))?.body?.annotations || []).length;
/* Until the database says so. */
export const on = async (lab, ask, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ask()) return true; await lab.wait(200); } return false; };
export const quiet = (lab, page) => lab.until(page, () => !dirty && !savingNow && /Saved/.test(document.getElementById('saveBtn').textContent), null, 20000);
export const label = page => page.evaluate(() => document.getElementById('saveBtn').textContent);
export const listed = (lab, page, id) => lab.until(page, i => worksheets.some(w => w.id === i), id, 15000);
/* As a finger does it: the call is not waited for. */
export const tap = (page, id) => page.evaluate(i => { openWorksheet(i); }, id);
export const isOpen = (lab, page, id) => lab.until(page, i => view === 'ws' && currentDocId === i && pages.length > 0 && !wsKey.scanPending, id, 25000);
export const words = page => page.evaluate(() => { window.__said = []; const real = toast; toast = (m, ms) => { window.__said.push(m); return real(m, ms); }; });
export const said = page => page.evaluate(() => window.__said);
export const copy = (page, id) => page.evaluate(i => { const r = localStorage.getItem('polymath.tutor.unsaved:' + i); return r ? JSON.parse(JSON.parse(r).body).annotations.length : 0; }, id);
export const noErrors = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
export async function out(lab, page) { await page.click('#signOutBtn'); return lab.until(page, () => !currentUser, null, 15000); }
export async function into(lab, page, u) { await page.evaluate(x => { window.__qaUser = x; }, { sub: u.sub, uid: u.uid, email: u.email, name: u.name }); await page.click('#signInBtn2'); return lab.until(page, i => currentUser && currentUser.uid === i && worksheetsLoaded, u.uid, 20000); }
