import { errs, mistake, openBook, book, btn } from '../mist-help.mjs';
const Q = (n, t) => '<b>' + n + '.</b> ' + t;
const slowReads = (page, ms) => page.evaluate(ms => { const P = firebase.firestore.Query.prototype, g = P.get; P.get = function () { const a = arguments, t = this; return new Promise(r => setTimeout(r, ms)).then(() => g.apply(t, a)); }; }, ms);
const mixed = async (lab, uid) => {
  await mistake(lab, uid, { id: 'a1', number: '1', topic: 'Four Operations', lo: 'P5.FR.2.2', pic: Q(1, 'Find the value of 3/4 of 24.'), question: 'Find the value of 3/4 of 24.', answer: '18', ago: 1 });
  await mistake(lab, uid, { id: 'a2', number: '2', topic: 'Division', type: 'mcq', options: [{ label: '1', text: 'None: F; lower only: H; upper only: G; both: J' }, { label: '2', text: 'None: H; lower only: F; upper only: G; both: J' }, { label: '3', text: 'None: F; lower only: G; upper only: H; both: J' }, { label: '4', text: 'None: J; lower only: H; upper only: G; both: F' }], option: '2', answer: '(2)', question: 'Which row is right?', ago: 2 });
  await mistake(lab, uid, { id: 's1', number: '12', subject: 'science', topic: 'Heat', lo: 'heat-temp', question: 'Why does the metal spoon feel colder than the wooden spoon?', answer: 'Metal is a better conductor of heat, so it conducts heat away from the hand faster.', studentAnswer: 'Because it is cold', verdict: 'partial', docName: 'A very long worksheet name from Example Primary School Primary Five Science Semestral Assessment Two 2024 Booklet B', pic: Q(12, 'Why does the metal spoon feel colder?'), ago: 3 });
  await mistake(lab, uid, { id: 's2', number: '13', subject: 'science', topic: 'Heat', question: '为什么冰块会融化? Why does ice melt? '.repeat(6), skipped: true, studentAnswer: '', feedback: '', verdict: '', answer: '', explanation: 'Start with where the heat comes from.', ago: 4 });
  await mistake(lab, uid, { id: 'e1', number: '5', subject: '', topic: '', level: '', question: '<img src=x onerror="window.__hit=1"><b>bold?</b> & "quotes"', docName: '', ago: 5 });
};
export async function bookLooks(lab) {
  const kid = await lab.student(); await mixed(lab, kid.uid);
  const page = await lab.page({ user: kid, size: 'laptop' }); await openBook(lab, page, 5); await lab.wait(800); await lab.shot(page, 'book-laptop');
  await page.evaluate(() => document.getElementById('mistFilters').scrollIntoView()); await lab.wait(200); await lab.shot(page, 'book-laptop-filters');
  const list = () => page.evaluate(() => [...document.querySelectorAll('#mistList .mistCard')].map(c => c.dataset.mid)); lab.note('order by topic', await list());
  await btn(page, 'Newest first', '#mistFilters').click(); lab.ok('newest first', (await list()).join() === 'a1,a2,s1,s2,e1', await list());
  const search = page.locator('#mistFilters input[type=search]'); await search.pressSequentially('metal spoon', { delay: 20 }); lab.ok('search finds one', (await list()).join() === 's1', await list()); lab.ok('the box keeps the typing', await search.inputValue() === 'metal spoon');
  await search.fill('zzz'); await lab.wait(100); lab.note('nothing', await lab.text(page, '#mistList')); await page.click('#mistClearBtn'); lab.ok('clear shows all', (await list()).length === 5);
  await search.fill('冰块'); lab.ok('Chinese search', (await list()).join() === 's2', await list()); await page.click('#mistClearBtn');
  await btn(page, 'Science (2)', '#mistFilters').click(); lab.ok('science only', (await list()).sort().join() === 's1,s2', await list());
  const card = id => page.locator('#mistList .mistCard[data-mid=' + id + ']');
  await card('s1').locator('button', { hasText: 'I can do this now' }).click(); await lab.wait(700); lab.ok('a ticked-off card leaves', !(await list()).includes('s1')); lab.ok('and is saved', (await book(lab, kid.uid)).find(m => m.id === 's1').cleared === true);
  await btn(page, 'Sorted', '#mistFilters').click(); lab.ok('it is under Sorted', (await list()).includes('s1'), await list()); await card('s1').locator('button', { hasText: 'Still to redo' }).click(); await lab.wait(500); lab.ok('put back', (await book(lab, kid.uid)).find(m => m.id === 's1').cleared === false);
  lab.note('after the last Sorted card goes', await page.evaluate(() => [mistFilter, mistSubject]), await lab.text(page, '#mistList'));
  lab.ok('no markup ran', !(await page.evaluate(() => window.__hit)));
  await btn(page, 'Everything', '#mistFilters').click(); let asked = ''; page.once('dialog', d => { asked = d.message(); d.dismiss(); }); await card('a1').locator('button', { hasText: 'Remove' }).click(); await lab.wait(300); lab.ok('remove asks', !!asked, asked); lab.ok('no keeps it', (await book(lab, kid.uid)).length === 5);
  page.once('dialog', d => d.accept()); await card('s1').locator('button', { hasText: 'Remove' }).click(); await lab.wait(1200); lab.ok('yes removes it', (await book(lab, kid.uid)).length === 4); lab.ok('and its picture', !(await lab.bucket.file('tutor-mistakes/' + kid.uid + '/s1.jpg').exists())[0]);
  lab.note('teacher copy count', (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data().tutorMistakeCount);
  errs(lab, page);
}
export async function emptyBook(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'phone' }); await page.click('#mistakesBtn'); await lab.wait(1200); await lab.shot(page, 'empty-phone'); lab.note(await lab.text(page, '#mistList'), await lab.text(page, '#lotHost'));
  await page.evaluate(() => showView('home')); await page.click('#quickPracBtn'); await lab.wait(1200); await lab.shot(page, 'quick-empty'); errs(lab, page);
}
// Ticking a card far down the page, with pictures: the page must stay where it is.
export async function tickKeepsPlace(lab) {
  for (const engine of ['chromium', 'webkit']) {
    const kid = await lab.student({ email: engine + '@example.com' });
    for (let i = 0; i < 16; i++) await mistake(lab, kid.uid, { id: 'p' + i, number: String(i + 1), topic: 'Division', question: 'Question ' + i, pic: Q(i + 1, 'Share ' + (i + 3) * 24 + ' beads among ' + (i + 3) + ' children.'), picH: 420, ago: i });
    const page = await lab.page({ user: kid, size: 'ipad', engine }); await openBook(lab, page, 16); await lab.wait(1500); lab.note(engine + ' first questions asked again', await page.evaluate(() => document.getElementById('onboardModal').classList.contains('open')), page.logs.slice(0, 5)); await page.evaluate(() => document.getElementById('onboardModal').classList.remove('open'));
    const at = async () => page.evaluate(() => Math.round(document.querySelector('#mistList .mistCard[data-mid=p11]').getBoundingClientRect().top));
    await page.evaluate(() => document.querySelector('#mistList .mistCard[data-mid=p11]').scrollIntoView({ block: 'start' })); await lab.wait(300); const before = await at(); await lab.shot(page, engine + '-before-tick');
    await page.locator('#mistList .mistCard[data-mid=p11] .mistPick').click(); await lab.wait(60); const mid = await at(); await lab.wait(1500); const after = await at(); await lab.shot(page, engine + '-after-tick');
    lab.ok(engine + ': the ticked card stays where it was', Math.abs(after - before) < 80, { before, mid, after }); errs(lab, page);
  }
}
// "with the answers" is ticked, then a question is picked, then printed.
export async function answersTickSurvives(lab) {
  const kid = await lab.student(); await mixed(lab, kid.uid); const page = await lab.page({ user: kid, size: 'laptop' }); await openBook(lab, page, 5);
  await page.evaluate(() => { window.print = () => { const s = document.getElementById('mistSheet'); window.__printed = { html: s.innerText || s.textContent, imgs: [...s.querySelectorAll('img')].map(i => [i.complete, i.naturalWidth, !!i.src]), me: s.classList.contains('printMe') }; }; });
  await page.check('#mwsKey'); await page.locator('#mistList .mistCard[data-mid=a1] .mistPick').click(); await lab.wait(300);
  lab.ok('the tick is still there after picking a question', await page.isChecked('#mwsKey')); await btn(page, 'Worksheet from the 1 picked', '#mistTools').click(); await lab.wait(1500);
  const p = await page.evaluate(() => window.__printed); lab.note('printed', p); lab.ok('the sheet has the answers', /Answers/.test(p.html)); lab.ok('every picture was ready when print opened', p.imgs.length && p.imgs.every(i => i[0] && i[1] > 0), p.imgs);
  await page.evaluate(() => pracSelectAll(false)); await page.check('#mwsKey'); await btn(page, 'Worksheet from all', '#mistTools').click(); await lab.wait(1500); await page.emulateMedia({ media: 'print' }); await page.evaluate(() => document.getElementById('mistSheet').classList.add('printMe')); await lab.wait(200); await lab.shot(page, 'printed-sheet', { full: true }); errs(lab, page);
}
// Typing in the search box while the book's own read is still on its way.
export async function searchWhileLoading(lab) {
  const kid = await lab.student(); await mixed(lab, kid.uid); const page = await lab.page({ user: kid, size: 'laptop' }); await lab.until(page, () => mistakes.length === 5);
  await slowReads(page, 1200); await page.click('#mistakesBtn'); await page.locator('#mistFilters input[type=search]').click(); await page.keyboard.type('why does the metal spoon', { delay: 90 });
  const got = await page.locator('#mistFilters input[type=search]').inputValue(); lab.ok('every letter typed is in the box', got === 'why does the metal spoon', got); await lab.shot(page, 'search-cut'); errs(lab, page);
}
// The connection drops while the book is being read.
export async function bookReadFails(lab) {
  const kid = await lab.student(); await mixed(lab, kid.uid); const page = await lab.page({ user: kid, size: 'ipadWide' }); await openBook(lab, page, 5);
  await page.evaluate(() => { showView('home'); const P = firebase.firestore.Query.prototype; window.__g = P.get; P.get = () => Promise.reject(Object.assign(new Error('Failed to get documents from server.'), { code: 'unavailable' })); });
  await page.click('#mistakesBtn'); await lab.wait(1000); await lab.shot(page, 'book-read-failed'); const t = await lab.text(page, '#mistList');
  lab.ok('a book that could not be read does not say "No mistakes yet"', !/No mistakes yet/.test(t), t); errs(lab, page);
}
