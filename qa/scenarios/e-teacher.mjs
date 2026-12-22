import { looker, livedIn, SCREENS, LONG } from '../look.mjs';
import { tap } from '../tour.mjs';
async function teacherTour(lab, L, size, id) {
  const page = await lab.page({ user: lab.TEACHER, size: SCREENS[size], touch: size !== 'laptop' }), w = lab.wait;
  const at = (n, o) => L.at(page, n, size, o), step = (n, f) => L.step(page, size + '/' + n, f), shut = () => page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')));
  await w(1200); await at('teacher home'); await page.evaluate(() => { document.querySelector('#homeView').scrollTop = document.querySelector('#wsList').offsetTop - 160; }); await w(200); await at('teacher shelf');
  await step('people', async () => { await tap(page, '#peopleBtn'); await w(1500); await at('people', { scope: '#peopleModal' }); await page.evaluate(() => { const b = [...document.querySelectorAll('#peopleBody button')].find(x => /usage|open|details|see/i.test(x.textContent)) || document.querySelector('#peopleBody button'); b.click(); }); await w(900); await at('person'); await shut(); await page.evaluate(() => { openPeople(); }); await w(700); await tap(page, '#peopleAddStudent'); await w(400); await at('add centre student'); await page.keyboard.press('Escape'); await w(200); await page.evaluate(() => { document.querySelectorAll('button').forEach(b => { if (b.checkVisibility() && b.textContent === 'Cancel') b.click(); }); }); await shut(); await page.evaluate(() => openClassMistakes()); await w(700); await at('class mistakes', { scope: '#personModal' }); await shut(); });
  await step('notes', async () => { await tap(page, '#notesBtn'); await w(900); await at('notes', { scope: '#notesModal' }); await page.evaluate(() => openQuickNoteModal()); await w(200); await at('quick note', { scope: '#quickNoteModal' }); await shut(); });
  await step('engine', async () => { await tap(page, '#engineBtn'); await w(400); await at('engine', { scope: '#engineModal' }); await shut(); });
  await step('push', async () => { await page.evaluate(i => openPushModal(i), id); await w(300); await at('set for students', { scope: '#pushModal' }); await shut(); await page.evaluate(() => openShelfNameModal()); await w(300); await at('new shelf', { scope: '#shelfNameModal' }); await shut(); await page.evaluate(i => openShelfPick(i), id); await w(300); await at('pick shelf', { scope: '#shelfPickModal' }); await shut(); await page.evaluate(i => openRenameModal(i), id); await w(200); await at('rename', { scope: '#wsNameModal' }); await shut(); });
  await step('consults', async () => { await tap(page, '#consultLogBtn'); await w(900); await at('consults log'); await page.keyboard.press('Escape'); await w(300); });
  await step('paper', async () => { await lab.openWs(page, id); await w(3200); await at('teacher paper'); await tap(page, '#lessonRecordBtn'); await w(900); await at('record video', { scope: '#lessonModal' }); await page.evaluate(() => { document.querySelector('#lessonModal .modalBody').scrollTop = 1e6; }); await at('record video end', { scope: '#lessonModal' }); await page.evaluate(() => lessonCloseModal()); await shut(); });
  lab.ok(size + ': no script errors', !page.errors.length, page.errors); await page.context().close();
}
export async function teacherScreens(lab) {
  await lab.teacher(); const L = looker(lab, 'teacher');
  for (const n of ['Caius Tan', LONG, 'Ng Wei Ling', '陳小明 Chan Siu Ming']) await lab.student({ name: n });
  const id = await lab.worksheet(lab.TEACHER, { name: 'P5 Mathematics Continual Assessment 2 (Paper 1) Nan Hua Primary School 2024', pageCount: 2 }); await lab.worksheet(lab.TEACHER, { name: 'Heat', subject: 'science', pageCount: 1 });
  await Promise.all(['laptop', 'ipadWide'].map(s => teacherTour(lab, L, s, id))); await Promise.all(['ipad', 'phone'].map(s => teacherTour(lab, L, s, id)));
  await L.sheets(); L.report();
}
teacherScreens.limit = 260000;
