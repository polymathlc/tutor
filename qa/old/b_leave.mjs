import { open, press, finished, seen, book, saved, clean, marks, four, row, KEY, ink } from '../help.mjs';
const slowBuild = (lab, ms) => { const c = lab.ai.chat; lab.ai.chat = async (b, e) => { if (/reproducing ONE question/.test(String(b.messages[0].content))) await lab.wait(ms); return c(b, e); }; };

export async function anotherWorksheetDuringMarking(lab) {
  marks(lab, async p => { await lab.wait(p === 1 ? 0 : 9000); return four(p); });
  const { kid, id, page } = await open(lab, { pages: 3, name: 'First paper' });
  const id2 = await lab.worksheet(kid, { name: 'Second paper', pageCount: 2, body: { annotations: [ink(1)], hints: [], chat: [], marking: { items: [] }, key: KEY } });
  await press(page); await lab.until(page, () => marking.items.length >= 4, null, 15000); await lab.wait(1500);
  await page.click('#backBtn'); await lab.wait(900); await lab.openWs(page, id2); await page.evaluate(() => openBuddy('marking')); await lab.wait(800);
  const a = await seen(page); lab.note('second paper just opened', a); await lab.shot(page, 'second-paper-opened');
  lab.ok('the second paper has no marks', !a.items.length); lab.ok('the second paper has no marking bar', !a.bar, a.barText);
  await lab.wait(11000); const b = await seen(page); lab.note('after the first run’s pages came back', b);
  lab.ok('no marks landed on the second paper', !b.items.length); lab.ok('the bar is gone by now', !b.bar, b.barText);
  await press(page); lab.ok('the second paper can be marked', await finished(lab, page, 40000));
  lab.note('first paper as saved', await saved(lab, id)); lab.note('book', (await book(lab, kid)).map(x => x.docName + ' ' + x.number)); clean(lab, page);
}
export async function reloadDuringMarking(lab) {
  marks(lab, async p => { await lab.wait(p < 3 ? 0 : 60000); return four(p); });
  const { kid, id, page } = await open(lab, { pages: 5 });
  await press(page); await lab.until(page, () => marking.items.length >= 8, null, 15000);
  await lab.write(page, 1, [[60, 500], [200, 505], [300, 500]]); await lab.wait(4000);      // the pupil goes on writing: it saves itself
  lab.note('saved mid-run', await saved(lab, id));
  await page.reload({ waitUntil: 'load' }); await lab.until(page, () => currentUser && worksheets.length, null, 20000); await lab.openWs(page, id);
  await page.evaluate(() => openBuddy('marking')); await lab.wait(500); const s = await seen(page); lab.note(s); await lab.shot(page, 'after-reload-mid-run');
  lab.ok('pages 3 to 5, which nobody marked, are not called “read and marked”', !s.strip.some(t => /Page [345] .*read and marked/.test(t)), s.strip);
  lab.note('home card'); await page.click('#backBtn'); await lab.wait(1200); await lab.shot(page, 'home-after-half-run'); clean(lab, page);
}
export async function backAndReopenSame(lab) {
  marks(lab, async p => { await lab.wait(p === 1 ? 0 : 5000); return four(p); });
  const { id, page } = await open(lab, { pages: 3 }); await press(page); await lab.until(page, () => marking.items.length >= 4, null, 15000); await lab.wait(800);
  await page.click('#backBtn'); await lab.wait(1200); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await lab.wait(600);
  lab.note('came straight back', await seen(page)); await lab.shot(page, 'back-and-reopen'); await lab.wait(8000); const s = await seen(page); lab.note('8 s later', s);
  lab.ok('nothing is stuck', !(s.bar && !s.running), s.barText); lab.note('calls', lab.asked.length); clean(lab, page);
}
export async function practiseAgainWhileTheBookIsSaving(lab) {
  marks(lab, p => four(p)); slowBuild(lab, 2500);
  const { kid, page } = await open(lab, { pages: 5 }); page.on('dialog', d => d.accept()); await press(page);
  await lab.until(page, () => !marking.running && marking.runAt, null, 40000); await lab.wait(400); const s = await seen(page); lab.note('marks are up', s.tally, s.barText, 'in the book', (await book(lab, kid)).length); await lab.shot(page, 'marks-ready-filing');
  await page.click('#buddyFoot .btn:has-text("Practise again")'); await lab.wait(22000); lab.note(await seen(page));
  const b = await book(lab, kid); lab.ok('all 5 wrong answers are in the mistake book (the question box promises it)', b.length === 5, b.map(x => x.number)); clean(lab, page);
}
export async function leaveWhileTheBookIsSaving(lab) {
  marks(lab, p => four(p)); slowBuild(lab, 9000);
  const { kid, id, page } = await open(lab, { pages: 5, name: 'First paper' });
  const id2 = await lab.worksheet(kid, { name: 'Second paper', pageCount: 2, body: { annotations: [ink(1)], hints: [], chat: [], marking: { items: [] }, key: KEY } });
  await press(page); await lab.until(page, () => !marking.running && marking.runAt, null, 40000); await lab.wait(300); lab.note('marks are up', (await seen(page)).tally);
  await page.click('#backBtn'); await lab.wait(1000); await lab.openWs(page, id2); await page.evaluate(() => openBuddy('marking')); await lab.wait(300);
  await press(page); await lab.wait(500); const s = await seen(page); lab.note('pressed Mark on the second paper', s); await lab.shot(page, 'second-paper-refused');
  lab.ok('the second paper starts marking', s.running, s.toast); 
  lab.ok('…and is marked in the end', await finished(lab, page, 30000) , await seen(page));
  if (!(await seen(page)).runAt) { await press(page); await finished(lab, page, 40000); }
  await lab.openWs(page, id); await lab.wait(15000);
  const b = (await book(lab, kid)).filter(x => x.docName === 'First paper'); lab.ok('the first paper’s 5 wrong answers reach the book', b.length === 5, b.map(x => x.number + (x.blocks?.length ? ' set out' : ' bare') + (x.imagePath ? ' pic' : ' no pic'))); clean(lab, page);
}
export async function signOutDuringMarking(lab) {
  marks(lab, async p => { await lab.wait(p === 1 ? 0 : 5000); return four(p); });
  const { kid, id, page } = await open(lab, { pages: 3 }); const two = await lab.student({ name: 'Devi Raj' });
  await press(page); await lab.until(page, () => marking.items.length >= 4, null, 15000);
  await page.click('#signOutBtn'); await lab.until(page, () => !currentUser, null, 9000); await lab.wait(400); lab.note('signed out', await seen(page)); await lab.shot(page, 'signed-out');
  await page.evaluate(u => { window.__qaUser = u; }, { sub: two.sub, uid: two.uid, email: two.email, name: two.name }); await page.click('#signInBtn2'); await lab.until(page, () => currentUser, null, 15000);
  await lab.wait(12000); lab.note('second pupil signed in', await seen(page));
  await page.evaluate(() => usageFlush(true)); await lab.wait(1500);
  const u = (await lab.db.collection('studentProfiles').doc(two.uid).get()).data(); const use = JSON.stringify(Object.fromEntries(Object.entries(u).filter(([k]) => /usage|tutorUse|Gaps|Los/i.test(k)))); lab.note(Object.keys(u), use.slice(0, 1500));
  lab.ok('the second pupil is not credited with the first pupil’s marking', !/"mark"|"questions"/.test(use), use.slice(0, 900));
  lab.ok('nothing in the second pupil’s book', !(await book(lab, two)).length); lab.note('first pupil', (await book(lab, kid)).length, await saved(lab, id)); clean(lab, page);
}
