/* Sunday: ten papers, a laptop and a phone beside it. */
import * as K from '../teach-kit.mjs';
import { tool } from '../view2-kit.mjs';
const { open, said, on, pick, file, pdfOf, sets, own, cards, show, inside, errs, reach, tap } = K;

export async function tenPapersOnSunday(lab) {
  await lab.teacher(); K.ai(lab, { ms: 500 }); const pdf = {}; for (const c of Object.keys(K.PAPERS)) pdf[c] = await pdfOf(lab, c);
  const [L, F] = await Promise.all([open(lab, lab.TEACHER, { size: 'laptop' }), open(lab, lab.TEACHER, { size: 'phone' })]); await lab.shot(L, 'a0-empty');
  await K.shelf(L, 'WA1 papers', 'P5', 'math'); await L.locator('#wsList', { hasText: 'WA1 papers' }).waitFor({ timeout: 8000 }).catch(() => {}); lab.note('said', await said(L));
  /* The pile, while the AI is slow and now and then fails. */
  lab.aiBad = async (n, engine) => { if (n % 4 === 0) await lab.wait(2500); return n % 5 === 0 ? 503 : 0; };
  await pick(L, [file('p5_maths_wa1_FINAL (2).pdf', pdf.M5A), file('scan0012.pdf', pdf.M5B), file('ratio rev.pdf', pdf.M6), file('Area & Perimeter.pdf', pdf.M4)], { shelf: await L.evaluate(() => [...document.querySelectorAll('#upShelf option')].map(o => o.textContent).find(t => /WA1/.test(t)) || 'WA1 papers').catch(() => 'WA1 papers') });
  await lab.wait(3000); await lab.shot(L, 'a1-pile');
  /* Meanwhile, on the phone. */
  await pick(F, file('water cycle.pdf', pdf.S5)); await lab.wait(2500); await lab.shot(F, 'a2-phone');
  lab.ok('the pile and the phone’s paper are all set', await on(lab, async () => (await sets(lab)).length === 5, 90000), [(await sets(lab)).map(a => a.name), await said(L), await said(F)]);
  lab.aiBad = null; await lab.wait(1500); await lab.shot(L, 'a3-after-pile'); await lab.shot(F, 'a4-phone-after'); lab.note('laptop said', await said(L)); lab.note('phone said', await said(F)); show(lab, 'laptop', await cards(L)); lab.note('phone view', await F.evaluate(() => view));
  /* A key of its own; a paper with a name typed; Chinese; then two he does not set yet. */
  await pick(L, file('energy.pdf', pdf.S6), { key: file('energy ans.pdf', await lab.pdf(1)) }); await lab.until(L, () => view === 'ws' && currentDocId && !wsKey.scanPending, null, 40000); await L.click('#backBtn');
  await pick(L, file('cloze.pdf', pdf.E4), { name: 'Grammar cloze for Monday', level: 'P4', subject: 'english' }); await lab.wait(1200); await L.click('#backBtn');
  await pick(L, file('中文.pdf', pdf.C4)); await lab.wait(1500);
  lab.ok('eight are set', await on(lab, async () => (await sets(lab)).length === 8, 90000), [(await sets(lab)).map(a => a.name), await said(L)]);
  await lab.until(L, () => view === 'ws' && !wsKey.scanPending, null, 20000); await lab.wait(1500); await lab.shot(L, 'a5-chinese'); await L.click('#backBtn');
  await pick(L, [file('synthesis.pdf', pdf.E6), file('heat.pdf', pdf.S5B)], { push: false }); lab.ok('ten papers', await on(lab, async () => (await own(lab)).length === 10, 60000)); await lab.until(L, () => view === 'home', null, 60000); await lab.wait(1500); lab.note('laptop said', await said(L));
  lab.note('DB', (await sets(lab)).map(a => [a.name, a.level, a.subject, a.shelf, a.guidance, a.keyPages, (a.keyRows || []).length, a.keyPath ? 'keyfile' : '', a.topic]));
  show(lab, 'laptop, ten papers', await cards(L)); await lab.shot(L, 'a6-ten', { full: true });
  lab.ok('the two he kept back are not set', (await sets(lab)).length === 8); errs(lab, L, F);
  /* The phone, still open since the morning, beside it: it does not know of the last five. */
  await F.click('#backBtn').catch(() => {}); await lab.wait(2500); show(lab, 'phone', await cards(F)); await lab.shot(F, 'a7-phone-home');
  /* The pupils of three levels. */
  const kids = await Promise.all([['Dina P4', 'P4', 'math'], ['Chen P4', 'P4', 'chinese'], ['Eva P4', 'P4', 'english'], ['Aisha P5', 'P5', 'both'], ['Farid P6', 'P6', 'both']].map(([name, l, subject]) => lab.student({ name, level: l, subject })));
  const Ps = await Promise.all(kids.map((k, i) => open(lab, k, { size: ['ipad', 'phone', 'laptop', 'ipadWide', 'ipad'][i] }))); await lab.wait(1500);
  for (const [i, P] of Ps.entries()) show(lab, kids[i].name, await cards(P)); await lab.shot(Ps[3], 'a8-aisha');
  for (const [i, n] of [[0, 'Area'], [1, '四年级'], [2, 'cloze'], [3, 'WA1'], [4, 'Energy']]) { await tap(Ps[i], n, 'Start it'); await lab.wsReady(Ps[i]).catch(e => lab.ok('opens ' + n, false, e.message)); lab.note(n, await inside(Ps[i])); await lab.shot(Ps[i], 'a9-in-' + i); }
  errs(lab, ...Ps);
}
tenPapersOnSunday.limit = 420000;

/* The phone sets a paper; the laptop beside it, awake all along, renames, files and moves it. Which name does the class read? */
export async function theLaptopBesideThePhone(lab) {
  await lab.teacher(); K.ai(lab); const id = await K.mine(lab, 'Beads paper'), id2 = await K.mine(lab, 'Ribbons paper'), kid = await lab.student({ name: 'Aisha', level: 'P5', subject: 'math' });
  const L = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, L, 'Beads paper'); await K.shelf(L, 'Term one', 'P5', 'math'); await lab.wait(800); const F = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, F, 'Beads paper');
  await K.set(lab, F, 'Beads paper'); await K.set(lab, F, 'Ribbons paper'); await on(lab, async () => (await sets(lab)).length === 2); await lab.wait(1500);
  const P = await open(lab, kid, { size: 'ipad' }); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P);
  lab.note('laptop card before', (await cards(L))['Beads paper']); await tap(L, 'Beads paper', 'Rename'); lab.note('window', await lab.text(L, '#wsNameSub')); await lab.shot(L, 'b1-rename'); await L.fill('#wsNameInput', 'WA1 Division'); await L.click('#wsNameGo'); await lab.wait(1200);
  lab.note('laptop said', await said(L)); lab.ok('the class reads the new name', (await K.doc(lab, 'tutorAssignments', id)).name === 'WA1 Division', (await K.doc(lab, 'tutorAssignments', id)).name);
  await K.toShelf(L, 'Ribbons paper', 'Term one'); await lab.wait(1000); lab.ok('the class finds it on the shelf he put it on', !!(await K.doc(lab, 'tutorAssignments', id2)).shelf, (await K.doc(lab, 'tutorAssignments', id2)).shelf);
  await K.rename(L, 'Ribbons paper', 'Ribbons paper', { level: 'P6' }); await lab.wait(1000); lab.ok('the class it is for follows', (await K.doc(lab, 'tutorAssignments', id2)).level === 'P6', (await K.doc(lab, 'tutorAssignments', id2)).level);
  await P.reload(); await lab.again(P, kid); await lab.wait(1500); show(lab, 'laptop', await cards(L)); show(lab, 'pupil', await cards(P)); await lab.shot(L, 'b2-laptop'); await lab.shot(P, 'b3-pupil');
  /* …and after he presses something that reads the list again. */
  await L.click('#mistakesBtn'); await lab.wait(400); await L.click('#brandHome'); await lab.wait(2500); show(lab, 'laptop, after leaving and coming back', await cards(L)); errs(lab, L, F, P);
}
theLaptopBesideThePhone.limit = 120000;
