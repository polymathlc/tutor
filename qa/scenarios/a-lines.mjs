import { KEYED, line, ids, until, words, said, label, saved, noErrors, draw, crash, set, busy, old, pen } from '../storm-help.mjs';
import * as P from '../practice-help.mjs';

/* The laptop has been on the shelf since before the iPad started the paper. */
export async function secondDeviceStartsTheSameSetPaper(lab) {
  await lab.teacher(); await set(lab); const kid = await lab.student({ level: 'P5' }), pad = await lab.page({ user: kid }), lap = await lab.page({ user: kid, size: 'laptop' });
  for (const p of [pad, lap]) { await words(p); await lab.until(p, () => assignments.length === 1 && worksheetsLoaded); }
  await pad.locator('.wsCard button', { hasText: 'Start it' }).first().click(); await lab.wsReady(pad); await draw(pad, 'ipad'); await saved(lab, pad);
  await lab.shot(lap, 'start-before');
  await lap.locator('.wsCard button', { hasText: 'Start it' }).first().click(); const opened = await lab.until(lap, () => view === 'ws' && pages.length === 1, null, 12000); await lab.wait(500);
  await lab.shot(lap, 'start-after');
  lab.ok('the laptop opens the paper the iPad started', opened && await lap.evaluate(() => annotations.map(a => a.id).join()) === 'ipad', { opened, said: await said(lap), ink: await lap.evaluate(() => annotations.map(a => a.id)) });
  const all = (await lab.db.collection('tutorWorksheets').get()).docs.map(d => d.id); lab.ok('there is one copy', all.length === 1, all.length); noErrors(lab, lap);
}
/* …and the iPad saves once more between the laptop's press and its list. */
export async function secondDeviceStartsWhileTheFirstIsWriting(lab) {
  await lab.teacher(); await set(lab); const kid = await lab.student({ level: 'P5' }), pad = await lab.page({ user: kid }), lap = await lab.page({ user: kid, size: 'laptop' });
  for (const p of [pad, lap]) { await words(p); await lab.until(p, () => assignments.length === 1 && worksheetsLoaded); }
  await pad.locator('.wsCard button', { hasText: 'Start it' }).first().click(); await lab.wsReady(pad); await draw(pad, 'ipad'); await saved(lab, pad);
  const n = await line(lap); n.set('slow', { slow: 900 }); let k = 0, on = true; const writing = (async () => { while (on) { await draw(pad, 'ipad' + (++k), 100 + k * 9); await pad.click('#saveBtn').catch(() => {}); await lab.wait(350); } })();
  await lap.locator('.wsCard button', { hasText: 'Start it' }).first().click(); const opened = await lab.until(lap, () => view === 'ws' && pages.length === 1 && !!currentDocId, null, 20000); on = false; await writing; await lab.wait(600);
  await lab.shot(lap, 'start-while-writing'); lab.note('laptop', opened, await said(lap), await lap.evaluate(() => [currentDocId, annotations.length]));
  const all = (await lab.db.collection('tutorWorksheets').get()).docs.map(d => d.id); lab.ok('there is one copy of the paper', all.length === 1, all.length); lab.ok('the laptop shows what was written on the iPad', !opened || await lap.evaluate(() => annotations.length) > 0);
  noErrors(lab, lap); noErrors(lab, pad);
}
/* The PDF is up; the line dies before the worksheet that points at it is written. */
export async function uploadWhoseLastStepNeverAnswers(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await words(page); const n = await line(page, /:8080\//); n.set('dead');
  await lab.upload(page, { pdf: await lab.pdf(1), name: 'New Paper' }); await lab.wait(25000); await lab.shot(page, 'upload-dead-25s');
  lab.note('at 25 s', await busy(page), await said(page), await page.evaluate(() => [view, document.getElementById('upState').hidden, document.getElementById('upState').textContent]));
  const shown = await page.evaluate(() => document.body.innerText); lab.ok('something still says the paper is not in yet', /New Paper/.test(shown), shown.slice(0, 500));
  n.set('ok'); lab.ok('it arrives when the line is back', await until(lab, async () => (await lab.db.collection('tutorWorksheets').get()).size === 1, 30000)); await lab.wait(1500); noErrors(lab, page);
}
export async function deletingOnADeadLine(lab) {
  const kid = await lab.student(), a = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await words(page); await lab.until(page, () => worksheets.length === 1);
  await page.evaluate(i => { deleteWorksheet(i); }, a); await lab.until(page, () => !document.getElementById('delYes').disabled); const n = await line(page); n.set('dead'); await page.click('#delYes'); await lab.wait(45000); await lab.shot(page, 'delete-dead-45s');
  lab.ok('the box does not hold the screen for ever', await page.evaluate(() => !document.getElementById('delModal').classList.contains('open') || !document.getElementById('delNo').disabled), await lab.text(page, '#delModal')); lab.note(await said(page));
  n.set('ok'); await lab.wait(3000); lab.note('afterwards', await page.evaluate(() => [document.getElementById('delModal').classList.contains('open'), worksheets.length])); noErrors(lab, page);
}
export async function theMistakeBookOffline(lab) {
  const kid = await lab.student(); for (let i = 0; i < 3; i++) await P.mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i }); const page = await lab.page({ user: kid }); await P.openBook(lab, page, 3); await page.click('#mistBackBtn');
  await page.context().setOffline(true); await page.click('#mistakesBtn'); await lab.wait(13000); await lab.shot(page, 'book-offline');
  lab.ok('the book still shows its three questions with no internet', await page.evaluate(() => mistakes.length) === 3, { n: await page.evaluate(() => mistakes.length), words: (await lab.text(page, '#mistList') || '').slice(0, 300) });
  await page.context().setOffline(false); await lab.wait(3000); lab.note('back online, by itself', await page.evaluate(() => mistakes.length)); noErrors(lab, page);
}
export async function theMistakeBookOnADeadLine(lab) {
  const kid = await lab.student(); for (let i = 0; i < 3; i++) await P.mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i }); const page = await lab.page({ user: kid }); await P.openBook(lab, page, 3); await page.click('#mistBackBtn'); const n = await line(page); n.set('dead');
  await page.click('#mistakesBtn'); for (const s of [5, 8, 15]) { await lab.wait(s * 1000); lab.note('n', await page.evaluate(() => mistakes.length)); }
  lab.ok('the book still shows its three questions', await page.evaluate(() => mistakes.length) === 3, (await lab.text(page, '#mistList') || '').slice(0, 300)); await lab.shot(page, 'book-dead'); n.set('ok'); noErrors(lab, page);
}
theMistakeBookOnADeadLine.limit = 120000;
