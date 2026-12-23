/* Two devices on one paper: the marks one of them made are never lost to the other, and the shelf knows them. */
import { sheet, table, marks, Q, R, ended, press, until, shown, mistake } from '../mark2-help.mjs';
import { KEYED, box, open, home, isHome, away, back, later, marked, noErrors } from '../page5-help.mjs';
const ws = lab => lab.db.collection('tutorWorksheets');
const three = [Q('1', 'correct', '2/2'), Q('2', 'correct', '2/2', { y: 1 }), Q('3', 'wrong', '0/2', { y: 2 })];
/* The laptop was left awake on the paper; the phone marks it; then Mark is pressed on the laptop, and its run comes to nothing. */
export async function theMarksMadeOnThePhoneAreKept(lab) {
  const kid = await lab.student(); let mode = 'ok'; marks(lab, async () => { if (mode === 'fail') throw lab.ai.fail(500, {}); if (mode === 'hang') await lab.wait(12000); return R(three); });
  for (const way of ['fail', 'hang']) {
    mode = 'ok'; const { id, page: laptop } = await sheet(lab, kid, { page: { size: 'laptop' } }); await lab.wait(1500);
    const phone = await lab.page({ user: kid, size: 'phone' }); await lab.openWs(phone, id); await lab.write(phone, 1, [[60, 600], [200, 605], [300, 600]]); await phone.evaluate(() => openBuddy('marking')); await press(phone); await lab.until(phone, () => marking.running); await ended(lab, phone);
    const n = async () => (await lab.saved(id)).body.marking.items.length, score = async () => JSON.stringify((await lab.saved(id)).score);
    lab.ok(way + ': the phone has marked it', await until(async () => await n() === 3), await n()); const was = await score(); await phone.context().close();
    mode = way; await press(laptop); await lab.until(laptop, () => marking.running && annotations.length === 2, null, 8000);
    if (way === 'hang') { await lab.wait(3500); lab.ok('while it is read, what is saved is the phone’s marks', await n() === 3, await n()); await laptop.click('#backBtn'); await lab.until(laptop, () => view === 'home' && !savingNow && !dirty, null, 15000); await lab.wait(800); }
    else { await ended(lab, laptop, 90000); lab.ok('a run that failed gives the phone’s marks back', (await shown(laptop)).split('|').length === 3, await shown(laptop)); await lab.until(laptop, () => !dirty && !savingNow, null, 15000); }
    lab.ok(way + ': the marks and the score are still there', await n() === 3 && await score() === was, [await n(), was, await score()]); noErrors(lab, laptop); await laptop.context().close();
  }
}
theMarksMadeOnThePhoneAreKept.limit = 240000;
/* ← does not read the shelf again, so what was seen on the paper goes on its card. */
export async function theCardSaysWhatThePaperSaid(lab) {
  const kid = await lab.student(), a = await lab.worksheet(kid, { name: 'First', pageCount: 1, body: KEYED }), b = await lab.worksheet(kid, { name: 'Second', pageCount: 1, body: KEYED }), page = await lab.page({ user: kid, size: 'laptop' }); await isHome(lab, page);
  // (Each card stands twice: under Recently opened, and on its own shelf.)
  const card = i => page.evaluate(k => { const w = worksheets.find(x => x.id === k); return JSON.stringify(w.score) + ' ' + (document.getElementById('wsList').innerText.match(/9\/12/g) || []).length; }, i);
  const phone = id => ws(lab).doc(id).update({ ...marked, body: JSON.stringify({ ...KEYED, annotations: [box('a', 1, '24 beads')] }), updatedAt: lab.Timestamp.now() });
  await open(lab, page, a); await phone(a); await later(page, 6000); await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await lab.until(page, () => annotations.length === 1, null, 8000); await home(lab, page); await lab.wait(600);
  lab.ok('marked on the phone while it was open here', /9.* 2$/.test(await card(a)), await card(a));
  await phone(b); await open(lab, page, b); await home(lab, page); await lab.wait(600); lab.ok('marked on the phone before it was opened here', /9.* 4$/.test(await card(b)), await card(b)); noErrors(lab, page);
}
/* All of it was written and marked on the phone. */
export async function aBlankLaptopShowsTheMarks(lab) {
  const kid = await lab.student(); table(lab, { 1: three }); const id = await lab.worksheet(kid, { name: 'Beads', pageCount: 1, body: KEYED }), page = await lab.page({ user: kid, size: 'laptop' }); await isHome(lab, page); await open(lab, page, id);
  const phone = await lab.page({ user: kid, size: 'phone' }); await lab.openWs(phone, id); await lab.write(phone, 1, [[60, 600], [200, 605], [300, 600]]); await phone.evaluate(() => { openBuddy('marking'); runMarking(); }); await lab.until(phone, () => marking.running); await ended(lab, phone); await until(async () => (await lab.saved(id)).body.marking.items.length === 3); const asked = lab.asked.length;
  await page.evaluate(() => { runMarking(); }); lab.ok('the marks are there', await lab.until(page, () => marking.items.length === 3 && marking.runAt, null, 8000)); await lab.wait(2500); lab.ok('and it is not marked all over again', lab.asked.length === asked && !await page.evaluate(() => marking.running), [asked, lab.asked.length]); noErrors(lab, page);
}
/* An iPad woken on the mistake book: its wifi is a second behind it. */
export async function theBookIsAskedTwiceBeforeItComplains(lab) {
  const kid = await lab.student(); for (let i = 0; i < 2; i++) await mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), question: 'Question ' + i + ' as printed?' });
  const page = await lab.page({ user: kid, size: 'ipad' }); await isHome(lab, page); await page.click('#mistakesBtn'); await lab.until(page, () => mistakesKnown() && document.querySelectorAll('.mistCard').length === 2); await lab.wait(1200);
  await away(page); await mistake(lab, kid.uid, { id: 'm9', number: '9', question: 'A new one from the laptop?' }); await later(page, 40000);
  await page.evaluate(() => { window.__sad = 0; new MutationObserver(() => { if (document.querySelector('.mistStale')) window.__sad++; }).observe(document.getElementById('mistakeView'), { childList: true, subtree: true });
    const real = mistakesCollRef; let bad = 1; mistakesCollRef = () => { if (bad-- > 0) return { orderBy: () => ({ limit: () => ({ get: () => Promise.reject(Object.assign(new Error('offline'), { code: 'unavailable' })) }) }) }; return real(); }; });
  await back(page); lab.ok('the new one is there a few seconds later', await lab.until(page, () => document.querySelectorAll('.mistCard').length === 3, null, 15000)); lab.ok('and nothing said that the book could not be read', !await page.evaluate(() => window.__sad)); noErrors(lab, page);
}
/* ↻ Practise again here, and at once Mark, while the phone has moved on: the marks of the go before are not new ones. */
export async function theOldMarksDoNotComeBack(lab) {
  const kid = await lab.student(); let hang = false; marks(lab, async () => { if (hang) await lab.wait(4000); return R(three); }); const { id, page } = await sheet(lab, kid, { page: { size: 'laptop' } }); await press(page); await lab.until(page, () => marking.running); await ended(lab, page); await until(async () => (await lab.saved(id)).body.marking.items.length === 3 && await page.evaluate(() => !dirty && !savingNow));
  const d = (await ws(lab).doc(id).get()).data(), b = JSON.parse(d.body); b.annotations.push(box('p', 1, 'from the phone')); await ws(lab).doc(id).update({ body: JSON.stringify(b), updatedAt: lab.Timestamp.now() }); hang = true;
  page.on('dialog', x => x.accept().catch(() => {})); await page.evaluate(async () => { window.confirm = () => true; await practiseAgain(); }); await lab.write(page, 1, [[60, 500], [200, 505], [300, 500]]); await page.evaluate(() => { runMarking(); }); await lab.until(page, () => marking.running && annotations.length === 2, null, 6000); await lab.wait(1500);
  const now = await lab.saved(id); lab.ok('nothing of the go before is on the paper', now.body.marking.items.length === 0 && await page.evaluate(() => marking.items.length === 0 && !marking.safe.runAt), [now.body.marking.items.length, now.attempts]); await ended(lab, page); lab.ok('and it is marked', await page.evaluate(() => marking.items.length === 3 && attempts === 2), await shown(page)); noErrors(lab, page);
}
