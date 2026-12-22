// Helpers for the worksheet/writing scenarios.
export const KEY = { scanVersion: 2, scanned: true, pages: [], rows: [] };
export const body = (annotations = [], more = {}) => ({ annotations, hints: [], marking: { items: [] }, chat: [], key: KEY, ...more });
export const pen = (page, x, y, w = 60, id = 'p' + Math.random().toString(36).slice(2, 9), color = '#1A1A1A') => ({ id, page, color, width: 3, type: 'pen', points: Array.from({ length: 24 }, (_, i) => ({ x: +(x + i * w / 23).toFixed(2), y: +(y + Math.sin(i / 2) * 8).toFixed(2) })) });
export async function open(lab, { size = 'ipadWide', annotations = [], pages = 3, engine, kid, pdf, id, dark, context, name = 'Division practice', extra = {} } = {}) {
  kid = kid || await lab.student({ name: 'Caius Tan' });
  id = id || await lab.worksheet(kid, { pageCount: pages, pdf, body: body(annotations), name, extra });
  const page = await lab.page({ user: kid, size, engine: engine || lab.engine || 'chromium', dark, context });
  const listed = await lab.until(page, i => worksheets.some(w => w.id === i), id);
  try { await lab.openWs(page, id); } catch (e) { lab.note('could not open', { listed, threw: await page.evaluate(() => [window.__openThrew, worksheets.length, assignmentsLoaded, (document.querySelector('#toast') || {}).textContent, view, currentDocId, pages.length]), logs: page.logs.slice(0, 12), errors: page.errors, leaks: page.leaks.slice(0, 5) }); throw e; }
  return { kid, id, page };
}
export const stored = async (lab, id) => { const d = (await lab.db.collection('tutorWorksheets').doc(id).get()).data(); if (!d) return null; if (d.bodyPath) return JSON.parse((await lab.bucket.file(d.bodyPath).download())[0].toString()); return d.body ? JSON.parse(d.body) : null; };
export const count = async (lab, id) => (await stored(lab, id))?.annotations.length;
// Screen point of a page unit
export const at = (page, n, x, y) => page.evaluate(([i, a, b]) => { const r = pages[i - 1].svg.getBoundingClientRect(), k = r.width / pages[i - 1].baseW; return [r.left + a * k, r.top + b * k, k]; }, [n, x, y]);
export const scrollTo = (page, n, y) => page.evaluate(([i, b]) => { const area = document.getElementById('viewerArea'), r = pages[i - 1].svg.getBoundingClientRect(), k = r.width / pages[i - 1].baseW, a = area.getBoundingClientRect(); area.scrollTop += r.top + b * k - a.top - a.height / 3; }, [n, y]);
export const drag = async (page, n, pts, steps = 6) => { const q = []; for (const p of pts) q.push(await at(page, n, ...p)); await page.mouse.move(q[0][0], q[0][1]); await page.mouse.down(); for (const p of q.slice(1)) await page.mouse.move(p[0], p[1], { steps }); await page.mouse.up(); };
export const tapAt = async (page, n, x, y) => { const p = await at(page, n, x, y); await page.mouse.click(p[0], p[1]); };
export const tool = (page, t) => page.click(`.toolBtn[data-tool="${t}"]`);
export const S = page => page.evaluate(() => ({ n: annotations.length, dirty, label: document.getElementById('saveBtn').textContent, saving: savingNow, fails: saveFails, undo: undoStack.length, redo: redoStack.length, tool, scale: +scale.toFixed(3), doc: currentDocId, view, toast: (document.querySelector('.toast.show, #toast') || {}).textContent }));
// The server has the write, the answer is slow to come back (or the write itself is slow to leave).
export const slowAck = (page, before, after) => page.evaluate(([b, a]) => { window.__wb = window.__wb || writeBody; const real = window.__wb; writeBody = async (...x) => { if (b) await new Promise(r => setTimeout(r, b)); await real(...x); if (a) await new Promise(r => setTimeout(r, a)); }; }, [before, after]);
export const refuse = page => page.evaluate(() => { window.__wb = window.__wb || writeBody; writeBody = async () => { await new Promise(r => setTimeout(r, 200)); throw Object.assign(new Error('The service is currently unavailable.'), { code: 'unavailable' }); }; });
export const normal = page => page.evaluate(() => { if (window.__wb) writeBody = window.__wb; });
export const clean = (lab, page) => { const known = page.errors.filter(e => /^msg is not defined/.test(e)), rest = page.errors.filter(e => !/^msg is not defined/.test(e)); if (known.length) lab.note('(known) msg is not defined x' + known.length); lab.ok('no other script errors', !rest.length, rest); const l = page.logs.filter(x => !/dropbox|Failed to load resource/.test(x)); if (l.length) lab.note('logs', l.slice(0, 8)); };
export const settle = (lab, page) => lab.until(page, () => !dirty && !savingNow && document.getElementById('saveBtn').textContent.includes('Saved'), null, 15000);
