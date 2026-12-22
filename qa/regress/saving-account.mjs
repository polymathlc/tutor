/* What belongs to one pupil never lands on the next, and signing out loses nothing. */
import { KEYED, COMMIT, FILES, gate, line, ink, on, quiet, listed, tap, copy, out, into, noErrors } from '../saving-help.mjs';

export async function signingOutKeepsTheLastThingWritten(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await lab.openWs(page, id); await page.evaluate(() => usageNote('hint', 'Q1')); await line(lab, page, 300);
  await page.evaluate(() => { setTool('text'); document.getElementById('viewerArea').scrollTop = 0; }); const at = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + 100, r.top + 120]; }); await page.mouse.click(...at); await page.keyboard.type('24 beads'); lab.ok('signed out', await out(lab, page));
  const a = (await lab.saved(id)).body.annotations; lab.ok('the stroke and the words are on the server', a.length === 2 && a.some(x => x.text === '24 beads'), a.map(x => x.text || x.type)); const p = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data(); lab.ok('and what they did is counted', p.tutorUsage?.hints >= 1, p.tutorUsage); noErrors(lab, page);
}
export async function signedOutInAnotherTab(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), a = await lab.page({ user: kid }), b = await lab.page({ context: a.context(), signIn: false }); await listed(lab, b, id); await lab.openWs(b, id); const g = await gate(b, COMMIT); await line(lab, b, 140);
  await b.evaluate(() => { document.getElementById('progressModal').classList.add('open'); mistSubject = 'science'; mistQuery = 'heat'; }); await out(lab, a); lab.ok('the other tab follows', await lab.until(b, () => !currentUser, null, 15000)); g.open();
  lab.ok('its unsaved stroke is on the device', await copy(b, id) === 1 || await ink(lab, id) === 1); lab.ok('no window of theirs is left, and no filter', await b.evaluate(() => !document.querySelector('.modalBack.open') && mistSubject === 'all' && !mistQuery));
  const next = await lab.student({ name: 'Devi Raj' }), hers = await lab.worksheet(next, { name: 'Hers', body: KEYED, pageCount: 1 }); await into(lab, b, next); await lab.openWs(b, hers); lab.ok('it never shows up for the next pupil', await b.evaluate(() => annotations.length) === 0);
  await out(lab, b); await into(lab, b, kid); await b.evaluate(i => openWorksheet(i), id); lab.ok('and is there when they sign in again', await on(lab, async () => await ink(lab, id) === 1) && await b.evaluate(() => annotations.length) === 1); noErrors(lab, b);
}
export async function nothingInTheAirLandsOnTheNextPupil(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), next = await lab.student({ name: 'Devi Raj' }), id = await lab.worksheet(kid, { name: 'Caius paper', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await listed(lab, page, id);
  let g = await gate(page, FILES); await tap(page, id); await g.waiting(); await out(lab, page); await into(lab, page, next); g.open(); await lab.wait(1200); lab.ok('a paper that was opening does not open', await page.evaluate(() => view === 'home' && !currentDocId));
  await out(lab, page); await into(lab, page, kid); g = await gate(page, FILES, r => r.method() === 'POST'); await lab.upload(page, { pdf: await lab.pdf(1), name: 'Caius upload' }); await g.waiting(); await out(lab, page); await into(lab, page, next); g.open(); await lab.wait(1500);
  const r = (await lab.db.collection('tutorWorksheets').get()).docs.map(d => d.data()); lab.ok('an upload is not filed under them', !r.some(w => w.ownerUid === next.uid) && await page.evaluate(() => view) === 'home', r.map(w => w.name)); noErrors(lab, page);
}
export async function markingIsCountedForWhoWroteIt(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), next = await lab.student({ name: 'Devi Raj' }), id = await lab.worksheet(kid, { name: 'Caius paper', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await lab.openWs(page, id); await line(lab, page, 140); await quiet(lab, page);
  lab.ai.log.length = 0; lab.ai.times.chatFirst = 5000; await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await on(lab, async () => lab.ai.log.length > 0, 15000); await out(lab, page); await into(lab, page, next); await lab.wait(5500); await page.evaluate(() => usageFlush(true)); await lab.wait(300);
  const p = (await lab.db.collection('studentProfiles').doc(next.uid).get()).data(), books = await lab.db.collection('users').doc(next.uid).collection('mistakes').get(); lab.ok('the next pupil gets neither the marks nor the mistakes', !p.tutorUsage?.questions && !books.size && !await page.evaluate(() => marking.running), p.tutorUsage); noErrors(lab, page);
}
