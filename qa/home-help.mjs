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
export const LOCKED_PDF = Buffer.from('JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgPDJiYWRkYjY0Nzg+Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQgMQovS2lkcyBbIDQgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9SZXNvdXJjZXMgPDwKPj4KL01lZGlhQm94IFsgMC4wIDAuMCA1OTUgODQyIF0KL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKNSAwIG9iago8PAovViAxCi9SIDIKL0xlbmd0aCA0MAovUCA0Mjk0OTY3MjkyCi9GaWx0ZXIgL1N0YW5kYXJkCi9PIDxlNWE4ZDI2ODdiZDlkMGNmZjk0NmI3YWM1NWY1MTA4MWRjZjBkMTE2NTU0YzRiZmNiMGE1ZTQ0NmY2OWVhNDhhPgovVSA8NzVmNDkzYjA2NTY0OTQzNjdiMzAzMDZhMzY5YTQ5NDFhZTJlNjJkMTMyNTQzYjIzOWQ3NDBmZWY0YTA5ZjQ2YT4KPj4KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxNSAwMDAwMCBuIAowMDAwMDAwMDU5IDAwMDAwIG4gCjAwMDAwMDAxMTggMDAwMDAgbiAKMDAwMDAwMDE2NyAwMDAwMCBuIAowMDAwMDAwMjYxIDAwMDAwIG4gCnRyYWlsZXIKPDwKL1NpemUgNgovUm9vdCAzIDAgUgovSW5mbyAxIDAgUgovSUQgWyA8MzQzMTM3MzMzMDMwNjUzMzYxMzIzMzYyNjY2NjMzMzk2MjY2NjQzNDY0Mzc2MTM5MzQzMTM0MzgzOTMxNjMzND4gPDM0MzEzNzMzMzAzMDY1MzM2MTMyMzM2MjY2NjYzMzM5NjI2NjY0MzQ2NDM3NjEzOTM0MzEzNDM4MzkzMTYzMzQ+IF0KL0VuY3J5cHQgNSAwIFIKPj4Kc3RhcnR4cmVmCjQ3NQolJUVPRgo=', 'base64');
export const clickUp = async (page, files, { name = '', key } = {}) => {
  await page.click('#uploadBtn'); if (name) await page.fill('#upName', name);
  if (key) { const [k] = await Promise.all([page.waitForEvent('filechooser'), page.click('#upKeyBtn')]); await k.setFiles(key); }
  const [c] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10000 }), page.click('#upGo')]); await c.setFiles(files);
};
export const file = (name, buffer, mimeType = 'application/pdf') => ({ name, mimeType, buffer: Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer) });
/* What iPads and laptops really draw with is narrower than the runner's own fallback font: Inter is SF's near twin. */
export const realFont = page => page.evaluate(async () => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap'; document.head.append(l); await new Promise(r => { l.onload = l.onerror = r; }); const s = document.createElement('style'); s.textContent = ':root{--font:Inter,sans-serif!important;--paper-font:Inter,sans-serif!important}'; document.head.append(s); await Promise.all(['400', '600', '700'].map(w => document.fonts.load(w + ' 16px Inter'))); return document.fonts.check('16px Inter'); });
export const paperSite = pdf => url => {
  if (url.includes('sgexam.com')) return new Response('<html><head><title>2026 P5 Maths SA2 Nan Hua - SG Exam</title></head><body><a href="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view">Download Paper</a></body></html>', { headers: { 'Content-Type': 'text/html' } });
  return new Response(pdf, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="Nan Hua P5 Maths.pdf"' } });
};
