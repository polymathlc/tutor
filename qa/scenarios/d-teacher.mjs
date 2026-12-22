import { KEYED, line, until, words, said, noErrors } from '../storm-help.mjs';
/* The list of shelves could not be read once; the teacher makes a shelf. */
export async function aShelfMadeAfterTheShelvesCouldNotBeRead(lab) {
  const t = await lab.teacher(), names = ['WA1', 'WA2', 'Prelims'];
  const page = await lab.page({ user: t, size: 'laptop' }); await words(page); const doc = await page.evaluate(() => SHELF_DOC_ID), r2 = lab.db.collection('tutorAssignments').doc(doc);
  await r2.set({ kind: 'tutorShelves', active: false, shelves: names.map((name, i) => ({ id: 'sh' + i, name, level: '', subject: '', year: '', order: i, createdAt: 1 })) });
  await page.evaluate(d => { const p = Object.getPrototypeOf(db.collection('x').doc('y')), real = p.get; let k = 0; p.get = function (...a) { if (this.id === d && !k++) return Promise.reject(Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' })); return real.apply(this, a); }; }, doc);
  await page.evaluate(() => loadWorksheets()); await lab.wait(800); await lab.shot(page, 'shelves-unread'); lab.note('on screen', await page.evaluate(() => [shelves.length, shelvesLoaded]));
  await page.evaluate(() => shelfCreate('New shelf', '', '', '')); await lab.wait(1000); const now = (await r2.get()).data().shelves.map(s => s.name); lab.ok('the three shelves that were there are still there', names.every(n => now.includes(n)), now); lab.note(await said(page)); noErrors(lab, page);
}
