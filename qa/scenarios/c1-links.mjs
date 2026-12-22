/* Corners 1: links, moving up a level, removed children. */
import { KEYED, words, said, noErrors, on } from '../saving-help.mjs';
import { mistake } from '../practice-help.mjs';
const setPaper = async (lab, id = 'set1', o = {}) => { const p = 'tutor-worksheets/' + id + '.pdf'; await lab.bucket.file(p).save(await lab.pdf(1), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc(id).set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 1, createdAt: lab.Timestamp.now(), ...o }); };
async function answer(page, { parent = 'Parent Goh', level = 'P5' } = {}) {
  await page.fill('#obParent', parent); await page.click('#obNext');
  for (const b of await page.locator('#onboardBody .obLevelBlock').all()) { if (!(await b.locator('.pickChip.on').count())) await b.locator('.pickChip', { hasText: level }).first().click(); }
  for (let i = 0; i < await page.locator('#onboardBody .obLevelBlock').count(); i++) { const b = page.locator('#onboardBody .obLevelBlock').nth(i); if (await b.locator('.pickChip.on').count() < 2) await b.locator('.chipRow').nth(1).locator('.pickChip', { hasText: 'Mathematics' }).first().click(); }
  await page.click('#obNextLevels'); await page.click('#onboardModal .obChoice >> nth=0');
}
/* A class link opened by somebody who has never been here: they answer the questions, and the paper should open. */
export async function aLinkOnAFirstVisit(lab) {
  await lab.teacher(); await setPaper(lab);
  const run = async (secs, name) => { const u = await lab.student({ onboarded: false, name }), page = await lab.page({ user: u, size: 'ipad', path: '/index.html?ws=set1', signIn: false }); await words(page); await page.click('#signInBtn2'); await lab.until(page, () => document.querySelector('#onboardModal.open')); await lab.wait(secs * 1000);
    await page.fill('#obStu0', name); await answer(page); await page.click('#onboardFoot .btnPrimary'); const ok = await lab.until(page, () => view === 'ws' && docName === 'Set paper', null, 15000);
    lab.ok('questions answered after ' + secs + ' s: the paper of the link opens', ok, { said: await said(page), url: page.url() }); if (secs > 5) await lab.shot(page, 'first-visit-link'); noErrors(lab, page); };
  await Promise.all([run(0, 'Quick Lim'), run(14, 'Slow Lim')]);
}
aLinkOnAFirstVisit.limit = 90000;
/* January: the teacher moves a pupil from P5 to P6. */
export async function movingUpALevel(lab) {
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5', subject: 'both' }), a = await lab.worksheet(kid, { name: 'My P5 paper', body: KEYED, pageCount: 1 }); await lab.worksheet(kid, { name: 'My P5 science', subject: 'science', body: KEYED, pageCount: 1 }); await mistake(lab, kid.uid, { id: 'm1', docId: a, docName: 'My P5 paper' });
  const page = await lab.page({ user: kid, size: 'ipad' }); lab.ok('two papers before', await lab.until(page, () => document.querySelectorAll('#wsList .wsCard').length === 2));
  await lab.db.collection('studentProfiles').doc(kid.uid).set({ level: 'P6', tutorOnboard: { students: [{ name: 'Caius Tan', level: 'P6', subject: 'both' }] } }, { merge: true });
  await page.reload(); await lab.until(page, () => currentUser && worksheetsLoaded && myStudents.length === 1); await lab.wait(1500);
  lab.ok('their own papers are still on the shelf (or it says where they are)', /My P5 paper/.test(await page.locator('#homeView').innerText()), (await lab.text(page, '#wsList'))); await lab.shot(page, 'moved-up');
  await words(page); await page.click('#mistakesBtn'); await lab.until(page, () => mistakes.length === 1); lab.ok('the mistake is still in the book', /3 equal groups/.test(await page.locator('#mistakeView').innerText())); await lab.shot(page, 'moved-up-book');
  await page.goto(lab.site + '/index.html?ws=' + a); await lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded); lab.ok('a link to their own paper opens it', await lab.until(page, () => view === 'ws', null, 8000), await lab.text(page, '#toast')); noErrors(lab, page);
}
/* Three children, one is taken off by the teacher: who is working now? */
export async function aChildIsTakenOff(lab) {
  const kids = [{ name: 'Ann Goh', level: 'P5', subject: 'both' }, { name: 'Ben Goh', level: 'P5', subject: 'math' }, { name: 'Cat Goh', level: 'P4', subject: 'science' }], fam = await lab.student({ students: kids });
  const page = await lab.page({ user: fam, size: 'phone' }); await lab.until(page, () => myStudents.length === 3); for (let i = 0; i < 1; i++) await page.evaluate(() => switchStudent()); lab.ok('Ben is working', await page.evaluate(() => activeStudent().name) === 'Ben Goh'); await lab.shot(page, 'three-children');
  await lab.db.collection('studentProfiles').doc(fam.uid).update({ 'tutorOnboard.students': kids.slice(1) }); await page.reload(); await lab.until(page, () => currentUser && myStudents.length === 2); await lab.wait(800);
  lab.ok('Ben is still the one working after Ann is taken off', await page.evaluate(() => activeStudent().name) === 'Ben Goh', await page.evaluate(() => activeStudent().name)); noErrors(lab, page);
}
/* The same link twice, a link of another child, of a paper taken off, of nonsense; every one signed in already. */
export async function linksOfEveryKind(lab) {
  await lab.teacher(); await setPaper(lab); await setPaper(lab, 'gone', { active: false, name: 'Old paper' }); await setPaper(lab, 'p3', { level: 'P3', subject: 'science', name: 'Plants' }); const other = await lab.student({ name: 'Priya Nair' }), theirs = await lab.worksheet(other, { name: 'Priya paper', pageCount: 1 });
  const kids = [{ name: 'Mei Ling Goh', level: 'P5', subject: 'both' }, { name: 'Jun Wei Goh', level: 'P3', subject: 'science' }], fam = await lab.student({ students: kids }), page = await lab.page({ user: fam, size: 'ipad' });
  for (const [what, q] of [['taken off', 'ws=gone'], ['of a brother', 'ws=p3'], ['of somebody else’s copy', 'ws=' + theirs], ['nonsense', 'ws=%3Cimg%20src=x%20onerror=alert(1)%3E'], ['empty', 'ws='], ['bad percent', 'ws=%E0%A4%A'], ['very long', 'ws=' + 'x'.repeat(3000)], ['video of a paper without it', 'ws=set1&video=nope'], ['consult', 'consult=abcdefghijklmnop'], ['a class link that is broken', 'pass=zzz'], ['old anchor', 'x=1#mistakes']]) {
    await page.goto(lab.site + '/index.html?' + q); await lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && assignmentsLoaded, null, 15000); await words(page); await lab.wait(what.startsWith('video') ? 6000 : 2500);
    lab.note(what, '→', await page.evaluate(() => [view, docName, document.getElementById('toast').textContent, location.search.slice(0, 40)]));
  }
  await page.goto(lab.site + '/index.html?ws=set1'); await lab.wsReady(page); const one = await page.evaluate(() => currentDocId); await page.goto(lab.site + '/index.html?ws=set1'); await lab.wsReady(page); lab.ok('the link twice is the same copy', one === await page.evaluate(() => currentDocId)); noErrors(lab, page);
}
linksOfEveryKind.limit = 120000;
