/* The seventh round read once more, joined: what happens half-way, on the other device, and while the hand is busy. Made-up people only. */
import { marks, row, ink, KEY, J1, press, ended, book, until, quiet, sheet, door } from '../pupil7-help.mjs';
import { mistake } from '../practice-help.mjs';
import { setup, toastText } from '../help-lab.mjs';
const N = 'Nadia Rahman', I = 'Irfan Rahman', TWO = [{ name: N, level: 'P6', subject: 'math' }, { name: I, level: 'P4', subject: 'math' }];
const one = async (lab, id) => (await lab.db.collection('tutorWorksheets').doc(id).get()).data();
const home = (lab, page) => lab.until(page, () => currentUser && worksheetsLoaded && assignmentsLoaded && myStudents.length && view === 'home', null, 25000);
const hers = (lab, kid, extra = {}) => lab.worksheet(kid, { name: 'Angles homework', level: 'P6', pageCount: 1, extra: { child: N }, body: { annotations: [ink(1)], hints: [], chat: [], marking: { items: [] }, key: KEY, ...extra } });
const card = (page, words) => page.locator('#wsList .wsCard', { hasText: 'Angles' }).first().locator('button', { hasText: words });

/* The line drops after the paper is given and before its mistakes are. She is told so, and it can be put right from his shelf. */
export async function givenOnceMore(lab) {
  const kid = await lab.student({ name: N, students: TWO }), id = await hers(lab, kid); await mistake(lab, kid.uid, { id: 'm1', docId: id, docName: 'Angles homework', level: 'P6', child: N });
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await home(lab, page); await lab.until(page, () => mistakes.length === 1);
  await page.evaluate(() => { const real = db.batch.bind(db); let n = 0; db.batch = () => { const b = real(); if (!n++) b.commit = () => Promise.reject(Object.assign(new Error('no line'), { code: 'unavailable' })); return b; }; });
  await card(page, 'Whose paper').click(); await page.locator('#whoseList button', { hasText: I }).click(); await until(async () => (await one(lab, id)).child === I); await lab.wait(1500); lab.ok('she is told that the questions did not move', /could not be moved/.test(await toastText(page)), await toastText(page));
  await page.click('#whoSwitch'); await lab.until(page, () => activeStudent().level === 'P4' && worksheets.length === 1); await card(page, 'Whose paper').click(); const his = page.locator('#whoseList button', { hasText: I }); lab.ok('he can be chosen once more', await his.isEnabled()); await his.click({ timeout: 2000 }).catch(() => {});
  const m = await until(async () => { const x = (await book(lab, kid.uid))[0]; return x.child === I && x; }, 5000); lab.ok('and the question is his', m && m.level === 'P4', (await book(lab, kid.uid)).map(x => [x.child, x.level])); quiet(lab, page);
}
/* Given while a save of the same page is being tried again: his level stands. */
export async function hisLevelStands(lab) {
  const kid = await lab.student({ name: N, students: TWO }), id = await hers(lab, kid), page = await lab.page({ user: kid, size: 'ipad' }); await home(lab, page); await lab.openWs(page, id); await lab.write(page, 1, [[60, 600], [200, 606]]);
  await page.evaluate(async ([i, who]) => { let go; const shut = new Promise(r => { go = r; }), real = db.runTransaction.bind(db); let n = 0; db.runTransaction = async f => { if (!n++) await shut; return real(f); }; const save = performSave(true); await paperGive(i, who); go(); await save; }, [id, I]);
  await lab.until(page, () => !savingNow && !dirty); const d = await one(lab, id); lab.ok('the paper is his, at his level', d.child === I && d.level === 'P4', [d.child, d.level]); quiet(lab, page);
}
/* Given on the iPad while the phone has it open. She writes a line on the phone and marks it there at once. */
export async function givenWhileThePhoneHasIt(lab) {
  marks(lab, p => J1([row(p, 1), row(p, 2, { verdict: 'wrong', marks: '0/2' })])); const kid = await lab.student({ name: N, students: TWO }), id = await hers(lab, kid), phone = await lab.page({ user: kid, size: 'phone' }), page = await lab.page({ user: kid, size: 'ipadWide' });
  await home(lab, phone); await lab.openWs(phone, id); await home(lab, page); await card(page, 'Whose paper').click(); await page.locator('#whoseList button', { hasText: I }).click(); await until(async () => (await one(lab, id)).child === I);
  await phone.evaluate(() => closeBuddy()); await lab.write(phone, 1, [[60, 600], [200, 606]]); await phone.evaluate(() => { runMarking(); }); await lab.until(phone, () => marking.running); await ended(lab, phone); await until(async () => (await book(lab, kid.uid)).length === 1);
  const m = (await book(lab, kid.uid))[0]; lab.ok('its mistake goes into his book', m && m.child === I, m && [m.child, m.level]); quiet(lab, page); quiet(lab, phone);
}
/* His mother marks it on her phone while he is still writing on the iPad, and what he writes is saved. Then he presses ✅. */
export async function writtenWhileThePhoneMarked(lab) {
  const d = door(); let hold = true; marks(lab, async p => { if (hold) await d; return J1([row(p, 1), row(p, 2)]); }); const kid = await lab.student(), { id, page } = await sheet(lab, kid, { pages: 1 }), phone = await lab.page({ user: kid, size: 'phone' });
  await lab.openWs(phone, id); await phone.evaluate(() => { runMarking(); }); await until(() => lab.asked.length > 0); await lab.write(page, 1, [[60, 600], [200, 606]]); await page.evaluate(() => performSave(true)); await lab.until(page, () => !dirty && !savingNow); await lab.wait(11500); hold = false; d.open(); await ended(lab, phone); await lab.until(phone, () => !dirty && !savingNow && marking.runAt);
  const n = lab.asked.length; await page.evaluate(() => openBuddy('marking')); lab.ok('(the iPad has not heard)', await page.evaluate(() => !marking.runAt)); await press(page); await lab.until(page, () => marking.runAt && !marking.running, null, 30000); lab.ok('what he wrote is marked', lab.asked.length > n, [n, lab.asked.length]); quiet(lab, page); quiet(lab, phone);
}
/* She writes on through two answers of the live tutor. The second puts a working on the page: the box of the first does not come up over it. */
export async function theBoxOfTheAnswerBefore(lab) {
  const { page } = await setup(lab); const r = await page.evaluate(async () => {
    liveCurrent = () => true; mthTellTutor = () => {}; mthPref.on = true; if (!mthAllowed()) return 'not a maths page'; handNote(1, 40); mthAfterLive(1, 'q', 'Find the total first.'); const waits = !!boxWaits;
    if (!tutorWorkShow(tutorWorkMake({ at: [200, 200], lines: ['72 beads', '3 groups', '72 ÷ 3 = ?'] }, 1, true))) return 'no note'; handNote(1, 40); mthAfterLive(1, 'q', 'Look at my note.'); return waits;
  }); lab.ok('(the first one waits for her hand)', r === true, r); await lab.wait(3200); lab.ok('no box over the working', await page.evaluate(() => !mthPad.open && !!mthPad.waiting)); quiet(lab, page);
}
