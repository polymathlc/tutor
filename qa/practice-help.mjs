// Seeds and small helpers for regress/practice*, board* and adventure*. Not a scenario file.
export const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
export async function picture(lab, html, w = 700, h = 260) {
  const p = await lab.browser.newPage({ viewport: { width: w, height: h } });
  await p.setContent('<body style="margin:0;padding:18px;font:20px Georgia;background:#fff">' + html + '</body>');
  const b = await p.screenshot({ type: 'jpeg', quality: 80 }); await p.close(); return b;
}
// One mistake as fileMistakes writes it. pic: html → a real picture in Storage.
export async function mistake(lab, uid, { id, pic, ago = 0, ...rest } = {}) {
  const ref = lab.db.collection('users').doc(uid).collection('mistakes').doc(id);
  const doc = { key: 'wsold|1|' + id, docId: 'wsold', docName: 'Division practice', level: 'P5', subject: 'math', page: 1, number: '1',
    question: '3 equal groups contain 72 beads. How many beads are in each group?', type: 'open', options: [], option: '', studentAnswer: '72 / 3 = 23', answer: '24 beads', explanation: '72 divided by 3 is 24.',
    feedback: '', verdict: 'wrong', skipped: false, marks: '1/2', topic: 'Division', lo: '', sylTopic: '', tag: '', tagWhy: '', keyed: false, blocks: [], imagePath: '', shot: '', cropV: 4, cleared: false,
    createdAt: lab.Timestamp.fromMillis(Date.now() - ago * 60000), ...rest };
  if (pic) {
    doc.imagePath = 'tutor-mistakes/' + uid + '/' + id + '.jpg'; doc.shot = 'question';
    await lab.bucket.file(doc.imagePath).save(await picture(lab, pic), { contentType: 'image/jpeg', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
  }
  await ref.set(doc); return id;
}
export const mcq = (lab, uid, i) => mistake(lab, uid, { id: 'q' + i, number: String(i + 1), ago: i, type: 'mcq', question: 'Which is the largest number? (' + i + ')', options: [{ label: '1', text: '12' }, { label: '2', text: '21' }, { label: '3', text: '20' }, { label: '4', text: '19' }], option: '2', answer: '(2) 21', studentAnswer: '(1) 12' });
// The book as the pupil has it: one they took out leaves a note behind (`removed`), which `taken` answers.
const rows = async (lab, uid) => (await lab.db.collection('users').doc(uid).collection('mistakes').get()).docs.map(d => ({ id: d.id, ...d.data() }));
export const book = async (lab, uid) => (await rows(lab, uid)).filter(m => !m.removed);
export const taken = async (lab, uid) => (await rows(lab, uid)).filter(m => m.removed);
export const cleared = async (lab, uid, id) => { for (let i = 0; i < 40; i++) { if ((await book(lab, uid)).find(m => m.id === id)?.cleared) return true; await lab.wait(150); } return false; };
// 📕 Right once is not out: it is put away for two weeks (mistake-rule.js), until the start of the 14th day after this one.
export const once = async (lab, uid, id) => { for (let i = 0; i < 40; i++) { const m = (await book(lab, uid)).find(x => x.id === id), days = m ? (m.due - Date.now()) / 864e5 : 0; if (m && m.run === 1 && !m.cleared && days > 12.9 && days <= 14.1) return true; await lab.wait(150); } return false; };
// …and those two weeks have gone by, in the book and on the pupil's screen.
export const fortnight = async (lab, page, uid, ...ids) => { for (const id of ids) await lab.db.collection('users').doc(uid).collection('mistakes').doc(id).update({ due: Date.now() - 60000 }); await page.evaluate(() => loadMistakes(true)); return lab.until(page, l => l.every(i => MistakeRule.stateOf(mistakeById(i), Date.now()) === 'back'), ids); };
export const openBook = async (lab, page, n) => { await page.click('#mistakesBtn'); return lab.until(page, k => view === 'mistake' && mistakes.length >= k && document.querySelectorAll('#mistList .mistCard').length >= k, n); };
export const btn = (page, text, root = '') => page.locator(root + ' button', { hasText: text }).first();
// The marking of one retry, slowed down so that something can happen meanwhile.
export const marks = (lab, ms, reply = { verdict: 'correct', feedback: 'Well done.' }) => { const old = lab.ai.chat; lab.ai.chat = async (b, e) => { if (!String(b.messages.find(m => m.role === 'system')?.content || '').includes('marking one question a student has come back to')) return old(b, e); await lab.wait(ms); return JSON.stringify(reply); }; };

/* ---- whiteboards ---- */
export const dir = uid => 'tutor-mistakes/' + uid + '/boards/';
export const json = async (lab, p) => { try { return JSON.parse((await lab.bucket.file(p).download())[0].toString()); } catch { return null; } };
export const cloud = (lab, uid, id) => json(lab, dir(uid) + id + '.json');
export const listed = async (lab, uid) => ((await json(lab, dir(uid) + 'index.json')) || { boards: [] }).boards;
export const poll = async (lab, fn, ms = 12000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return v; await lab.wait(150); } };
export const newBoard = async (lab, page) => { await page.evaluate(() => wbShowList()); await lab.until(page, () => wb.list !== null); await page.click('.wbListNew'); await lab.until(page, () => wb.rec && document.getElementById('wbEditor').classList.contains('open')); return page.evaluate(() => wb.id); };
export const openBoard = async (lab, page, id) => { await page.evaluate(() => wbShowList()); await page.locator('.wbListCard[data-board="' + id + '"] button', { hasText: 'Open' }).click(); const ok = await lab.until(page, i => wb.id === i && wb.rec, id); await lab.wait(100); return ok; };
export const line = async (page, y, x = 200) => { const b = await page.locator('.wbStage').boundingBox(); await page.mouse.move(b.x + x, b.y + y); await page.mouse.down(); await page.mouse.move(b.x + x + 160, b.y + y + 10, { steps: 5 }); await page.mouse.up(); };
export const saved = (lab, page, ms = 12000) => lab.until(page, () => wb.rec && !wbDirty() && !wb.rec.saving, null, ms);
export const strokes = page => page.evaluate(() => wb.inst.board().strokes.length);
export const closeBoard = async (lab, page) => { await page.click('#wbCloseBtn'); return lab.until(page, () => !document.getElementById('wbEditor').classList.contains('open'), null, 3000); };
// Storage out of reach, for this page only.
export const cut = page => page.route('http://127.0.0.1:9199/**', r => r.abort());
export const mend = async page => { await page.unroute('http://127.0.0.1:9199/**'); await page.evaluate(() => window.dispatchEvent(new Event('online'))); };
