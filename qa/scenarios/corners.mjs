/* The corners: a link on a bad connection, one paper started on two devices, and words that try to be a program. */
import { marks, row, ended, press } from '../help-marking.mjs';
import { mistake, poll } from '../practice-help.mjs';
import { mine } from '../help-teacher.mjs';
import { google, call, addMistake, IMG, PNG } from '../extras-help.mjs';
const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
const spy = () => { window.__said = []; const go = () => { if (typeof toast !== 'function') return setTimeout(go, 5); const t = toast; window.toast = toast = (m, n) => { __said.push(String(m)); return t(m, n); }; }; go(); window.confirm = m => { __said.push('confirm: ' + m); return true; }; };
const said = page => page.evaluate(() => __said.join(' | '));
const setPaper = async (lab, t, id, extra = {}) => { await lab.bucket.file('tutor-worksheets/' + id + '.pdf').save(await lab.pdf(2), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc(id).set({ name: 'Set paper ' + id, level: 'P5', subject: 'math', guidance: 'method', active: true, storagePath: 'tutor-worksheets/' + id + '.pdf', pageCount: 2, ownerUid: t.uid, setBy: 'Mr Chung', keyPages: [], keyRows: [], createdAt: lab.Timestamp.now(), ...extra }); };

/* A link from an email, tapped on a phone whose connection is slow to come up. */
export async function aLinkOnABadConnection(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), own = await lab.worksheet(kid, { name: 'My own paper' });
  const page = await lab.page({ user: kid, path: '/index.html?ws=' + own, signIn: false, init: spy });
  await page.route('http://127.0.0.1:8080/**', r => r.abort());
  await page.click('#signInBtn2'); await lab.until(page, () => typeof currentUser !== 'undefined' && currentUser); await lab.until(page, () => /not in your list/.test(__said.join()) || listOffline, null, 40000); await lab.wait(3000);
  lab.note('while the list cannot be read', await said(page), await page.evaluate(() => ({ listOffline, worksheetsLoaded, view, url: location.search }))); await lab.shot(page, 'link-bad-connection');
  lab.ok('a paper that is there is not called missing', !/not in your list/.test(await said(page)), await said(page));
  await page.unroute('http://127.0.0.1:8080/**'); await page.evaluate(() => window.dispatchEvent(new Event('online'))); await lab.until(page, () => worksheets.length === 1, null, 40000); await lab.wait(2500);
  lab.ok('it opens once the connection is back', await lab.until(page, () => view === 'ws' && docName === 'My own paper', null, 8000), await page.evaluate(() => ({ view, n: worksheets.length }))); quiet(lab, page);
}
aLinkOnABadConnection.limit = 180000;

/* Begun on the iPad; the laptop has been sitting on the home page since before. */
export async function begunOnTheOtherDevice(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), t = await lab.teacher(); await setPaper(lab, t, 'set1');
  const [ipad, laptop] = await Promise.all([lab.page({ user: kid, init: spy }), lab.page({ user: kid, size: 'laptop', init: spy })]); for (const p of [ipad, laptop]) await lab.until(p, () => assignmentsForMe().length === 1);
  await ipad.locator('.setCard button', { hasText: 'Start it' }).first().click(); await lab.wsReady(ipad); await lab.write(ipad, 1); await lab.until(ipad, () => !dirty && !savingNow); await lab.wait(500);
  await laptop.locator('.setCard button', { hasText: 'Start it' }).first().click(); await lab.wait(6000); await lab.shot(laptop, 'begun-elsewhere'); const r = await laptop.evaluate(() => ({ view, id: currentDocId, ink: annotations.length })); lab.note('on the laptop', await said(laptop), r);
  lab.ok('the laptop opens the copy with the writing', r.view === 'ws' && r.ink === 1, [r, await said(laptop)]);
  await laptop.waitForTimeout(1500); lab.note('the shelf on the laptop now', (await laptop.evaluate(() => document.getElementById('wsList').innerText.replace(/\s+/g, ' ').slice(0, 260))));
  const copies = (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', kid.uid).get()).docs.map(d => ({ id: d.id, n: JSON.parse(d.data().body || '{}').annotations?.length })); lab.ok('one copy, with the writing', copies.length === 1 && copies[0].n === 1, copies); quiet(lab, ipad); quiet(lab, laptop);
}
/* Both devices tapped at the same moment. */
export async function startedTwiceAtOnce(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), t = await lab.teacher(); await setPaper(lab, t, 'set1');
  const ps = await Promise.all([lab.page({ user: kid, init: spy }), lab.page({ user: kid, init: spy })]); for (const p of ps) await lab.until(p, () => assignmentsForMe().length === 1);
  await Promise.all(ps.map(p => p.evaluate(() => startAssignment('set1')))); await lab.wait(4000);
  for (const p of ps) { const r = await p.evaluate(() => ({ view, id: currentDocId })); lab.note(r, await said(p)); if (r.view === 'ws') await lab.write(p, 1, [[60, 300], [200, 305]]); } await lab.wait(6000);
  // one goes home and reads the list again
  await ps[0].evaluate(() => { showView('home'); return loadWorksheets(); }); await lab.wait(3000); for (const p of ps) lab.note(await p.evaluate(() => ({ view, id: currentDocId, deleted: wsDeletedId, n: worksheets.length })), await said(p));
  lab.ok('nobody is told that their paper was deleted', !/deleted on another/.test(await said(ps[0]) + await said(ps[1]))); const copies = (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', kid.uid).get()).docs.map(d => [d.id, JSON.parse(d.data().body || '{}').annotations?.length]); lab.note('copies', copies);
}
/* Two P5 children on one login, one set paper. */
export async function twoChildrenOneSetPaper(lab) {
  const fam = await lab.student({ students: [{ name: 'Mei Goh', level: 'P5', subject: 'both' }, { name: 'Jun Goh', level: 'P5', subject: 'both' }] }), t = await lab.teacher(); await setPaper(lab, t, 'set1'); const page = await lab.page({ user: fam, init: spy }); await lab.until(page, () => assignmentsForMe().length === 1); await page.evaluate(() => startAssignment('set1')); await lab.wsReady(page); await lab.write(page, 1); await lab.until(page, () => !dirty && !savingNow); await page.click('#backBtn'); await lab.wait(1000);
  await page.evaluate(() => (document.getElementById('whoSwitch').checkVisibility() ? document.getElementById('whoSwitch') : document.getElementById('whoAmI')).click()); await lab.wait(2500); await lab.shot(page, 'second-child-shelf'); lab.note(await page.evaluate(() => [activeStudent().name, document.getElementById('wsList').innerText.replace(/\s+/g, ' ').slice(0, 300)])); quiet(lab, page);
}

/* ---- words that try to be a program ---- */
const X = '<img src=x onerror="window.__xss=(window.__xss||0)+1"><script>window.__xss=99</script>\'"><svg onload=window.__xss=7>';
const ran = async (lab, page, where) => { await lab.wait(350); const r = await page.evaluate(() => ({ ran: window.__xss || 0, nodes: [...document.querySelectorAll('img[src="x"],svg[onload],[onerror*="__xss"],[style*="__xss"],[onload*="__xss"]')].map(n => (n.closest('[id]') || {}).id), js: [...document.querySelectorAll('a[href^="javascript:" i]')].length })); lab.ok(where + ': words stay words', !r.ran && !r.nodes.length && !r.js, r); };
const evilRow = (p, q) => row(p, q, { question: 'Q' + q + ' ' + X, answer: X, explanation: X, studentAnswer: X, feedback: X, tag: X, tagWhy: X, topic: X, lo: X, objective: X, number: q === 1 ? '1' + X.slice(0, 40) : String((p - 1) * 4 + q), ...(q === 2 ? { type: 'mcq', options: [{ label: '1' + X, text: X }, { label: '2', text: X }], option: '1' } : {}) });
async function nasty(lab) {
  marks(lab, p => JSON.stringify({ questions: [1, 2, 3, 4].map(q => evilRow(p, q)) })); const chat = lab.ai.chat; lab.ai.chat = async (b, e) => { const s = JSON.stringify(b.messages);
    if (s.includes('who is stuck on ONE')) return JSON.stringify({ question: X, number: '1' + X, rungs: ['nudge', 'concepts', 'method', 'answer'].map(key => ({ key, text: '**' + X + '** $' + X + '$ [x](javascript:window.__xss=1)', keywords: [X] })), point: [{ at: [120, 100], to: [120, 600], shape: 'underline', label: X }], work: { at: [200, 120], lines: [X] } });
    if (s.includes('ONE short fill-in-the-blank reminder')) return JSON.stringify({ concept: X, sentence: X + ' [1].', blanks: [{ n: 1, answer: X, alt: [X], clue: X }], praise: X });
    if (s.includes('marking one question a student has come back to')) return JSON.stringify({ verdict: 'wrong', feedback: X });
    if (s.includes('reproducing ONE question')) return JSON.stringify({ blocks: [{ type: 'text', text: X }, { type: 'table', rows: [[X, X], [X, X]] }], questionBox: [60, 40, 240, 960], questionPage: 1 });
    if (s.includes('ANSWER KEY') || s.includes('answer key page') || s.includes('answer-key')) return chat(b, e); if (b.response_format) return JSON.stringify({ questions: [{ question: X, answer: X, working: X, solution: X, marks: '2' }], question: X, answer: X, working: [X], solution: X, title: X, items: [{ q: X, a: X, text: X }], name: X, topic: X, summary: X });
    return X + ' [link](javascript:window.__xss=1) **bold** ' + X; };
  lab.ai.gemini = req => req.json ? '{}' : X; lab.ai.responses = b => b.text?.format?.name === 'practice_verification' ? JSON.stringify({ relevant: true, correct: true, confident: true }) : b.text?.format ? JSON.stringify({ questions: [{ label: X, summary: X, responses: [{ level: 'nudge', kind: 'hint', text: X, when: X }] }] }) : X;
}
export async function wordsStayWordsForAPupil(lab) {
  await nasty(lab); const kid = await lab.student({ name: 'Zed ' + X, students: [{ name: 'Zed ' + X, level: 'P5', subject: 'both' }] }), t = await lab.teacher(); await setPaper(lab, t, 'set1', { name: 'Set ' + X, setBy: X, shelf: X });
  const video = { id: 'v1abc', type: 'video', page: 1, x: 100, y: 100, label: X, url: 'javascript:window.__xss=5', ts: 1, lessonRecording: { version: 1, title: X, manifestUrl: 'javascript:window.__xss=6', duration: 4000, pdfHash: 'x' } };
  const id = await lab.worksheet(kid, { name: 'Paper ' + X, pageCount: 2, extra: { videos: [video, { ...video, id: 'v2', url: 'https://youtu.be/dQw4w9WgXcQ"onload="window.__xss=8' }].map(v => { const o = { ...v }; if (o.id === 'v2') delete o.lessonRecording; return o; }), videoNotes: { v1abc: { text: X } }, cover: 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="window.__xss=11"/>').toString('base64'), setBy: X },
    body: { annotations: [{ id: 'a1', page: 1, type: 'text', color: '"/><script>window.__xss=3</script>', size: 16, x: 80, y: 300, text: X, w: 200 }, { id: 'a2', page: 1, type: 'pen', color: 'red" onload="window.__xss=4', width: 3, points: [{ x: 80, y: 400 }, { x: 200, y: 405 }] }], hints: [], chat: [{ who: 'buddy', text: X }, { who: 'me', text: X }], marking: { items: [] }, key: { pages: [], rows: [], path: '', name: X, scanned: true, shared: false, scanVersion: 2, scanCursor: 0, scanFound: [], scanPending: false, scanHoldFrom: 1, manualShown: [] } } });
  await mistake(lab, kid.uid, { id: 'm1' + 'x', docName: X, question: X, answer: X, explanation: X, studentAnswer: X, topic: X, lo: X, sylTopic: X, tag: X, tagWhy: X, feedback: X, number: X, blocks: [{ type: 'text', text: X }], imagePath: '' });
  const page = await lab.page({ user: kid, init: spy }); await lab.until(page, () => worksheets.length > 0); await ran(lab, page, 'home'); await lab.shot(page, 'evil-home'); const step = async (name, fn, arg) => { try { await page.evaluate(fn, arg); } catch (e) { lab.note(name + ' could not be done: ' + e.message.slice(0, 160)); } await lab.wait(500); await ran(lab, page, name); };
  await lab.openWs(page, id); await ran(lab, page, 'the paper'); await lab.shot(page, 'evil-paper');
  await step('chat', () => openBuddy('chat')); await page.fill('#chatInput', X); await page.keyboard.press('Enter'); await lab.wait(2500); await ran(lab, page, 'a reply in the chat');
  await step('marking', () => openBuddy('marking')); await press(page); await lab.wait(500); lab.ok('marked', await ended(lab, page)); await lab.wait(1200); await ran(lab, page, 'the marking pane'); await lab.shot(page, 'evil-marked');
  await page.locator('.markPin').first().click({ timeout: 2500 }).catch(() => {}); await ran(lab, page, 'a mark pressed');
  await step('report', () => openReport()); await lab.shot(page, 'evil-report'); await step('…closed', () => closeReport()); await step('objective report', () => openSheetLoReport()); await lab.wait(2500); await ran(lab, page, 'practice window'); await lab.shot(page, 'evil-lo'); await page.keyboard.press('Escape'); await page.evaluate(() => { try { LoPractice.close(); } catch {} });
  await step('hint', () => { openBuddy('hints'); }); await page.evaluate(() => { try { setTool('hint'); } catch {} }); const b = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + r.width * .4, Math.max(r.top + 110, 200)]; }); await page.mouse.click(...b); await lab.until(page, () => hints.length && hints.every(h => !h.working), null, 15000); await page.evaluate(() => { for (let i = 0; i < 4; i++) try { showNextRung(hints[0].id); } catch {} }); await lab.wait(1500); await ran(lab, page, 'hints on the page'); await lab.shot(page, 'evil-hints');
  await step('summary', () => summaryOpen()); await lab.shot(page, 'evil-summary'); await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelector('#lsModal .lsClose')?.click()); await step('print window', () => openPrintModal()); await page.keyboard.press('Escape');
  await step('home again', () => showView('home')); await step('progress', () => openProgress()); await lab.shot(page, 'evil-progress'); await step('…', () => closeProgress());
  await page.evaluate(() => document.getElementById('mistakesBtn').click()); await lab.until(page, () => mistakes.length > 3); await ran(lab, page, 'mistake book'); await lab.shot(page, 'evil-book'); await page.evaluate(() => { window.print = () => {}; }); await step('printed sheet', () => mwsExport(mistakes.map(m => m.id), true)); await page.evaluate(() => { const m = mistakes[0]; document.getElementById('mistSheet').style.display = 'block'; }); await ran(lab, page, 'the sheet itself');
  await step('adventure', () => document.getElementById('adventureNav').click()); quiet(lab, page);
}
wordsStayWordsForAPupil.limit = 230000;
export async function wordsStayWordsForTheTeacher(lab) {
  await nasty(lab); const kid = await lab.student({ name: 'Zed ' + X, students: [{ name: 'Zed ' + X, level: 'P5', subject: 'both' }] }), t = await lab.teacher();
  await lab.db.collection('studentProfiles').doc(kid.uid).set({ name: X, tutorOnboard: { parent: X, fee: X }, tutorUsage: { v: 1, recent: [{ t: Date.now(), k: X, d: X }, { t: Date.now(), k: 'mark', d: X }], counts: { mark: 2, questions: 3 }, days: { [X]: 1 } }, tutorLastSeen: lab.Timestamp.now(), tutorMistakes: [{ id: 'q', at: Date.now(), question: X, answer: X, topic: X, ws: X, studentAnswer: X }] }, { merge: true });
  await lab.db.collection('tutorConsults').doc('evilconsult00001').set({ studentUid: kid.uid, studentName: X, studentEmail: X, worksheetName: X, level: X, subject: 'math', v: 1, at: Date.now() - 60000, view: { page: 1, name: X }, status: 'answered', question: { at: Date.now(), text: X, page: X }, answeredAt: Date.now(), reply: { path: 'javascript:window.__xss=1', url: 'javascript:window.__xss=1', note: X, dur: 5000, at: Date.now() }, createdAt: lab.Timestamp.now(), endedAt: lab.Timestamp.now(), app: 'tutor', chat: [{ who: 'student', text: X }], note: X, recordingUrl: 'javascript:window.__xss=1', videoUrl: 'javascript:window.__xss=1' });
  await lab.db.collection('tutorConsults').doc('evilconsult00002').set({ studentUid: kid.uid, studentName: X, worksheetName: X, level: X, subject: 'math', v: 1, at: Date.now(), seen: Date.now(), view: { page: 1, name: X }, status: 'waiting', createdAt: lab.Timestamp.now(), app: 'tutor', message: X, question: X });
  await lab.db.collection('tutorConsults').doc('evilconsult00003').set({ v: 1, at: Date.now(), seen: Date.now(), studentUid: kid.uid, studentName: X, worksheetName: X, level: X, subject: X, view: { page: 1, name: X }, status: 'question', question: { at: Date.now(), text: X, page: 1, label: X }, createdAt: lab.Timestamp.now(), app: X });
  const id = await mine(lab, 'Mine ' + X, [4]); await setPaper(lab, t, 'set1', { name: 'Set ' + X }); await lab.db.collection('tutorAssignments').doc('_shelves').set({ shelves: [{ id: 's1', name: X }] }).catch(() => {});
  const page = await lab.page({ user: t, size: 'laptop', init: spy }); await lab.until(page, () => worksheets.length > 0); await lab.wait(1500); await ran(lab, page, 'home, with a call coming in'); await lab.shot(page, 'evil-t-home'); await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.checkVisibility() && /not now|later|dismiss/i.test(b.innerText)).forEach(b => b.click()));
  await page.evaluate(() => openPeople()); await lab.until(page, () => (_peopleRows || []).length > 0); await ran(lab, page, 'People'); await lab.shot(page, 'evil-people'); await page.evaluate(u => openPersonUsage(u), kid.uid); await lab.wait(1500); await ran(lab, page, 'one pupil'); await lab.shot(page, 'evil-person'); await page.evaluate(() => openClassMistakes()); await ran(lab, page, 'the class\'s mistakes'); await page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')));
  await page.evaluate(() => document.getElementById('consultLogBtn').click()); await lab.wait(1500); await page.locator('button', { hasText: /^All \(/ }).first().click({ timeout: 2000 }).catch(() => {}); await ran(lab, page, 'the consult log'); await lab.shot(page, 'evil-consults'); await page.keyboard.press('Escape'); await page.evaluate(i => openRenameModal(i), id); await ran(lab, page, 'rename'); await page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open'))); await page.evaluate(i => openPushModal(i), id); await ran(lab, page, 'set for my students'); await page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')));
  // a file whose name is a program
  await page.reload(); await lab.signIn(page); await page.evaluate(() => document.querySelectorAll('.csAlert button, #consultAlerts button').forEach(b => { if (/hide/i.test(b.innerText)) b.click(); }));
  await lab.upload(page, { name: '', files: [{ name: '<img src=x onerror=window.__xss=1>.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(1) }] }).catch(e => lab.note('upload', e.message.slice(0, 200))); await lab.wait(6000); await ran(lab, page, 'a file with a hostile name'); await lab.shot(page, 'evil-upload'); quiet(lab, page);
}
wordsStayWordsForTheTeacher.limit = 200000;

/* Too much of everything, and things that are over. */
export async function tooMuchOfEverything(lab) {
  addMistake(lab); const c = call(lab), a = await lab.student({ name: 'Ann Lee' }), ws = await lab.worksheet(a), ta = await google(a), t = await lab.teacher(), tt = await google(t), big = n => 'A'.repeat(n);
  const cases = { studyBuddyTeach: { action: 'reply', worksheetId: ws, page: 1, message: 'x', image: 'data:image/png;base64,' + big(6400000) }, studyBuddyLive: { action: 'start', worksheetId: ws, sdp: big(400000) }, studyBuddyGame: { action: 'attempt', studentIndex: 0, subject: 'math', kind: 'practice', question: 'What is it?', answer: 'y', questionImage: 'data:image/png;base64,' + big(1600000) }, studyBuddyConsult: { consultId: 'abcdefghijklmnop', pad: big(200000) }, studyBuddySummary: { worksheetId: ws, to: ['a@example.com'], pad: big(400000) }, studyBuddyPaper: { url: 'https://drive.google.com/file/d/' + big(200000) + '/view' }, studyBuddyMistake: { action: 'compare', images: [{ mimeType: 'image/png', data: big(4000004) }, { mimeType: 'image/png', data: PNG }] }, studyBuddyAsk: { prompt: 'x', media: [{ mimeType: 'image/png', data: big(9500004) }] } };
  for (const [n, body] of Object.entries(cases)) { const r = await c(n, body, { token: ta }); lab.ok(n + ': too big is a plain 4xx', r.status >= 400 && r.status < 500, r.status + ' ' + r.text.slice(0, 200)); }
  for (const answer of ['A'.repeat(5000), '   ', '']) { const r = await c('studyBuddyGame', { action: 'attempt', studentIndex: 0, subject: 'math', kind: 'practice', question: 'What is 4 + 4?', answer }, { token: ta }); lab.note('answer of ' + answer.length, r.status, r.code || JSON.stringify(r.json.award)); }
  // a live lesson of somebody else cannot be stopped, and one that is over cannot be used again
  const b = await lab.student({ name: 'Ben Ho' }), tb = await google(b); for (const body of [{ action: 'stop', sessionId: 'sess_x' }, { action: 'stop', sessionId: '../../x' }, { action: 'stop' }]) lab.note(body, (await c('studyBuddyLive', body, { token: tb })).text.slice(0, 160));
}

/* ---- what the teacher reads under People ---- */
export async function theCountersTellTheTruth(lab) {
  marks(lab); const kid = await lab.student({ name: 'Caius Tan' }), t = await lab.teacher(); await setPaper(lab, t, 'set1'); const page = await lab.page({ user: kid }); const use = async () => (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data().tutorUsage || {};
  await lab.wait(4500); lab.note('after the first visit', await use()); for (let i = 0; i < 3; i++) { await page.reload(); await lab.signIn(page); await lab.wait(4000); } const u = await use(); lab.ok('four visits on one day are one day', u.activeDays === 1, u);
  await lab.until(page, () => assignmentsForMe().length === 1); await page.evaluate(() => startAssignment('set1')); await lab.wsReady(page); await lab.write(page, 1); await page.evaluate(() => openBuddy('marking')); await press(page); await ended(lab, page); await lab.wait(4000); const v = await use(); lab.note('after one set paper is marked', v);
  await page.evaluate(() => usageNote('consultQuestion', 'x')); await lab.wait(3500); const w = await use(); lab.ok('a question left for the teacher is not a question marked', w.questions === v.questions, [v.questions, w.questions]);
  const T = await lab.page({ user: t, size: 'laptop' }); await T.evaluate(() => openPeople()); await lab.until(T, () => document.querySelector('.peopleRow')); lab.note(await T.evaluate(() => [...document.querySelectorAll('#peopleBody tr')].map(r => [...r.children].map(c => c.innerText).join(' | ')))); await lab.shot(T, 'people-counts'); await T.click('.peopleRow'); await lab.wait(1200); lab.note(await T.evaluate(() => [...document.querySelectorAll('.usageBox')].map(b => b.innerText.replace(/\n/g, ' ')))); await lab.shot(T, 'person-counts'); const row = await T.evaluate(() => [...document.querySelectorAll('.usageBox')].find(b => /Worksheets/.test(b.innerText)).innerText); lab.ok('the set paper counts as a worksheet', /1/.test(row), row); quiet(lab, page); quiet(lab, T);
}
theCountersTellTheTruth.limit = 180000;
export async function nothingLeftOnTheScreenAfterSignOut(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), page = await lab.page({ user: kid }); await page.evaluate(() => toast('Opened something.', 8000)); await page.click('#signOutBtn'); await lab.until(page, () => !currentUser && document.getElementById('signedOutCard').checkVisibility()); await lab.wait(500); await lab.shot(page, 'signed-out-toast');
  const r = await page.evaluate(() => { const t = document.getElementById('toast'); return { show: t.classList.contains('show'), text: t.textContent, opacity: getComputedStyle(t).opacity }; }); lab.ok('no empty black box is left', !(r.show && !r.text), r); quiet(lab, page);
}
/* A teacher who is still signed in taps the link in the consult email. */
export async function theTeacherTapsTheConsultLink(lab) {
  const t = await lab.teacher(), page = await lab.page({ user: t, size: 'laptop', init: spy }); await page.goto(lab.site + '/index.html?consult=zzzzzzzzzzzzzzzz'); await lab.until(page, () => currentUser); await lab.wait(2500); lab.note(await said(page)); lab.ok('nobody signed in is asked to sign in', !/Sign in/.test(await said(page)), await said(page)); quiet(lab, page);
}
/* The new look on Safari's engine: one short day. */
export async function newLookInSafari(lab) {
  lab.engine = 'webkit'; lab.release = 'published'; marks(lab); const kid = await lab.student({ name: 'Caius Tan' }), id = await lab.worksheet(kid, { pageCount: 2 }), page = await lab.page({ user: kid, size: 'phone' }); lab.ok('the new look is on', await page.evaluate(() => studyUpdated())); await lab.openWs(page, id); await lab.write(page, 1); await page.evaluate(() => openBuddy('marking')); await page.click('label[for=cmToggle]'); await page.evaluate(() => closeBuddy()); await page.evaluate(() => { const a = document.getElementById('viewerArea'), r = pages[1].wrap.getBoundingClientRect(); a.scrollTop += r.top - a.getBoundingClientRect().top + 4; }); lab.ok('page 1 is marked on the way to page 2', await lab.until(page, () => document.querySelectorAll('.cmLayer').length === 1, null, 20000), await page.evaluate(() => document.getElementById('cmStatus').textContent)); await lab.shot(page, 'safari-asigo'); await page.evaluate(() => openBuddy('hints')); await lab.wait(400); await lab.shot(page, 'safari-hints'); lab.note('off the side', await lab.sideways(page)); quiet(lab, page);
}
newLookInSafari.limit = 120000;
/* The teacher's own day in the preview only they can see. */
export async function theOwnersDayInThePreview(lab) {
  lab.release = 'owner'; marks(lab); const t = await lab.teacher(), kid = await lab.student({ name: 'Caius Tan' }), page = await lab.page({ user: t, size: 'laptop', init: spy }); lab.ok('the preview is on', await page.evaluate(() => studyUpdated())); await lab.upload(page, { name: 'Preview paper', pdf: await lab.pdf(2) }); await lab.wsReady(page); await lab.wait(800); await lab.shot(page, 'owner-paper'); await lab.write(page, 1); await lab.until(page, () => !dirty && !savingNow); await page.click('#backBtn'); await lab.until(page, () => [...document.querySelectorAll('#wsList .wsCard h3')].some(h => /Preview/.test(h.textContent)));
  await page.evaluate(() => { const w = worksheets.find(x => /Preview/.test(x.name)); openPushModal(w.id); }); await lab.wait(300); await lab.shot(page, 'owner-set'); await page.click('#pushGo'); lab.ok('a paper is set from the preview', await lab.until(page, () => assignments.length === 1), await said(page)); for (const b of ['#peopleBtn', '#notesBtn', '#engineBtn']) { await page.evaluate(s => document.querySelector(s).click(), b); await lab.wait(900); await lab.shot(page, 'owner-' + b.slice(1)); await page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open'))); }
  lab.release = 'classic'; const p = await lab.page({ user: kid }); lab.ok('the pupil has it, in the classic look', await lab.until(p, () => assignmentsForMe().length === 1 && !studyUpdated())); await p.evaluate(() => startAssignment(assignments[0].id)); await lab.wsReady(p); lab.ok('none of the teacher\'s ink is on it', await p.evaluate(() => annotations.length === 0)); lab.note('off the side', await lab.sideways(page)); quiet(lab, page); quiet(lab, p);
}
theOwnersDayInThePreview.limit = 180000;
