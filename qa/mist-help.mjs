// Seeds and small helpers for the "after marking" scenarios. Not a scenario file.
export const errs = (lab, page) => { lab.ok('no script errors', !page.errors.length, page.errors); const l = page.logs.filter(x => !/Failed to load resource/.test(x)); if (l.length) lab.note('logs', l.slice(0, 12)); if (page.leaks.length) lab.note('leaks', page.leaks); };
let pics = {};
export async function picture(lab, html, w = 700, h = 260) {
  const k = html + w + h; if (pics[k]) return pics[k];
  const p = await lab.browser.newPage({ viewport: { width: w, height: h } });
  await p.setContent('<body style="margin:0;padding:18px;font:20px Georgia;background:#fff">' + html + '</body>');
  pics[k] = await p.screenshot({ type: 'jpeg', quality: 80 }); await p.close(); return pics[k];
}
// One mistake exactly as fileMistakes writes it. pic: html -> a real picture in Storage.
export async function mistake(lab, uid, o = {}) {
  const ref = lab.db.collection('users').doc(uid).collection('mistakes').doc(o.id || lab.db.collection('x').doc().id);
  const doc = { key: (o.docId || 'wsold') + '|' + (o.page || 1) + '|' + (o.number || '1'), docId: 'wsold', docName: 'Division practice', level: 'P5', subject: 'math', page: 1, number: '1',
    question: '3 equal groups contain 72 beads. How many beads are in each group?', type: 'open', options: [], option: '', studentAnswer: '72 / 3 = 23', answer: '24 beads', explanation: '72 divided by 3 is 24.',
    feedback: 'Look again at the last line.', verdict: 'wrong', skipped: false, marks: '1/2', topic: 'Division', lo: '', sylTopic: '', tag: '', tagWhy: '', keyed: false, blocks: [], imagePath: '', shot: '', cropV: 2, cleared: false,
    createdAt: lab.Timestamp.fromMillis(Date.now() - (o.ago || 0) * 60000) };
  const { pic, ago, id, ...rest } = o; Object.assign(doc, rest);
  if (pic) {
    const path = 'tutor-mistakes/' + uid + '/' + ref.id + '.jpg';
    await lab.bucket.file(path).save(await picture(lab, pic, o.picW, o.picH), { contentType: 'image/jpeg', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
    doc.imagePath = path; doc.shot = rest.shot || 'question';
  }
  delete doc.picW; delete doc.picH;
  await ref.set(doc); return ref.id;
}
export const openBook = async (lab, page, n = 1) => { await page.click('#mistakesBtn'); const ok = await lab.until(page, k => view === 'mistake' && mistakes.length >= k, n, 12000); await lab.wait(700); return ok; };
export const book = async (lab, uid) => (await lab.db.collection('users').doc(uid).collection('mistakes').get()).docs.map(d => ({ id: d.id, ...d.data() }));
export const btn = (page, text, root = '') => page.locator(root + ' button', { hasText: text }).first();
// What is really under the middle of an element: 'ok', or what covers it.
export const covered = (page, sel) => page.evaluate(s => { const n = typeof s === 'string' ? document.querySelector(s) : null; if (!n || !n.checkVisibility()) return 'not visible'; const r = n.getBoundingClientRect(); const out = []; for (const f of [0.15, 0.5, 0.85]) { const t = document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2); if (!t) out.push('off screen'); else if (!(n === t || n.contains(t) || t.contains(n))) out.push((t.className && t.className.baseVal !== undefined ? t.className.baseVal : t.className) || t.id || t.tagName); } return out.length ? out.join(' | ') : 'ok'; }, sel);
// Reload a page that is already signed in (the sign-in button flashes up for a moment, so do not press it).
export const again = async (lab, page) => { await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => currentUser && !document.getElementById('homeSignedIn').classList.contains('hidden'), null, { timeout: 20000 }); await lab.wait(1200); };
// The next pupil on the same device.
export const swapUser = async (lab, page, u) => { await page.evaluate(() => showView('home')); await page.locator('button', { hasText: 'Sign out' }).first().click(); await page.waitForFunction(() => !currentUser); await lab.wait(500); await page.evaluate(x => { window.__qaUser = x; }, { sub: u.sub, uid: u.uid, email: u.email, name: u.name }); await lab.signIn(page); await lab.wait(800); };
// openWorksheet ends by throwing (index.html, "return 'Could not open it: ' + msg"), so its promise is not trusted here.
export const openWs = async (lab, page, id) => { await page.evaluate(i => { openWorksheet(i).catch(() => {}); }, id); await lab.wsReady(page); };
