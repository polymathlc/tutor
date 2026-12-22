/* Opening, uploading and the shelf: the newest tap wins, papers never mix, nothing vanishes. */
import { KEYED, COMMIT, READ, FILES, gate, line, ink, on, quiet, listed, tap, isOpen, words, said, noErrors } from '../saving-help.mjs';
const PUT = r => r.method() === 'POST' || r.method() === 'PUT', card = (page, name) => page.locator('.wsCard', { has: page.locator('h3', { hasText: name }) }).locator('button', { hasText: /^(Open|Carry on)$/ }).first();
const rows = async lab => (await lab.db.collection('tutorWorksheets').get()).docs.map(d => { const w = d.data(); let b = {}; try { b = JSON.parse(w.body || '{}'); } catch { /* */ } return { id: d.id, name: w.name, owner: w.ownerUid, pages: w.pageCount, ink: (b.annotations || []).length }; });
const pdf = async (lab, name, n) => ({ name: name + '.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(n) });

export async function theNewestTapWins(lab) {
  const kid = await lab.student(), a = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), b = await lab.worksheet(kid, { name: 'Banana', body: KEYED, pageCount: 2 }), page = await lab.page({ user: kid }); await listed(lab, page, b);
  const g = await gate(page, FILES, r => r.url().includes(a)); await card(page, 'Apple').click(); await g.waiting(); await card(page, 'Banana').click(); lab.ok('the second choice opens', await isOpen(lab, page, b)); await line(lab, page, 140); g.open(); await quiet(lab, page); await lab.wait(800);
  lab.ok('and stays, when the first one lands', await page.evaluate(() => pages.length === 2 && docName === 'Banana' && annotations.length === 1)); lab.ok('its stroke is in its own paper', await ink(lab, b) === 1 && await ink(lab, a) === 0);
  await page.click('#backBtn'); await card(page, 'Banana').dblclick(); lab.ok('a double tap opens it once', await isOpen(lab, page, b)); await line(lab, page, 240); await lab.wait(800); lab.ok('and nothing lands on top of it', await page.evaluate(() => annotations.length) === 2, await page.evaluate(() => annotations.length)); noErrors(lab, page);
}
export async function anUploadBehindAnotherPaper(lab) {
  const kid = await lab.student(), old = await lab.worksheet(kid, { name: 'Old Paper', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await listed(lab, page, old); const g = await gate(page, FILES, PUT);
  await lab.upload(page, { pdf: await lab.pdf(3), name: 'New Paper' }); await g.waiting(); lab.ok('the shelf says it is going up', /Uploading/.test(await lab.text(page, '#upState') || ''), await lab.text(page, '#upState'));
  await card(page, 'Old Paper').click(); await isOpen(lab, page, old); await line(lab, page, 140); g.open(); lab.ok('the upload arrives', await on(lab, async () => (await rows(lab)).length === 2)); await line(lab, page, 240); await quiet(lab, page);
  const r = await rows(lab), up = r.find(x => x.id !== old); lab.ok('as itself, with none of the writing', up.pages === 3 && up.ink === 0, up); lab.ok('the writing is in the paper it was written on', r.find(x => x.id === old).ink === 2, r); lab.ok('which is still on screen', await page.evaluate(() => docName === 'Old Paper' && pages.length === 1)); noErrors(lab, page);
}
export async function twoUploadsTakeTurns(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }), g = await gate(page, FILES, PUT); await words(page);
  await lab.upload(page, { pdf: await lab.pdf(1), name: 'First' }); await g.waiting(); await lab.upload(page, { pdf: await lab.pdf(3), name: 'Second' }); lab.ok('the second is told to wait', (await said(page)).some(t => /Second.*next/.test(t)), await said(page)); g.open();
  lab.ok('both arrive', await on(lab, async () => (await rows(lab)).length === 2, 30000)); const r = await rows(lab); lab.ok('each with its own pages', r.find(x => x.name === 'First')?.pages === 1 && r.find(x => x.name === 'Second')?.pages === 3, r); await isOpen(lab, page, r.find(x => x.name === 'Second').id); noErrors(lab, page);
}
export async function aPileCarriesOn(lab) {
  const kid = await lab.student(), old = await lab.worksheet(kid, { name: 'Old Paper', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await listed(lab, page, old); const g = await gate(page, FILES, PUT);
  await lab.upload(page, { name: '', files: [await pdf(lab, 'One', 1), await pdf(lab, 'Two', 2), await pdf(lab, 'Three', 3)] }); await g.waiting(); await card(page, 'Old Paper').click(); await isOpen(lab, page, old); g.open();
  lab.ok('every paper of the pile reaches the shelf', await on(lab, async () => (await rows(lab)).length === 4, 30000), await rows(lab)); lab.ok('and the open one is left alone', await page.evaluate(() => docName === 'Old Paper' && pages.length === 1 && view === 'ws')); noErrors(lab, page);
}
export async function thePaperIsOnTheShelfAfterWards(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); let gone = 0; await listed(lab, page, id);
  for (let i = 0; i < 4; i++) { await tap(page, id); await isOpen(lab, page, id); await line(lab, page, 120 + i * 60); await page.click('#backBtn'); await lab.until(page, () => !dirty && !savingNow, null, 15000); await page.evaluate(() => _listJob); if (!await page.evaluate(i => worksheets.some(w => w.id === i) && !/No worksheets yet/.test(document.getElementById('wsList').innerText), id)) gone++; }
  lab.ok('write, ←, and it is there every time', gone === 0, gone + ' of 4'); lab.ok('with everything on it', await ink(lab, id) === 4); noErrors(lab, page);
}
export async function deletedOnTheOtherDevice(lab) {
  const kid = await lab.student(), a = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), b = await lab.worksheet(kid, { name: 'Banana', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }), doc = i => lab.db.collection('tutorWorksheets').doc(i); await listed(lab, page, b);
  await doc(a).delete(); await words(page); await card(page, 'Apple').click(); lab.ok('it says so instead of opening', await lab.until(page, () => window.__said.some(t => /deleted/.test(t)) && view === 'home'), await said(page));
  await tap(page, b); await isOpen(lab, page, b); await doc(b).delete(); await line(lab, page, 140); lab.ok('and of the one that is open', await lab.until(page, () => /⚠/.test(document.getElementById('saveBtn').textContent), null, 9000)); await page.click('#backBtn'); await lab.wait(500); lab.ok('no save brings either back', !(await rows(lab)).length, await rows(lab)); noErrors(lab, page);
}
export async function writingThatCannotBeReadLeavesThePageAlone(lab) {
  const kid = await lab.student(), a = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), b = await lab.worksheet(kid, { name: 'Banana', pageCount: 2, extra: { bodyPath: 'tutor-worksheets/none.body.json' } }), page = await lab.page({ user: kid }); await lab.openWs(page, a); await words(page); await page.evaluate(i => openWorksheet(i), b);
  lab.ok('the paper that was open is still there, and can be saved', await page.evaluate(i => currentDocId === i && pages.length === 1 && view === 'ws', a)); lab.ok('in plain words', (await said(page)).some(t => /could not be read/.test(t) && !/object|undefined|storage\//i.test(t)), await said(page)); noErrors(lab, page);
}
export async function theShelfWhileItLoads(lab) {
  const kid = await lab.student(); await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }); const page = await lab.page({ user: kid }); const g = await gate(page, READ); await page.reload(); await lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && document.getElementById('homeSignedIn').checkVisibility(), null, 20000);
  lab.ok('nobody is told they have no worksheets while they load', await page.evaluate(() => !/No worksheets yet/.test(document.getElementById('wsList').innerText) && /Getting/.test(document.getElementById('wsList').innerText)), await lab.text(page, '#wsList')); g.open(); lab.ok('then they come', await lab.until(page, () => /Beads/.test(document.getElementById('wsList').innerText), null, 25000));
}
export async function aFoundPaperStaysInItsWindow(lab) {
  let go; const wait = new Promise(r => { go = r; }), file = await lab.pdf(1); lab.paper = async url => { await wait; return url.includes('sgexam.com') ? new Response('<html><title>2026 P5 Maths</title><a href="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view">Download</a></html>', { headers: { 'Content-Type': 'text/html' } }) : new Response(file, { headers: { 'Content-Type': 'application/pdf' } }); };
  const kid = await lab.student({ subject: 'math' }), page = await lab.page({ user: kid }); await lab.until(page, () => paperListReady(), null, 15000); await page.click('#findPaperBtn'); await page.locator('.upPickRow').first().click(); lab.ok('(it is being fetched)', await lab.until(page, () => paperBusy)); await page.click('#upCancel'); await page.click('#uploadBtn'); await page.fill('#upName', 'My own paper'); go(); await lab.wait(2500);
  lab.ok('the paper that was being fetched does not arrive as “My own paper”', !(await rows(lab)).length && await page.evaluate(() => document.getElementById('uploadModal').classList.contains('open')), await rows(lab)); noErrors(lab, page);
}
/* A profile that is slower than the shelf is willing to wait. */
export async function setPapersComeWithASlowProfile(lab) {
  const t = await lab.teacher(), kid = await lab.student({ level: 'P5', subject: 'math' }), id = await lab.worksheet(t, { id: 'setpaper', name: 'Set paper', pageCount: 1 }), w = (await lab.db.collection('tutorWorksheets').doc(id).get()).data(); await lab.db.collection('tutorAssignments').doc(id).set({ ...w, active: true, keyPages: [], keyRows: [], createdAt: lab.Timestamp.now() });
  const page = await lab.page({ user: kid, signIn: false }); await lab.until(page, () => typeof onboardRequire === 'function'); await page.evaluate(() => { ROSTER_WAIT_MS = 200; const real = onboardRequire; onboardRequire = async u => { await new Promise(r => { window.__go = r; }); return real(u); }; }); await lab.signIn(page).catch(() => {});
  await lab.until(page, () => worksheetsLoaded && window.__go); lab.ok('(the shelf was painted without knowing the class)', await page.evaluate(() => !assignmentsForMe().length)); await page.evaluate(() => window.__go()); lab.ok('the class’s paper arrives by itself', await lab.until(page, () => /Set paper/.test(document.getElementById('wsList').innerText))); noErrors(lab, page);
}
export async function whyAPaperDidNotComeInCanBeSeen(lab) {
  const kid = await lab.student({ subject: 'math' }), page = await lab.page({ user: kid, size: 'smallPhone' }); await lab.until(page, () => paperListReady(), null, 15000); await page.click('#findPaperBtn'); await page.locator('.upPickRow').first().click();
  lab.ok('the reason is on screen, not under the fold', await lab.until(page, () => { const m = document.getElementById('upLinkMsg'), r = m.getBoundingClientRect(), f = document.querySelector('#uploadModal .modalFoot').getBoundingClientRect(); return m.classList.contains('bad') && r.height > 0 && r.top >= 0 && r.bottom <= f.top + 2; }), await lab.text(page, '#upLinkMsg')); noErrors(lab, page);
}
