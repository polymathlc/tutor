/* 📚 Polymath Papers' three buttons (papers-home.js, v1.117.0), against the real emulators: New paper from the library,
   Practice mistakes by subject, Continue worksheet, and the student at the top left. `answer: false` throughout: these
   scenarios answer “Who is this for?” by hand. */
import { mistake } from '../practice-help.mjs';
const AT = '/papers.html', ANN = 'Ann Goh', BEN = 'Ben Goh', KIDS = [{ name: ANN, level: 'P5', subject: 'both' }, { name: BEN, level: 'P4', subject: 'science' }];
const home = (lab, page) => lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && assignmentsLoaded && mistakesKnown() && view === 'home', null, 20000).then(() => lab.wait(400));
const asked = (lab, page) => lab.until(page, () => { const m = document.getElementById('studentsModal'); return m && m.classList.contains('open') && document.getElementById('stuTitle').textContent === 'Who is this for?'; }, null, 5000);
const answer = (page, name) => page.locator('#studentsModal button.stuRow', { hasText: name }).first().click();
const noErrors = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
const sheets = async (lab, uid) => (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', uid).get()).docs.map(d => ({ id: d.id, ...d.data() }));
const on = async (lab, ask, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ask()) return true; await lab.wait(200); } return false; };
const choose = async (lab, page, name) => { await page.click('#paWho'); await page.locator('#paWhoPop .paPopRow', { hasText: name }).first().click(); await lab.until(page, n => document.querySelector('#paWho b').textContent === n, name); await home(lab, page); };
const papers = (page, sel = '#paPapers') => page.locator(sel + ' .paRow').evaluateAll(n => n.map(x => x.innerText.replace(/\s+/g, ' ')));
const library = async (lab, page) => { await page.click('#paNew'); return lab.until(page, () => document.querySelectorAll('#paPapers .paRow').length > 0, null, 15000); };
const back = async (lab, page) => { await lab.until(page, () => !dirty && !savingNow, null, 20000); await page.click('#backBtn'); await home(lab, page); };
const MARKED = { score: { correct: 9, attempted: 12 }, diagnostic: { rows: [{ ok: 9, half: 0, no: 3, blank: 0 }] } };
/* The library's own site and the file it leads to. */
const fetching = async (lab, pages = 1) => { const file = await lab.pdf(pages); lab.asks = 0; lab.paper = async url => { if (url.includes('sgexam.com')) { lab.asks++; return new Response('<html><title>Paper</title><a href="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view">Download</a></html>', { headers: { 'Content-Type': 'text/html' } }); } return new Response(file, { headers: { 'Content-Type': 'application/pdf' } }); }; };
/* What is on the home screen to press, under the header. */
const buttons = page => page.evaluate(() => [...document.querySelectorAll('#homeView button, #homeView a, #homeView input, #homeView select')].filter(n => n.checkVisibility()).map(n => n.id || n.textContent.trim().slice(0, 30)));

/* The whole of the ask, in one go: three buttons, a paper from the library, and it is remembered. */
export async function aPaperFromTheLibraryIsRemembered(lab) {
  await fetching(lab); const fam = await lab.student({ students: KIDS }), page = await lab.page({ user: fam, size: 'ipad', path: AT, answer: false }); await home(lab, page);
  lab.ok('three buttons on the home screen, and nothing else', JSON.stringify(await buttons(page)) === '["paNew","paMistakes","paContinue"]', await buttons(page));
  lab.ok('the student working is at the top left', await page.evaluate(() => { const r = document.getElementById('paWho').getBoundingClientRect(); return r.left < 40 && r.top < 40 && document.querySelector('#paWho b').textContent === 'Ann Goh'; }), await lab.text(page, '#paWho'));
  await lab.shot(page, 'home');
  await page.click('#paNew'); lab.ok('two students: the first tap of the visit asks who it is for', await asked(lab, page)); await lab.shot(page, 'who'); await answer(page, ANN);
  lab.ok('then the papers come', await lab.until(page, () => document.querySelectorAll('#paPapers .paRow').length > 5, null, 15000));
  await page.selectOption('#paPick-level', 'P5'); await page.selectOption('#paPick-subject', 'Maths'); await page.selectOption('#paPick-school', 'ACS Junior');
  const few = await papers(page); lab.ok('level, subject and school leave only that school’s papers', few.length > 0 && few.every(x => /ACS Junior/.test(x) && /P5 Math/.test(x)), few.slice(0, 4)); await lab.shot(page, 'library');
  await page.selectOption('#paPick-exam', { index: 1 }); lab.ok('and the exam fewer still', (await papers(page)).length <= few.length && (await papers(page)).length > 0);
  const url = await page.locator('#paPapers .paRow').first().getAttribute('data-url'); await page.locator('#paPapers .paRow').first().click(); await lab.wsReady(page, 40000);
  lab.ok('a tap brings the paper in and opens it', await page.evaluate(() => view === 'ws' && pages.length === 1)); const id = await page.evaluate(() => currentDocId);
  const w = (await sheets(lab, fam.uid)).find(x => x.id === id); lab.ok('it is Ann’s, it remembers which paper it is, and when it was opened', w && w.child === ANN && w.paperUrl === url && !!w.lastOpenedAt && /ACS Junior/.test(w.name), w && [w.child, w.paperUrl, !!w.lastOpenedAt, w.name]);
  lab.ok('it was not set for any class', !(await lab.db.collection('tutorAssignments').get()).size); await lab.wait(1500);
  await lab.shot(page, 'paper-open'); await back(lab, page); lab.ok('leaving it is back to the three buttons', JSON.stringify(await buttons(page)) === '["paNew","paMistakes","paContinue"]', await buttons(page));
  await page.click('#paNew'); lab.ok('the second tap of the visit does not ask again', await lab.until(page, () => PapersHome.panel() === 'new' && !document.querySelector('#studentsModal.open')));
  await page.selectOption('#paPick-school', 'ACS Junior'); const row = page.locator('#paPapers .paRow[data-url="' + url + '"]'); const says = (await row.innerText()).replace(/\s+/g, ' ');
  lab.ok('the paper says it was opened, with the date and the time', /Last opened (today|\d+ \w+( \d{4})?),? ?(at )?\d{1,2}[:.]\d\d ?(am|pm)/i.test(says), says); await lab.shot(page, 'library-opened');
  await row.click(); lab.ok('tapped again, it says so before anything is fetched', await lab.until(page, () => document.querySelector('#paAgain.open')) && lab.asks === 1, [lab.asks, await lab.text(page, '#paAgain')]); await lab.shot(page, 'again');
  await page.click('#paAgain .paPrimary'); await lab.wsReady(page); lab.ok('“Continue it” opens the same worksheet, not another copy', await page.evaluate(() => currentDocId) === id && (await sheets(lab, fam.uid)).length === 1); await back(lab, page);
  await page.click('#paNew'); await page.selectOption('#paPick-school', 'ACS Junior'); await page.check('#paFresh'); lab.ok('“Hide papers already opened” takes it out of the list', !(await page.locator('#paPapers .paRow[data-url="' + url + '"]').count()) && (await papers(page)).length > 0);
  await page.click('#paBack'); await choose(lab, page, BEN); await library(lab, page); await page.selectOption('#paPick-level', 'P5'); await page.selectOption('#paPick-subject', 'Maths'); await page.selectOption('#paPick-school', 'ACS Junior');
  const his = (await row.innerText()).replace(/\s+/g, ' '); lab.ok('for Ben the same paper is a new one', /Start/.test(his) && !/Last opened/.test(his), his); noErrors(lab, page);
}
aPaperFromTheLibraryIsRemembered.limit = 170000;

/* Papers from before today: no address on them, no opening date, no student. Nothing is made up. */
export async function olderPapersAreKeptAsTheyAre(lab) {
  const kid = await lab.student({ name: ANN, subject: 'math' }), P5 = { level: 'P5', subject: 'math', pageCount: 1 }, FV = lab.FieldValue;
  const lib = await lab.worksheet(kid, { ...P5, name: '2026 P5 Maths End Of Year Exam ACS Junior' }), bare = await lab.worksheet(kid, { ...P5, name: 'Fractions homework' }), done = await lab.worksheet(kid, { ...P5, name: 'All marked', extra: MARKED });
  const col = lab.db.collection('tutorWorksheets'); await col.doc(bare).update({ lastOpenedAt: FV.delete(), updatedAt: FV.delete(), createdAt: FV.delete() }); const was = (await col.doc(bare).get()).data();
  const page = await lab.page({ user: kid, size: 'phone', path: AT, answer: false }); await home(lab, page); lab.ok('the home screen counts the unfinished', /2 unfinished papers/.test(await lab.text(page, '#paContinue')), await lab.text(page, '#paContinue')); await lab.shot(page, 'phone-home');
  await page.click('#paContinue'); const going = await papers(page, '#paGoing'); lab.ok('one student: nobody asks', !await page.evaluate(() => !!document.querySelector('#studentsModal.open'))); lab.ok('both unfinished papers are there', going.length === 2 && going.some(x => /Fractions homework/.test(x)), going);
  lab.ok('the one with no date says so, and none is made up', going.some(x => /Fractions homework/.test(x) && /No opening date kept/.test(x)), going); lab.ok('the finished one is folded away', /Finished papers \(1\)/.test(await lab.text(page, '#paDone')) && !going.some(x => /All marked/.test(x)), await lab.text(page, '#paDone')); await lab.shot(page, 'phone-continue');
  await page.click('#paBack'); await library(lab, page); await page.selectOption('#paPick-school', 'ACS Junior'); const row = (await papers(page)).find(x => /End Of Year/i.test(x) && /2026/.test(x)); lab.ok('a library paper brought in before is known by its name', !!row && /Last opened/.test(row), (await papers(page)).slice(0, 4)); await lab.shot(page, 'phone-library');
  await page.click('#paBack'); await page.click('#paContinue'); await page.click('#paDone summary'); await page.locator('#paDone .paSheet[data-id="' + done + '"]').click(); await lab.wsReady(page); lab.ok('a finished paper opens too', await page.evaluate(() => currentDocId) === done); await back(lab, page);
  lab.ok('looking changed nothing on the old paper', JSON.stringify((await col.doc(bare).get()).data()) === JSON.stringify(was)); lab.ok('nothing runs off the side', !(await lab.sideways(page)).length, await lab.sideways(page)); void lib; noErrors(lab, page);
}
olderPapersAreKeptAsTheyAre.limit = 120000;

/* Practice mistakes: the four subjects, one at a time, and each student their own. */
export async function mistakesAreSplitBySubjectAndStudent(lab) {
  const fam = await lab.student({ students: KIDS }), m = (id, child, subject, o = {}) => mistake(lab, fam.uid, { id, child, subject, docName: subject + ' paper', question: 'A ' + subject + ' question, ' + id, ...o });
  await m('a1', ANN, 'math'); await m('a2', ANN, 'math', { number: '2', cleared: true }); await m('a3', ANN, 'science', { number: '3' }); await m('b1', BEN, 'english', { level: 'P4' }); await m('b2', BEN, 'chinese', { level: 'P4' }); await m('b3', BEN, 'science', { level: 'P4' });
  const page = await lab.page({ user: fam, size: 'ipad', path: AT, answer: false }); await home(lab, page); lab.ok('the button counts Ann’s own', /2 to redo/.test(await lab.text(page, '#paMistakes')), await lab.text(page, '#paMistakes'));
  await page.click('#paMistakes'); await asked(lab, page); await answer(page, ANN); await lab.until(page, () => document.querySelectorAll('.paSubjectGo').length >= 4);
  const tiles = () => page.locator('.paSubjectGo').evaluateAll(n => n.map(x => x.dataset.subject + (x.disabled ? ':none' : ':open'))); lab.ok('Math, Science, English and Chinese, in that order', JSON.stringify(await tiles()) === '["math:open","science:open","english:none","chinese:none"]', await tiles()); await lab.shot(page, 'mistakes');
  await page.click('.paSubjectGo[data-subject="math"]'); lab.ok('Math opens the practice', await lab.until(page, () => document.querySelector('#qpModal.open'), null, 8000), await page.evaluate(() => [...document.querySelectorAll('.modalBack.open')].map(n => n.id))); await lab.shot(page, 'practice-setup');
  const inIt = await page.evaluate(() => ({ title: document.getElementById('qpTitle').textContent, subject: qp.subject })); lab.ok('on Math alone, in Ann’s name', /Math/.test(inIt.title) && /Ann/.test(inIt.title) && inIt.subject === 'math', inIt);
  const start = page.locator('#qpModal .btnPrimary:visible').first(); await start.click(); lab.ok('and the question is hers', await lab.until(page, () => /A math question, a1/.test(document.body.innerText), null, 10000), await page.evaluate(() => document.querySelector('.modalBack.open, main') && document.querySelector('.modalBack.open, main').innerText.slice(0, 400))); await lab.shot(page, 'practice');
  await page.evaluate(() => { document.querySelectorAll('.modalBack.open').forEach(n => n.classList.remove('open')); goHome(); }); await home(lab, page); lab.ok('back on the four subjects', await page.evaluate(() => PapersHome.panel()) === 'mistakes'); await page.locator('.paSubject-science .paSee').click(); lab.ok('“See the list” is the mistake book on that subject', await lab.until(page, () => view === 'mistake' && /A science question, a3/.test(document.getElementById('mistList').innerText) && !/A math question/.test(document.getElementById('mistList').innerText)), await page.evaluate(() => [view, document.getElementById('mistList').innerText.slice(0, 200)])); await lab.shot(page, 'book');
  await page.evaluate(() => goHome()); await home(lab, page); if (await page.evaluate(() => PapersHome.panel()) !== 'mistakes') await page.click('#paMistakes'); await page.locator('.paSubject-science .paPdf').click();
  lab.ok('“PDF to print” is this subject’s mistakes, and hers alone', await lab.until(page, () => document.getElementById('mpdfModal').classList.contains('open') && mpdf && mpdf.ids.length > 0 && mpdf.ids.every(id => mistakeById(id).subject === 'science')), await page.evaluate(() => mpdf && mpdf.ids)); await page.click('#mpdfGo'); lab.ok('and it is made', await lab.until(page, () => mpdf && mpdf.step === 'ready' && mpdf.file.size > 5000, null, 15000), await page.evaluate(() => mpdf && mpdf.step)); await lab.shot(page, 'pdf'); await page.evaluate(() => mpdfShut()); await page.click('#paBack');
  await page.evaluate(() => goHome()); await home(lab, page); await choose(lab, page, BEN); lab.ok('Ben has his own three', /3 to redo/.test(await lab.text(page, '#paMistakes')), await lab.text(page, '#paMistakes')); await page.click('#paMistakes'); lab.ok('in his own subjects', JSON.stringify(await tiles()) === '["math:none","science:open","english:open","chinese:open"]', await tiles());
  await page.goBack(); lab.ok('the browser’s Back is the three buttons', await lab.until(page, () => PapersHome.panel() === 'home' && document.getElementById('paNew').checkVisibility())); noErrors(lab, page);
}
mistakesAreSplitBySubjectAndStudent.limit = 150000;

/* The student at the top left: added up to five, each with their own papers; a bigger family keeps everyone. */
export async function upToFiveStudentsOnAnAccount(lab) {
  const fam = await lab.student({ name: ANN, level: 'P5', subject: 'math' }), old = await lab.worksheet(fam, { name: 'Ann’s older paper', pageCount: 1 }), page = await lab.page({ user: fam, size: 'laptop', path: AT, answer: false }); await home(lab, page); await lab.shot(page, 'laptop-home');
  const add = async (name, level, subject) => { await page.click('#paWho'); await page.click('#paAddStudent'); await page.fill('#stuName', name); await page.locator('#stuAdd .pickChip', { hasText: new RegExp('^' + level + '$') }).click(); await page.locator('#stuAdd .pickChip', { hasText: subject }).first().click(); if (name === 'Ben') await lab.shot(page, 'add'); await page.click('#stuAddSave'); return lab.until(page, n => document.querySelector('#paWho b').textContent === n && !document.querySelector('#studentsModal.open'), name, 15000); };
  lab.ok('Ben is added and is the one working', await add('Ben', 'P4', /^Science$/), await lab.text(page, '#paWho')); await home(lab, page); lab.ok('the older paper stays Ann’s, and Ben starts with none', (await sheets(lab, fam.uid)).find(x => x.id === old).child === ANN && /Nothing unfinished/.test(await lab.text(page, '#paContinue')), await lab.text(page, '#paContinue'));
  for (const n of ['Cai', 'Dee', 'Eve']) lab.ok(n + ' is added', await add(n, 'P5', /^Mathematics$/), await page.evaluate(() => (document.getElementById('stuAddMsg') || {}).textContent)); await page.click('#paWho'); lab.ok('five, and no sixth is offered', await page.locator('#paWhoPop .paPopRow').count() === 5 && !await page.locator('#paAddStudent').count(), await lab.text(page, '#paWhoPop')); await lab.shot(page, 'five');
  await page.keyboard.press('Escape'); const row = (await lab.db.collection('studentProfiles').doc(fam.uid).get()).data(); lab.ok('all five are on the family’s own list', row.tutorOnboard.students.map(s => s.name).join() === ANN + ',Ben,Cai,Dee,Eve' && row.tutorOnboard.parent === 'Parent Tan', row.tutorOnboard.students.map(s => s.name)); await choose(lab, page, ANN); lab.ok('back to Ann, and her paper is there', /1 unfinished/.test(await lab.text(page, '#paContinue')), await lab.text(page, '#paContinue'));
  await page.reload(); await home(lab, page); lab.ok('she is still the one after a reload', await page.locator('#paWho b').textContent() === ANN); noErrors(lab, page);
}
upToFiveStudentsOnAnAccount.limit = 150000;
export async function aFamilyOfSevenKeepsEveryone(lab) {
  const seven = ['Ada', 'Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus'].map(name => ({ name, level: 'P5', subject: 'math' })), fam = await lab.student({ students: seven }); await lab.worksheet(fam, { name: 'Gus’s paper', pageCount: 1, extra: { child: 'Gus' } });
  const page = await lab.page({ user: fam, size: 'phone', path: AT, answer: false }); await home(lab, page); await page.click('#paWho'); lab.ok('all seven can be chosen, and nobody is added', await page.locator('#paWhoPop .paPopRow').count() === 7 && !await page.locator('#paAddStudent').count(), await lab.text(page, '#paWhoPop')); await lab.shot(page, 'seven'); lab.ok('the last of them can be reached on a phone', await page.evaluate(() => { const n = [...document.querySelectorAll('#paWhoPop .paPopRow')].pop(); n.scrollIntoView({ block: 'nearest' }); const r = n.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; }));
  await page.locator('#paWhoPop .paPopRow', { hasText: 'Gus' }).click(); await home(lab, page); lab.ok('with their own papers', /1 unfinished/.test(await lab.text(page, '#paContinue')), await lab.text(page, '#paContinue')); lab.ok('and all seven are still on the list', (await lab.db.collection('studentProfiles').doc(fam.uid).get()).data().tutorOnboard.students.length === 7); noErrors(lab, page);
}

/* The teacher's own sign-in: his own children on Papers, and nothing of the centre's touched by it. */
export async function theTeachersOwnChildren(lab) {
  await fetching(lab); const t = await lab.teacher(), set = await lab.worksheet(t, { name: 'A class paper', pageCount: 1 }); await lab.db.collection('tutorAssignments').doc(set).set({ ...(await lab.db.collection('tutorWorksheets').doc(set).get()).data(), active: true, keyPages: [], keyRows: [], createdAt: lab.Timestamp.now() });
  const page = await lab.page({ user: t, size: 'ipad', path: AT, answer: false }), ready = () => lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && view === 'home' && document.getElementById('paNew').checkVisibility(), null, 20000).then(() => lab.wait(900)); await ready();
  lab.ok('three buttons for the teacher too', JSON.stringify(await buttons(page)) === '["paNew","paMistakes","paContinue"]', await buttons(page)); await lab.shot(page, 'teacher-home');
  await page.click('#paWho'); await lab.until(page, () => document.getElementById('paAddStudent')); await page.click('#paAddStudent'); await page.fill('#stuName', 'Zoe'); await page.locator('#stuAdd .pickChip', { hasText: /^P5$/ }).click(); await page.locator('#stuAdd .pickChip', { hasText: /^Mathematics$/ }).first().click(); await page.click('#stuAddSave');
  lab.ok('a child is added, and the page is theirs', await lab.until(page, () => document.querySelector('#paWho b') && document.querySelector('#paWho b').textContent === 'Zoe', null, 25000), await lab.text(page, '#paWho')); await ready(); lab.ok('no class paper is on the child’s list', /Nothing unfinished/.test(await lab.text(page, '#paContinue')), await lab.text(page, '#paContinue')); await lab.shot(page, 'teacher-child');
  lab.ok('nobody was added to the centre’s roster', !(await lab.db.collection('studentProfiles').doc(t.uid).get()).exists, (await lab.db.collection('studentProfiles').doc(t.uid).get()).data());
  await library(lab, page); await page.locator('#paPapers .paRow').first().click(); await lab.wsReady(page, 40000); await lab.wait(1200); const w = (await sheets(lab, t.uid)).find(x => x.child === 'Zoe'); lab.ok('a paper for Zoe is Zoe’s, and set for no class', !!w && !w.setOwed && (await lab.db.collection('tutorAssignments').get()).size === 1, w && [w.child, w.setOwed]); await lab.until(page, () => !dirty && !savingNow, null, 20000); await page.click('#backBtn'); await ready();
  lab.ok('it is on Zoe’s list', /1 unfinished/.test(await lab.text(page, '#paContinue')), await lab.text(page, '#paContinue')); await page.click('#paWho'); await page.locator('#paWhoPop .paPopRow').first().click(); lab.ok('and back to the teacher', await lab.until(page, () => /Teacher/.test((document.getElementById('paWho') || {}).innerText || ''), null, 25000), await lab.text(page, '#paWho')); await ready(); noErrors(lab, page);
  const desk = await lab.page({ user: t, size: 'laptop', path: '/index.html' }); await lab.until(desk, () => worksheetsLoaded); await lab.wait(800); const shelf = await desk.evaluate(() => [isAdmin(currentUser), worksheets.map(x => x.name).join(), !!document.getElementById('paHome')]); lab.ok('Study Buddy is the teacher’s own, with the class paper and not Zoe’s', shelf[0] === true && /A class paper/.test(shelf[1]) && !/,/.test(shelf[1]) && !shelf[2], shelf); noErrors(lab, desk);
}
theTeachersOwnChildren.limit = 170000;

/* Everything that left the home screen is in the menu, and works; the screens fit every size. */
export async function theMenuHoldsTheRest(lab) {
  const kid = await lab.student({ name: ANN, subject: 'math' }); await lab.worksheet(kid, { name: 'Division practice', pageCount: 1 }); await mistake(lab, kid.uid, { id: 'm1' });
  const page = await lab.page({ user: kid, size: 'smallPhone', path: AT, answer: false }), item = async words => { await page.click('#paMenuBtn'); await page.locator('#paMenu .paMenuRow', { hasText: words }).click(); }; await home(lab, page);
  await page.click('#paMenuBtn'); await lab.wait(300); await lab.shot(page, 'menu'); lab.ok('the menu fits a small phone', !(await lab.sideways(page)).length, await lab.sideways(page)); await page.click('#paMenuClose');
  await item('All my papers'); lab.ok('All my papers is Study Buddy’s own shelf', await lab.until(page, () => PapersHome.panel() === 'shelf' && document.getElementById('wsList').checkVisibility() && /Division practice/.test(document.getElementById('wsList').innerText))); await lab.shot(page, 'shelf'); await page.click('#paBack');
  await item('Mistake book'); lab.ok('Mistake book', await lab.until(page, () => view === 'mistake')); await page.evaluate(() => goHome()); await home(lab, page);
  await item('My progress'); lab.ok('My progress', await lab.until(page, () => document.querySelector('#progressModal.open'))); await page.keyboard.press('Escape'); await lab.wait(300);
  await item('Use my own PDF'); lab.ok('Use my own PDF is the upload window, for every subject', await lab.until(page, () => document.querySelector('#uploadModal.open')) && await page.evaluate(() => { const t = document.getElementById('uploadModal').innerText; return /English/.test(t) && /Chinese/.test(t) && !document.getElementById('upPick').checkVisibility(); }), await lab.text(page, '#uploadModal')); await lab.shot(page, 'own-pdf');
  await page.fill('#upName', 'My own'); const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10000 }), page.click('#upGo')]); await chooser.setFiles([{ name: 'own.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(1) }]); lab.ok('and it comes in, for the student', await lab.until(page, () => currentDocId && docName === 'My own' && view === 'ws', null, 25000)); await lab.wait(1000); await back(lab, page);
  await item('Whiteboards'); lab.ok('Whiteboards', await lab.until(page, () => view !== 'home' || !!document.querySelector('.modalBack.open'))); await lab.shot(page, 'boards'); noErrors(lab, page);
}
theMenuHoldsTheRest.limit = 150000;
export async function everyScreenFits(lab) {
  for (const [size, dark] of [['smallPhone'], ['phone', true], ['ipad'], ['ipadWide'], ['laptop'], [[740, 360]]]) {
    const fam = await lab.student({ students: KIDS }); await lab.worksheet(fam, { name: '2025 P5 Mathematics End Of Year Examination Methodist Girls’ School (Primary)', pageCount: 1, extra: { child: ANN } }); await mistake(lab, fam.uid, { id: 'm1', child: ANN });
    const page = await lab.page({ user: fam, size, path: AT, answer: false, dark: !!dark }), at = Array.isArray(size) ? 'short' : size; await home(lab, page);
    lab.ok(at + ': the three buttons are all on screen, and finger-sized', await page.evaluate(() => ['paNew', 'paMistakes', 'paContinue'].every(i => { const r = document.getElementById(i).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.height >= 56; })), await page.evaluate(() => ['paNew', 'paMistakes', 'paContinue'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return [r.top | 0, r.bottom | 0]; }).concat(innerHeight)));
    lab.ok(at + ': the greeting and the student’s whole name can be read', await page.evaluate(() => { const h = document.getElementById('paHello').getBoundingClientRect(), top = document.querySelector('#app > header').getBoundingClientRect().bottom, b = document.querySelector('#paWho b'); return h.top >= top - 1 && b.scrollWidth <= b.clientWidth + 1; }), await page.evaluate(() => { const b = document.querySelector('#paWho b'); return [document.getElementById('paHello').getBoundingClientRect().top, b.scrollWidth, b.clientWidth]; }));
    await lab.shot(page, 'fit-home-' + at, { quality: 70 }); for (const k of ['home', 'new', 'mistakes', 'continue', 'shelf']) { await page.evaluate(p => PapersHome.go(p), k); if (k === 'new') await lab.until(page, () => document.querySelectorAll('#paPapers .paRow').length > 0, null, 15000); await lab.wait(250); const bad = await lab.sideways(page); lab.ok(at + ': ' + k + ' stays inside the screen', !bad.length, bad); if (k !== 'home') await lab.shot(page, 'fit-' + k + '-' + at); }
    noErrors(lab, page); await page.context().close();
  }
}
everyScreenFits.limit = 200000;

/* Study Buddy itself: none of this is in it. */
export async function studyBuddyIsAsItWas(lab) {
  const fam = await lab.student({ students: KIDS }); await lab.worksheet(fam, { name: 'Division practice', pageCount: 1, extra: { child: ANN } }); const page = await lab.page({ user: fam, size: 'ipad', answer: false }); await lab.until(page, () => worksheetsLoaded && view === 'home'); await lab.wait(500);
  lab.ok('its own home: the shelf, Upload, Find exam paper, Mistakes, My students', await page.evaluate(() => ['wsList', 'uploadBtn', 'findPaperBtn', 'mistakesBtn', 'studentsBtn'].every(i => document.getElementById(i).checkVisibility()) && !document.querySelector('[id^="pa"].paBig, #paHome, #paWho') && !window.PapersHome && !document.querySelector('link[href*="papers-home"], script[src*="papers-home"]'))); await lab.shot(page, 'study-buddy');
  await page.click('#mistakesBtn'); await asked(lab, page); await answer(page, ANN); await lab.until(page, () => view === 'mistake'); await page.evaluate(() => goHome()); await lab.wait(300); await page.click('#mistakesBtn'); lab.ok('and it asks who it is for each time, as before', await asked(lab, page)); noErrors(lab, page);
}
