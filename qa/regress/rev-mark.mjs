/* What joining the second round's fixes broke, or left between them: Back and the windows that are no `.modalBack`, a page
   read only in part, and a question that runs over the page under a number of its own. */
import { start, press, choose, ended, table, Q, R, shown, filed, until, quiet, openBook } from '../mark2-help.mjs';
import { mistake } from '../practice-help.mjs';
const back = async (lab, page) => { await page.evaluate(() => { history.back(); }); await lab.wait(350); };

/* The browser's Back closes the window on top, whichever kind it is; the next one goes home. */
export async function backClosesEveryKindOfWindow(lab) {
  const kid = await lab.student(); for (let i = 0; i < 3; i++) await mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i });
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await openBook(lab, page, 3);
  await page.locator('#lotHost button', { hasText: 'New questions' }).first().click(); await lab.until(page, () => document.querySelector('.lpBack.open .lpPrac'));
  await back(lab, page); lab.ok('Back closes the practice window', await page.evaluate(() => !document.querySelector('.lpBack.open') && view === 'mistake'));
  for (const [name, sel, win] of [['My answers', '#consultLogBtn', '.caLogBack'], ['Install', '#installAppBtn', '.pwa-sheet-backdrop']]) {
    await page.evaluate(s => document.querySelector(s).click(), sel); if (!await lab.until(page, w => !!document.querySelector(w), win, 6000)) { lab.note(name + ' does not open here'); continue; }
    await back(lab, page); lab.ok('Back closes ' + name, await page.evaluate(w => !document.querySelector(w) && view === 'mistake' && !document.getElementById('app').inert, win));
  }
  await back(lab, page); lab.ok('…and the next Back goes home', await lab.until(page, () => view === 'home', null, 4000), await page.evaluate(() => view)); quiet(lab, page);
}
/* Page 1's reply stops half-way every time. Marking what is left reads it with page 2, and it is still not whole. */
export async function aPageReadInPartIsNotForgotten(lab) {
  const full = R([Q('1', 'correct', '1/1'), Q('2', 'correct', '1/1', { y: 1 }), Q('3', 'correct', '2/2', { y: 2 })]), cut = () => full.slice(0, full.indexOf('"studentAnswer":"my answer to 3"'));
  const t = { 1: cut, 2: [Q('4', '', '0/1'), Q('5', 'correct', '1/1', { y: 1 })] }; table(lab, t);
  const { page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page, 90000); const unread = () => page.evaluate(() => marking.unread.join());
  lab.ok('page 1 is named as only partly read', await unread() === '1', await unread());
  t[2] = [Q('4', 'correct', '1/1'), Q('5', 'correct', '1/1', { y: 1 })]; await lab.write(page, 2, [[60, 300], [200, 305], [300, 300]]); await choose(page, 'Mark remaining'); await lab.until(page, () => marking.running); await ended(lab, page, 90000);
  lab.ok('question 4 is marked now', /4:correct/.test(await shown(page)), await shown(page)); lab.ok('…and page 1 is still named: question 3 is not in the score', await unread() === '1' && /partly read/.test(await lab.text(page, '#pane-marking')), await unread());
  t[1] = [Q('1', 'correct', '1/1'), Q('2', 'correct', '1/1', { y: 1 }), Q('3', 'correct', '2/2', { y: 2 })]; await choose(page, 'Mark remaining'); await lab.until(page, () => marking.running); await ended(lab, page, 90000);
  lab.ok('read whole at last, it is named no more', await unread() === '' && /3:correct/.test(await shown(page)), [await unread(), await shown(page)]); quiet(lab, page);
}
aPageReadInPartIsNotForgotten.limit = 240000;
/* The rest of a question, under "3 (cont'd)" or its whole number: joined, not a second question with a blank beside it. */
export async function theRestOfAQuestionUnderItsNumber(lab) {
  table(lab, { 1: [Q('1', 'correct', '1/1'), Q('2(a)', '', '0/2', { y: 5 })], 2: [Q('2', 'correct', '2/2', { continuation: true, question: 'Show your working here.' }), Q('3', '', '0/3', { y: 5 })],
    3: [Q('3 (cont’d)', 'correct', '3/3', { continuation: true, question: 'Write your answer below.' }), Q('4', 'correct', '1/1', { y: 3 })] });
  const { kid, page } = await start(lab, { pages: 3 }); await press(page); await ended(lab, page);
  lab.ok('four questions, all right', await shown(page) === '1:correct 1/1 | 2(a):correct 2/2 | 3:correct 3/3 | 4:correct 1/1', await shown(page));
  await lab.wait(1500); lab.ok('…and none of them in the book as skipped', await filed(lab, kid.uid) === '', await filed(lab, kid.uid)); quiet(lab, page);
}
/* Signed out in another tab while the practice window is up: the next person does not find it standing there. */
export async function signedOutElsewhere(lab) {
  const kid = await lab.student(); for (let i = 0; i < 3; i++) await mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i });
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await openBook(lab, page, 3); await page.locator('#lotHost button', { hasText: 'New questions' }).first().click(); await lab.until(page, () => document.querySelector('.lpBack.open'));
  await page.evaluate(() => auth.signOut()); await lab.wait(1500); lab.ok('nothing of theirs is left up', await page.evaluate(() => !document.querySelector('.lpBack.open') && !document.getElementById('app').inert)); quiet(lab, page);
}
