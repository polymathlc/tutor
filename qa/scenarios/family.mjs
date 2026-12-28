/* Whose paper is it: a child who goes up a year, and children who share one sign-in. */
import { KEYED, words, said, noErrors, line, quiet, on, listed } from '../saving-help.mjs';
const setPaper = async (lab, id = 'set1', o = {}) => { const p = 'tutor-worksheets/' + id + '.pdf'; await lab.bucket.file(p).save(await lab.pdf(1), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc(id).set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 1, createdAt: lab.Timestamp.now(), ...o }); };
const home = (lab, page) => lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && assignmentsLoaded && myStudents.length && view === 'home', null, 20000).then(() => lab.wait(500));
const shelf = page => page.locator('#wsList').innerText();
const doc = async (lab, id) => (await lab.db.collection('tutorWorksheets').doc(id).get()).data();
const other = async (lab, page) => { await page.click('#whoSwitch'); await lab.wait(300); await home(lab, page); };
const start = async (lab, page) => { await page.evaluate(() => { startAssignment('set1'); }); await lab.wsReady(page); };
const leave = async (lab, page) => { await quiet(lab, page); await page.click('#backBtn'); await home(lab, page); };
const moveTo = async (lab, T, name, level) => { await T.evaluate(() => openPeople()); await T.locator('#peopleBody').locator('text=' + name).first().click(); await T.locator('button', { hasText: 'Edit access' }).first().click(); await T.selectOption('#centreStudentLevel', level); await T.locator('.centreModalFoot button', { hasText: 'Save access' }).click(); await lab.until(T, () => !document.querySelector('.centreModalBack')); };

/* January: the teacher moves a child from P5 to P6. */
export async function movingUpKeepsTheirPapers(lab) {
  const t = await lab.teacher(); await setPaper(lab); await setPaper(lab, 'set2', { name: 'Next year', level: 'P6' }); const kid = await lab.student({ name: 'Caius Tan', level: 'P5', subject: 'both' }), own = await lab.worksheet(kid, { name: 'My own revision', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid, size: 'ipad' });
  await home(lab, page); await start(lab, page); await line(lab, page, 200); await leave(lab, page); const T = await lab.page({ user: t, size: 'laptop' }); await moveTo(lab, T, 'Caius Tan', 'P6');
  await page.reload(); await home(lab, page); const after = await shelf(page); lab.ok('their own upload is still on the shelf', /My own revision/.test(after), after.slice(0, 300)); lab.ok('and so is the class paper they had begun', /Set paper/.test(after)); lab.ok('this year’s shelf is above last year’s, and each says its class', /P6 · Mathematics[\s\S]*P5 · Mathematics/.test(after), after.slice(0, 600)); await lab.shot(page, 'moved-up', { full: true });
  await start(lab, page); lab.ok('“Carry on” opens what they wrote', await page.evaluate(() => annotations.length) === 1); await page.goto(lab.site + '/index.html?ws=set1'); lab.ok('a link to the class paper opens their copy', await lab.until(page, () => view === 'ws' && annotations.length === 1, null, 15000), await lab.text(page, '#toast')); await page.goto(lab.site + '/index.html?ws=' + own); lab.ok('and a link to their own opens that', await lab.until(page, () => view === 'ws' && docName === 'My own revision', null, 15000)); noErrors(lab, page); noErrors(lab, T);
}
movingUpKeepsTheirPapers.limit = 100000;

/* A family that has not opened the app since: at the moment the teacher moves the elder, her old papers get her name, so they are not her brother's when he is moved into her old level. */
export async function movingAFamilyUpMixesNothing(lab) {
  const t = await lab.teacher(), fam = await lab.student({ name: 'Mei Ling Goh', students: [{ name: 'Mei Ling Goh', level: 'P5', subject: 'math' }, { name: 'Jun Wei Goh', level: 'P4', subject: 'math' }] }), hers = await lab.worksheet(fam, { name: 'Her old one', pageCount: 1, body: KEYED }), his = await lab.worksheet(fam, { name: 'His old one', level: 'P4', pageCount: 1, body: KEYED });
  const T = await lab.page({ user: t, size: 'laptop' }); await moveTo(lab, T, 'Mei Ling Goh', 'P6'); lab.ok('the old papers have their names', (await doc(lab, hers)).child === 'Mei Ling Goh' && (await doc(lab, his)).child === 'Jun Wei Goh', [(await doc(lab, hers)).child, (await doc(lab, his)).child]);
  const p = (await lab.db.collection('studentProfiles').doc(fam.uid).get()).data(), kids = p.tutorOnboard.students; lab.ok('(and she is moved)', kids[0].level === 'P6', kids); await lab.db.collection('studentProfiles').doc(fam.uid).update({ 'tutorOnboard.students': [kids[0], { ...kids[1], level: 'P5' }] });
  const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); let s = await shelf(page); lab.ok('she sees hers and not his', /Her old one/.test(s) && !/His old one/.test(s), s.slice(0, 300)); await other(lab, page); s = await shelf(page); lab.ok('he sees his and not hers', !/Her old one/.test(s) && /His old one/.test(s), s.slice(0, 300)); noErrors(lab, page); noErrors(lab, T);
}
movingAFamilyUpMixesNothing.limit = 90000;

/* Two in one level: each has a copy of their own of the class's paper, and an upload is the child's who chose the file. */
export async function twoChildrenInOneLevel(lab) {
  await lab.teacher(); await setPaper(lab); const fam = await lab.student({ students: [{ name: 'Ann Goh', level: 'P5', subject: 'math' }, { name: 'Ben Goh', level: 'P5', subject: 'math' }] }), page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await start(lab, page); lab.ok('the open paper knows whose it is', await page.evaluate(() => wsMeta.child) === 'Ann Goh'); await line(lab, page, 200); await leave(lab, page);
  await other(lab, page); await words(page); await page.evaluate(() => { startAssignment('set1'); }); await lab.wsReady(page); lab.ok('Ben’s copy has nothing of Ann’s on it', await page.evaluate(() => annotations.length) === 0 && await page.evaluate(() => wsMeta.child) === 'Ben Goh'); await line(lab, page, 260); await line(lab, page, 320); await leave(lab, page);
  const kept = (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', fam.uid).get()).docs.map(d => d.data().child).sort().join(); lab.ok('one copy each', kept === 'Ann Goh,Ben Goh', kept);
  await lab.upload(page, { name: 'Ben’s own', pdf: await lab.pdf(1) }); await lab.until(page, () => currentDocId && wsMeta.child === 'Ben Goh' && docName === 'Ben’s own', null, 20000); const up = await page.evaluate(() => currentDocId); lab.ok('an upload carries the name', (await doc(lab, up)).child === 'Ben Goh', (await doc(lab, up)).child); await lab.wsReady(page); await leave(lab, page);
  await other(lab, page); const s = await shelf(page); lab.ok('Ann does not see it', !/Ben’s own/.test(s), s.slice(0, 200)); await start(lab, page); lab.ok('and her copy is as she left it', await page.evaluate(() => annotations.length) === 1); noErrors(lab, page);
}
twoChildrenInOneLevel.limit = 90000;

/* Papers from before the name was kept get it quietly, while the levels are plain; a child taken off or renamed leaves nothing out of reach; and a shelf is never "none" when it is only a brother's. */
export async function oldPapersAndNamesThatGo(lab) {
  const fam = await lab.student({ students: [{ name: 'Mei Goh', level: 'P5', subject: 'math' }, { name: 'Jun Goh', level: 'P4', subject: 'math' }] }), a = await lab.worksheet(fam, { name: 'Alpha', pageCount: 1, body: KEYED }), page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page);
  lab.ok('the old paper gets its name by itself', await on(lab, async () => (await doc(lab, a)).child === 'Mei Goh'), (await doc(lab, a)).child); lab.ok('and nothing else about it moves', JSON.stringify((await lab.saved(a)).body.annotations) === '[]' && (await doc(lab, a)).name === 'Alpha');
  await other(lab, page); let s = await shelf(page); lab.ok('the brother’s empty shelf says whose papers there are, never “none”', !/No worksheets yet/.test(s) && /Mei Goh/.test(s) && /Change/.test(s), s); await lab.shot(page, 'empty-for-him');
  await page.goto(lab.site + '/index.html?ws=' + a); await home(lab, page); lab.ok('a link to her paper says whose it is', await lab.until(page, () => /Mei Goh’s/.test(document.getElementById('toast').textContent), null, 5000), await lab.text(page, '#toast'));
  await lab.db.collection('studentProfiles').doc(fam.uid).update({ 'tutorOnboard.students': [{ name: 'Mei Ling Goh', level: 'P5', subject: 'math' }, { name: 'Jun Goh', level: 'P4', subject: 'math' }] }); await page.reload(); await home(lab, page); s = await shelf(page); lab.ok('renamed: both can reach it, and the card says whose it was', /Alpha/.test(s) && /Mei Goh’s/.test(s), s.slice(0, 300)); await lab.openWs(page, a); lab.ok('and it opens', await page.evaluate(() => docName) === 'Alpha'); noErrors(lab, page);
}
oldPapersAndNamesThatGo.limit = 80000;

/* Rules that do not know the field: the paper is written all the same. */
export async function theRulesRefuseTheName(lab) {
  await lab.teacher(); await setPaper(lab); const fam = await lab.student({ students: [{ name: 'Ann Goh', level: 'P5', subject: 'math' }, { name: 'Ben Goh', level: 'P5', subject: 'math' }] }), page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page);
  await page.evaluate(() => { const ref = db.collection(COLLECTION).doc('probe'), P = Object.getPrototypeOf(ref), set = P.set; P.set = function (d, o) { if (d && d.child) { window.__refused = (window.__refused || 0) + 1; return Promise.reject(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' })); } return set.call(this, d, o); }; });
  await start(lab, page); lab.ok('(it was refused with the name on)', await page.evaluate(() => window.__refused) === 1); lab.ok('the paper is started without it', !(await doc(lab, await page.evaluate(() => currentDocId))).child); await line(lab, page, 200); await quiet(lab, page); lab.ok('and saves', (await lab.saved(await page.evaluate(() => currentDocId))).body.annotations.length === 1); await leave(lab, page);
  await lab.upload(page, { name: 'Ann’s own', pdf: await lab.pdf(1) }); lab.ok('and an upload gets in too', await on(lab, async () => (await lab.db.collection('tutorWorksheets').get()).docs.some(d => d.data().name === 'Ann’s own' && !d.data().child)) && await page.evaluate(() => window.__refused) === 2, await page.evaluate(() => window.__refused)); noErrors(lab, page);
}

/* Who is working, and how to change it. */
export async function whoIsWorking(lab) {
  const kids = [{ name: 'Ann Goh Mei Lin', level: 'P5', subject: 'both' }, { name: 'Ben Goh Jun Wei', level: 'P5', subject: 'math' }, { name: 'Cat Goh', level: 'P4', subject: 'science' }], fam = await lab.student({ students: kids });
  for (const size of ['ipad', 'ipadWide', 'laptop', 'phone']) { const page = await lab.page({ user: fam, size }); await home(lab, page); lab.ok(size + ': the way to change child can be seen', await lab.text(page, '#whoSwitch') !== null && /Change/.test(await lab.text(page, '.whoSwitchDo') || ''), await lab.text(page, '#whoSwitch')); lab.ok(size + ': nothing runs off the side', !(await lab.sideways(page)).length, await lab.sideways(page)); await lab.shot(page, 'who-' + size); await page.context().close(); }
  const page = await lab.page({ user: fam, size: 'ipad' }); await home(lab, page); await other(lab, page); await lab.db.collection('studentProfiles').doc(fam.uid).update({ 'tutorOnboard.students': kids.slice(1) }); await page.reload(); await home(lab, page); lab.ok('Ben is still the one working after Ann is taken off', /^Ben/.test(await page.evaluate(() => activeStudent().name)), await page.evaluate(() => activeStudent().name)); noErrors(lab, page);
  const one = await lab.page({ user: await lab.student(), size: 'ipad' }); await home(lab, one); lab.ok('with one child there is nothing to change', await lab.text(one, '#whoSwitch') === null);
}
whoIsWorking.limit = 90000;
