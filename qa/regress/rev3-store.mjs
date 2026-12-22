/* Round three, read with fresh eyes: two in one level who go up a year, the marks of a new go, and an upload that waited its turn. */
import { start, press, ended, table, Q, until, quiet } from '../mark2-help.mjs';
import { KEYED, noErrors, on, isOpen } from '../saving-help.mjs';
const PCT = { lo: 'P5.PCT.1.3', topic: 'Percentage' }, doc = async (lab, id) => (await lab.db.collection('tutorWorksheets').doc(id).get()).data();
const home = (lab, page) => lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && assignmentsLoaded && myStudents.length && view === 'home', null, 20000).then(() => lab.wait(500));
const moveTo = async (lab, T, name, level) => { await T.evaluate(() => openPeople()); await T.locator('#peopleBody').locator('text=' + name).first().click(); await T.locator('button', { hasText: 'Edit access' }).nth(name.startsWith('Ann') ? 0 : 1).click(); await T.selectOption('#centreStudentLevel', level); await T.locator('.centreModalFoot button', { hasText: 'Save access' }).click(); await lab.until(T, () => !document.querySelector('.centreModalBack')); };

/* January, and twins: their old papers were both children's, and stay both children's when the teacher moves one and then the other. They used to become the second one's, for good. */
export async function twinsGoUpAYear(lab) {
  const t = await lab.teacher(), fam = await lab.student({ name: 'Ann Goh', students: [{ name: 'Ann Goh', level: 'P5', subject: 'math' }, { name: 'Ben Goh', level: 'P5', subject: 'math' }] }), old = await lab.worksheet(fam, { name: 'Old paper', pageCount: 1, body: KEYED });
  const T = await lab.page({ user: t, size: 'laptop' }), page = await lab.page({ user: fam, size: 'ipad' }), kids = async () => (await lab.db.collection('studentProfiles').doc(fam.uid).get()).data().tutorOnboard.students.map(s => s.level).join();
  const both = async when => { await page.reload(); for (let i = 0; i < 2; i++) { await home(lab, page); const s = await page.locator('#wsList').innerText(); lab.ok(when + ': ' + await page.evaluate(() => activeStudent().name) + ' sees it', /Old paper/.test(s), s.slice(0, 200)); await page.click('#whoSwitch'); await lab.wait(300); } };
  await moveTo(lab, T, 'Ann Goh', 'P6'); lab.ok('(Ann is moved)', await kids() === 'P6,P5', await kids()); await both('one moved up');
  await T.reload(); await lab.until(T, () => currentUser && worksheetsLoaded); await moveTo(lab, T, 'Ben Goh', 'P6'); lab.ok('(and Ben)', await kids() === 'P6,P6', await kids()); await both('both moved up'); lab.ok('it is nobody’s alone', !(await doc(lab, old)).child, (await doc(lab, old)).child); noErrors(lab, page); noErrors(lab, T);
}
twinsGoUpAYear.limit = 120000;

/* Marked, done again, marked again: the card gives this go's marks. And marked and done again on the iPad with the laptop open on it all the while: the laptop's next save keeps the last go. */
export async function theMarksOfANewGo(lab) {
  table(lab, { 1: [Q('1', 'wrong', '0/2', PCT), Q('2', 'correct', '1/1', { y: 1, ...PCT })] }); const { kid, id, page } = await start(lab, { pages: 1 }); page.on('dialog', d => d.accept().catch(() => {})); const B = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(B, id); await isOpen(lab, B, id); await press(page); await ended(lab, page); await until(async () => (await lab.saved(id)).score?.attempted === 2);
  const again = async () => { await page.locator('#buddyFoot button', { hasText: 'Practise again' }).click(); await lab.until(page, () => !marking.items.length && !dirty && !savingNow); }; await again(); lab.ok('the last go stands', (await doc(lab, id)).score.last === true, (await doc(lab, id)).score);
  await lab.write(B, 1); await lab.until(B, () => !dirty && !savingNow && !marking.items.length, null, 20000); let d = await doc(lab, id); lab.ok('the laptop, open since before it was marked, writes on it, and the last go still stands', d.score.last === true && d.score.attempted === 2 && d.diagnostic?.rows?.length === 1, [d.score, d.diagnostic]); await B.close();
  await page.reload({ waitUntil: 'load' }); await lab.signIn(page); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await press(page); await ended(lab, page); await lab.until(page, () => !dirty && !savingNow && marking.runAt);
  d = await doc(lab, id); lab.ok('marked again, it is not the last go any more', d.score.attempted === 2 && !d.score.last, d.score); await page.reload({ waitUntil: 'load' }); await lab.signIn(page); await home(lab, page); const chip = await page.locator('#wsList .chipScore').first().innerText(); lab.ok('and the card says so', !/Last go/.test(chip) && /1\/2/.test(chip), chip); quiet(lab, page);
}
theMarksOfANewGo.limit = 150000;

/* Two uploads, one after the other, and then a paper is opened to write on: the second upload goes in behind it. It used to take the page. */
export async function theUploadThatWaited(lab) {
  const kid = await lab.student(), mine = await lab.worksheet(kid, { name: 'Being written', pageCount: 1, body: KEYED }), page = await lab.page({ user: kid }); await lab.until(page, i => worksheets.some(w => w.id === i), mine); let held = true;
  await page.route(/:9199\/.*\/o/, async r => { while (held && r.request().method() === 'POST') await lab.wait(100); return r.fallback().catch(() => {}); }); const has = n => on(lab, async () => (await lab.db.collection('tutorWorksheets').get()).docs.some(d => d.data().name === n));
  const send = async name => page.evaluate(async ([name, b64]) => { const b = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); openUploadModal(); document.getElementById('upName').value = name; handleUpload([new File([b], name + '.pdf', { type: 'application/pdf' })]); }, [name, Buffer.from(await lab.pdf(1)).toString('base64')]);
  await send('First'); await lab.wait(400); await send('Second'); await lab.wait(300); await page.evaluate(i => { openWorksheet(i); }, mine); lab.ok('(the paper is open)', await isOpen(lab, page, mine)); held = false; lab.ok('both are on the shelf', await has('First') && await has('Second')); await lab.wait(2500);
  const s = await page.evaluate(() => [view, docName]); lab.ok('and the paper being written on is still there', s[0] === 'ws' && s[1] === 'Being written', s);
  held = true; await page.click('#backBtn'); await home(lab, page); await send('Third'); await lab.wait(300); await send('Fourth'); await lab.wait(300); held = false; lab.ok('with nothing else chosen, the last one opens as ever', await lab.until(page, () => view === 'ws' && docName === 'Fourth', null, 40000), await page.evaluate(() => [view, docName]));
  await lab.until(page, () => !uploadJob && !dirty && !savingNow, null, 40000); const told = await page.evaluate(() => { window.__same = true; uploadJob = new Promise(() => {}); document.getElementById('newVersionGo').click(); return document.getElementById('toast').textContent; }); await lab.wait(1500);
  lab.ok('and “Update now” waits for an upload that has not gone yet', /Try again in a moment/.test(told) && await page.evaluate(() => window.__same === true), told); noErrors(lab, page);
}
theUploadThatWaited.limit = 120000;
