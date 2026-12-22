/* Shared by the HOME scenarios. */
export const KEYED = { annotations: [], hints: [], marking: { items: [] }, chat: [], key: { pages: [], rows: [], scanned: true, scanVersion: 2, scanPending: false } };
/* A knob on this page's connection to Firestore writes and to Storage. ms, or a function of the url. */
export async function net(page) {
  const n = { write: 0, get: 0, put: 0, read: 0, seen: [] };
  const hold = async (route, d) => { const ms = typeof d === 'function' ? d(route.request()) : d; if (ms) await new Promise(r => setTimeout(r, ms)); try { if (ms === -1) await route.abort(); else await route.continue(); } catch { /* page gone */ } };
  await page.route('http://127.0.0.1:9199/**', r => hold(r, r.request().method() === 'GET' ? n.get : r.request().method() === 'OPTIONS' ? 0 : n.put));
  await page.route('http://127.0.0.1:8080/**', r => hold(r, r.request().url().includes('/Write/') ? n.write : n.read));
  return n;
}
export const open = (page, name) => page.locator('.wsCard', { has: page.locator('h3', { hasText: name }) }).locator('button', { hasText: /^(Open|Start it|Carry on)$/ }).first();
export const doc = async (lab, id) => { const d = (await lab.db.collection('tutorWorksheets').doc(id).get()).data(); if (!d) return null; let b = {}; try { b = JSON.parse(d.body || '{}'); } catch { /* */ } return { ...d, b, ink: (b.annotations || []).length }; };
export const docs = async lab => (await lab.db.collection('tutorWorksheets').get()).docs.map(d => { const x = d.data(); let b = {}; try { b = JSON.parse(x.body || '{}'); } catch { /* */ } return { id: d.id, name: x.name, owner: x.ownerUid || null, pageCount: x.pageCount, storagePath: x.storagePath, assignmentId: x.assignmentId, level: x.level, subject: x.subject, ink: (b.annotations || []).length, cover: (x.cover || '').length }; });
export async function setPaper(lab, { id = 'set' + Math.random().toString(36).slice(2, 8), name = 'P5 Heat Practice', level = 'P5', subject = 'science', pdf, pageCount = 2, extra = {} } = {}) {
  pdf = pdf || await lab.pdf(pageCount); const storagePath = 'tutor-worksheets/' + id + '.pdf';
  await lab.bucket.file(storagePath).save(pdf, { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
  await lab.db.collection('tutorAssignments').doc(id).set({ active: true, name, level, subject, topic: 'Heat', guidance: 'method', guidanceLocked: true, storagePath, keyPages: [], keyRows: [], keyScanVersion: 2, pageCount, createdAt: lab.Timestamp.now(), ...extra });
  return id;
}
export const state = page => page.evaluate(() => ({ view, doc: currentDocId, title: document.getElementById('wsTitle').innerText, pages: pages.length, shown: [...document.querySelectorAll('#pagesContainer .pageWrap')].filter(p => p.style.display !== 'none').map(p => p.querySelector('.pageNumTag').textContent), ink: annotations.length, dirty, save: document.getElementById('saveBtn').textContent, pending: wsKey.scanPending, paused: wsKey.scanPaused, status: (document.getElementById('keyScanStatus') || {}).hidden === false ? document.getElementById('keyScanStatus').textContent : '', chip: document.getElementById('keyChip').textContent, toast: document.getElementById('toast').classList.contains('show') ? document.getElementById('toast').textContent : '' }));
export const toast = page => page.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; });
/* Every toast from now on, in page.__toasts */
export const watchToasts = page => page.evaluate(() => { window.__toasts = []; const t = document.getElementById('toast'); new MutationObserver(() => { const s = t.textContent; if (window.__toasts.at(-1) !== s) window.__toasts.push(s); }).observe(t, { childList: true, characterData: true, subtree: true }); });
export const toasts = page => page.evaluate(() => window.__toasts);
export const clean = (lab, page, extra = /^$/) => { lab.ok('no script errors', !page.errors.length, page.errors); const l = page.logs.filter(x => !/dropbox|ERR_FAILED/i.test(x) && !extra.test(x)); if (l.length) lab.note('logs', l.slice(0, 6)); };
