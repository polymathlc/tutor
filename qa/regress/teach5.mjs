/* A pile of papers: what is said when it is in, a filter that hides one, and a change of mind while one is being checked. */
import * as K from '../teach-kit.mjs';
const { open, said, on, sets, own, cards, errs, reach, tap, pick, file, pdfOf } = K;

export async function theKeyThatWasNotRead(lab) {
  await lab.teacher(); K.ai(lab, { ms: 300 }); const chat = lab.ai.chat, gem = lab.ai.gemini, isKey = b => /transcribing the ANSWER KEY/.test(JSON.stringify(b)); lab.ai.chat = async (b, e) => { if (isKey(b)) throw lab.ai.fail(503, {}); return chat(b, e); }; lab.ai.gemini = async r => { if (isKey(r)) throw lab.ai.fail(503, {}); return gem(r); };
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await pick(T, [file('wa1.pdf', await pdfOf(lab, 'M5A')), file('drill.pdf', await pdfOf(lab, 'M5B'))]); await on(lab, async () => (await sets(lab)).length === 2, 60000);
  await lab.until(T, () => window.__said.some(m => /worksheets uploaded/.test(m)), null, 30000); const m = await T.evaluate(() => window.__said.find(m => /worksheets uploaded/.test(m)) || ''); lab.ok('the last word names the paper whose key was not read, and only that one', /answer key of “P5 Maths WA1[^”]*” could not be read/.test(m) && !/key of[^.]*Drill/.test(m), m); errs(lab, T);
} theKeyThatWasNotRead.limit = 120000;
/* The pile is over while one of them cannot be checked yet: it is set by itself, so it is not called “NOT set”. */
export async function whatIsSetByItselfIsNotCalledNotSet(lab) {
  await lab.teacher(); K.ai(lab); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await T.evaluate(() => { const push = pushWorksheet; let n = 0; pushWorksheet = (id, l, k, o) => o && o.owed && !n++ ? Promise.resolve({ ok: false, reason: 'it is being changed on another device' }) : push(id, l, k, o); });
  await pick(T, [file('a.pdf', await pdfOf(lab, 'M5B')), file('b.pdf', await pdfOf(lab, 'M6'))]); await lab.until(T, () => window.__said.some(m => /worksheets uploaded/.test(m)), null, 60000); const m = await T.evaluate(() => window.__said.find(m => /worksheets uploaded/.test(m)) || '');
  lab.ok('it is not said to need him', !/NOT set/.test(m) && /by itself/.test(m), m); lab.ok('and it goes out', await on(lab, async () => (await sets(lab)).length === 2, 40000)); errs(lab, T);
} whatIsSetByItselfIsNotCalledNotSet.limit = 120000;
export async function theFilterHidesTheUpload(lab) {
  await lab.teacher(); K.ai(lab); await K.mine(lab, 'Beads paper'); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Beads paper'); await T.locator('#shelfBar select').first().selectOption('P5'); lab.ok('(nothing to say yet)', !await T.locator('#shelfShowNew').count());
  await pick(T, [file('a.pdf', await pdfOf(lab, 'M6')), file('b.pdf', await pdfOf(lab, 'M5B'))]); await on(lab, async () => (await sets(lab)).length === 2, 60000); await lab.until(T, () => view === 'home'); lab.ok('it says where the P6 one is', await lab.until(T, () => !!document.getElementById('shelfShowNew')) && /Ratio.*P6/.test(await lab.text(T, '#wsList .listNote')), await lab.text(T, '#wsList .listNote'));
  await lab.shot(T, 'filter-note'); await T.click('#shelfShowNew'); lab.ok('one press shows it', !!(await cards(T))['P6 Maths Ratio Revision'], Object.keys(await cards(T))); await T.locator('#shelfBar select').first().selectOption('P5'); lab.ok('it is not said again of a filter he chose after that', !await T.locator('#shelfShowNew').count()); errs(lab, T);
} theFilterHidesTheUpload.limit = 120000;
export async function aChangeOfMindWhileItIsChecked(lab) {
  await lab.teacher(); K.ai(lab, { ms: 4000 }); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await pick(T, file('a.pdf', await pdfOf(lab, 'M5A'))); await on(lab, async () => (await own(lab)).length === 1); await T.click('#backBtn'); lab.ok('“Do not set it” is there while it is checked', await lab.until(T, () => [...document.querySelectorAll('#wsList .wsCardFoot button')].some(b => /Do not set it/.test(b.textContent)), null, 15000));
  await T.locator('#wsList .wsCardFoot button', { hasText: 'Do not set it' }).first().click(); lab.ok('the promise is gone', await on(lab, async () => (await own(lab))[0].setOwed === null)); lab.ok('the card says it is not set', await lab.until(T, () => !/checking its answer pages|Do not set it/.test(document.getElementById('wsList').innerText)), await lab.text(T, '#wsList'));
  lab.ai.times.chatFirst = 100; await lab.wait(9000); lab.ok('and it does not go out', !(await sets(lab)).length, await sets(lab)); lab.ok('nor does it say that he must do something', !(await said(T)).match(/not set for the class yet|has taken|another device/), await said(T)); errs(lab, T);
} aChangeOfMindWhileItIsChecked.limit = 120000;
