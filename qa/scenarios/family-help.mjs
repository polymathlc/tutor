import { KEYED, noErrors, line, quiet as savedQuiet, on, words, said } from '../saving-help.mjs';
import { press, ended, marks, Q, R, until, book, mistake, KEY, ink } from '../mark2-help.mjs';
export { KEYED, noErrors, line, savedQuiet, on, words, said, press, ended, marks, Q, R, until, book, mistake, KEY, ink };
export const CAT = 'Cat Goh', ANN = 'Ann Goh Mei Lin', BEN = 'Ben Goh Jun Wei';
export const THREE = [{ name: CAT, level: 'P3', subject: 'science' }, { name: ANN, level: 'P5', subject: 'both' }, { name: BEN, level: 'P6', subject: 'math' }];
export const home = (lab, page) => lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && assignmentsLoaded && myStudents.length && view === 'home', null, 25000).then(() => lab.wait(500));
export const who = page => page.evaluate(() => activeStudent().name);
export async function be(lab, page, name) { for (let i = 0; i < 4 && await who(page) !== name; i++) { await page.locator('#whoSwitch').click({ timeout: 5000 }).catch(() => page.click('#whoAmI', { timeout: 5000 })); await lab.wait(350); await home(lab, page); } return await who(page) === name; }
export const shelf = page => page.locator('#wsList').innerText();
export const doc = async (lab, id) => (await lab.db.collection('tutorWorksheets').doc(id).get()).data();
export const setPaper = async (lab, id, o = {}) => { const p = 'tutor-worksheets/' + id + '.pdf'; await lab.bucket.file(p).save(await lab.pdf(1), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc(id).set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 1, createdAt: lab.Timestamp.now(), ...o }); };
export const diag = (level, topic, got, att, subject = 'math') => ({ score: { attempted: att, awarded: got, total: att, right: got, count: att }, diagnostic: { v: 1, subject, level, at: Date.now() - 5e9, rows: [{ t: '', n: topic, lo: '', q: 1, tot: att, got, att }] } });
export const moveTo = async (lab, T, account, nth, level) => { await T.evaluate(() => openPeople()); await T.locator('#peopleBody').locator('text=' + account).first().click(); await T.locator('button', { hasText: 'Edit access' }).nth(nth).click(); await T.selectOption('#centreStudentLevel', level); await T.locator('.centreModalFoot button', { hasText: 'Save access' }).click(); await lab.until(T, () => !document.querySelector('.centreModalBack')); await lab.wait(400); };
export const bookIds = page => page.evaluate(() => myMistakes().map(m => m.id).sort().join());
export const roster = async (lab, uid) => (await lab.db.collection('studentProfiles').doc(uid).get()).data().tutorOnboard.students.map(s => s.name.split(' ')[0] + ' ' + s.level).join();
