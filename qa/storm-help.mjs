/* The wrecker's tools: a line that misbehaves in every way a school's does, the version before this one, a crash, a wrong clock. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
export const KEYED = { annotations: [], hints: [], marking: { items: [] }, chat: [], key: { pages: [], rows: [], scanned: true, scanVersion: 2, scanPending: false } };
export const pen = (id, y = 140) => ({ id, page: 1, type: 'pen', color: '#1A1A1A', width: 3, points: [{ x: 60, y }, { x: 200, y: y + 6 }] });
export const rnd = seed => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* v1.107.0, served beside the new one at the same address: `path: await old(lab)`. */
const OLD = '3410421d6c47e992c99aa29c529ba260635ae0df';
export function old(lab) {
  const dir = path.join(lab.root, 'qa/out/old1107');
  if (!fs.existsSync(dir + '/index.html')) {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync('bash', ['-c', `git cat-file -e ${OLD} 2>/dev/null || git fetch -q --depth=1 origin ${OLD}; git archive ${OLD} | tar x -C "${dir}"`], { cwd: lab.root, stdio: 'inherit' });
  }
  return '/qa/out/old1107/index.html';
}

/* The line of one page. mode: ok | dead (never answers) | slow | refuse | lost (it arrives, the answer does not) | twice | busy (503).
   only: a RegExp the address must match. What waits on a dead line goes through when it is mended, or is dropped. */
export async function line(page, only = /127\.0\.0\.1:(8080|9199)\//) {
  const n = { mode: 'ok', only, slow: 1500, held: [], hits: 0 };
  await page.route(/127\.0\.0\.1:(8080|9199)\/|firebasestorage\.googleapis\.com/, async r => {
    const q = r.request(), url = q.url();
    if (n.mode === 'ok' || q.method() === 'OPTIONS' || !n.only.test(url)) return r.fallback().catch(() => {});
    n.hits++; const oneShot = /:commit|:batchGet|:9199\//.test(url), mode = n.mode;
    if (mode === 'refuse') return r.abort('connectionfailed').catch(() => {});
    if (mode === 'dead') { await new Promise(go => n.held.push(go)); return (n.drop ? r.abort('connectionreset') : r.fallback()).catch(() => {}); }
    if (mode === 'slow') { await wait(n.slow * (0.4 + Math.random())); return r.fallback().catch(() => {}); }
    if (!oneShot) return r.fallback().catch(() => {});
    if (mode === 'busy') return r.fulfill({ status: 503, body: 'busy', headers: { 'Access-Control-Allow-Origin': '*' } }).catch(() => {});
    if (mode === 'lost') { try { await r.fetch(); } catch { /* */ } return r.abort('connectionreset').catch(() => {}); }
    if (mode === 'twice') { try { await r.fetch(); } catch { /* */ } return r.fallback().catch(() => {}); }
    return r.fallback().catch(() => {});
  });
  n.set = (m, o = {}) => { n.mode = m; Object.assign(n, o); if (m !== 'dead') n.held.splice(0).forEach(go => go()); };
  return n;
}
export const ids = async (lab, id) => ((await lab.saved(id))?.body?.annotations || []).map(a => a.id);
export const until = async (lab, ask, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await ask(); if (v) return v; await lab.wait(200); } return false; };
export const words = page => page.evaluate(() => { if (window.__said) return; window.__said = []; const real = toast; toast = (m, ms) => { window.__said.push(m); return real(m, ms); }; });
export const said = page => page.evaluate(() => window.__said);
export const label = page => page.evaluate(() => document.getElementById('saveBtn').textContent);
export const saved = (lab, page, ms = 20000) => lab.until(page, () => !dirty && !savingNow && /Saved/.test(document.getElementById('saveBtn').textContent), null, ms);
export const noErrors = (lab, page, who = '') => lab.ok('no script errors' + (who && ' (' + who + ')'), !page.errors.length, page.errors.slice(0, 4));
export const draw = (page, id, y = 140) => page.evaluate(([i, yy]) => { pushUndo(); annotations.push({ id: i, page: 1, type: 'pen', color: '#1A1A1A', width: 3, points: [{ x: 60, y: yy }, { x: 220, y: yy + 5 }] }); renderAllOverlays(); setDirty(true); }, [id, y]);
/* Gone with no goodbye: no pagehide, nothing written on the way out. */
export async function crash(page) {
  await page.evaluate(() => { for (const t of ['pagehide', 'beforeunload', 'visibilitychange', 'unload']) { window.addEventListener(t, e => e.stopImmediatePropagation(), true); } }).catch(() => {});
  try { const c = await page.context().newCDPSession(page); await Promise.race([c.send('Page.crash').catch(() => {}), wait(500)]); } catch { /* webkit */ }
  await page.close().catch(() => {});
}
export async function set(lab, id = 'a1', o = {}) {
  const p = 'tutor-worksheets/' + id + '.pdf'; await lab.bucket.file(p).save(Buffer.from(await lab.pdf(o.pages || 1)), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
  await lab.db.collection('tutorAssignments').doc(id).set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: o.pages || 1, createdAt: lab.Timestamp.now(), ...o.extra });
}
/* What a pupil can see that is still "doing something". */
export const busy = page => page.evaluate(() => [...document.querySelectorAll('button,.toast.show,#toast.show,[role=status],.emptyPad,#upState,#markProgress.on')].filter(n => n.checkVisibility() && /…/.test(n.innerText || '')).map(n => (n.id || n.className) + ': ' + n.innerText.trim().slice(0, 90)));
