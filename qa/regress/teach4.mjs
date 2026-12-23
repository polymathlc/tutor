/* The teacher's week: the class a paper goes to, two devices of his at once, what a card says, and what a pile says when it is in. */
import * as K from '../teach-kit.mjs';
const { open, said, on, doc, sets, own, cards, errs, reach, tap, pick, file, pdfOf } = K;
const window1 = T => T.evaluate(() => ({ level: document.getElementById('upLevel').value, shelf: document.getElementById('upShelf').value }));
const a = (lab, id) => doc(lab, 'tutorAssignments', id);

export async function theLevelOfTheLastUpload(lab) {
  await lab.teacher(); K.ai(lab); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await K.shelf(T, 'Term one', 'P4', 'math'); await lab.wait(600);
  await pick(T, file('area.pdf', await pdfOf(lab, 'M4')), { level: 'P4', shelf: 'Term one' }); lab.ok('(the P4 paper is set)', await on(lab, async () => (await sets(lab)).length === 1, 30000)); await T.click('#backBtn');
  await T.click('#uploadBtn'); await T.locator('#uploadModal.open').waitFor(); const w = await window1(T); lab.ok('the window starts afresh: no level, no shelf', w.level === '' && w.shelf === '', w); await T.click('#upCancel');
  await pick(T, file('ratio.pdf', await pdfOf(lab, 'M6'))); await on(lab, async () => (await sets(lab)).length === 2, 30000); const x = (await sets(lab)).find(s => /Ratio/.test(s.name)); lab.ok('the P6 paper is set for P6', x && x.level === 'P6', x && [x.name, x.level]); errs(lab, T); await T.context().close();
  const kid = await lab.student({ name: 'Dina', level: 'P4', subject: 'math' }), P = await open(lab, kid, { size: 'ipad' }); await P.click('#uploadBtn'); await P.locator('#uploadModal.open').waitFor(); lab.ok('a pupil’s own window is still at her level', await P.evaluate(() => uploadSettings().level === 'P4' && paperPickDefaults().level === 'P4')); errs(lab, P);
} theLevelOfTheLastUpload.limit = 150000;
/* The row that is tapped says what the paper is. */
export async function twoPapersOffTheList(lab) {
  await lab.teacher(); K.ai(lab); const pdf = await pdfOf(lab, 'M5B'); lab.paper = async url => url.includes('sgexam.com') ? new Response('<html><title>Paper</title><a href="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view">Download</a></html>', { headers: { 'Content-Type': 'text/html' } }) : new Response(pdf, { headers: { 'Content-Type': 'application/pdf' } });
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await lab.until(T, () => paperListReady(), null, 15000); let i = 0;
  for (const l of ['P6', 'P5']) { await T.click('#findPaperBtn'); await T.locator('#uploadModal.open').waitFor(); await T.selectOption('#upPickLevel', l); await T.selectOption('#upPickSubject', 'Maths'); if (i) await T.evaluate(() => { document.getElementById('upLevel').value = 'P6'; }); await T.locator('#upPickList .upPickRow').first().click(); i++; lab.ok('(paper ' + i + ' is in)', await on(lab, async () => (await own(lab)).length === i, 30000)); await lab.until(T, () => view === 'ws' && !!currentDocId, null, 20000); await T.click('#backBtn'); await lab.until(T, () => view === 'home'); }
  lab.ok('one is P6 and one is P5', await on(lab, async () => (await own(lab)).map(w => w.level).sort().join() === 'P5,P6'), (await own(lab)).map(w => w.level)); errs(lab, T);
} twoPapersOffTheList.limit = 150000;

export async function theLaptopBesideThePhone(lab) {
  await lab.teacher(); K.ai(lab); const id = await K.mine(lab, 'Beads paper'), id2 = await K.mine(lab, 'Ribbons paper');
  const L = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, L, 'Beads paper'); await K.shelf(L, 'Term one', 'P5', 'math'); await lab.wait(600); const F = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, F, 'Beads paper');
  await K.set(lab, F, 'Beads paper'); await K.set(lab, F, 'Ribbons paper'); await on(lab, async () => (await sets(lab)).length === 2);
  await tap(L, 'Beads paper', 'Rename'); await L.locator('#wsNameModal.open').waitFor(); lab.ok('the laptop knows the class has it', /student|class/i.test(await lab.text(L, '#wsNameSub')) && !/not set for a class/.test(await lab.text(L, '#wsNameSub')), await lab.text(L, '#wsNameSub')); await L.fill('#wsNameInput', 'WA1 Division'); await L.click('#wsNameGo');
  lab.ok('the class reads the new name', await on(lab, async () => (await a(lab, id)).name === 'WA1 Division'), (await a(lab, id)).name);
  await K.toShelf(L, 'Ribbons paper', 'Term one'); lab.ok('the class finds it on the shelf he put it on', await on(lab, async () => !!(await a(lab, id2)).shelf), (await a(lab, id2)).shelf); await lab.wait(300);
  await K.rename(L, 'Ribbons paper', 'Ribbons paper', { level: 'P6' }); lab.ok('the class it is for follows', await on(lab, async () => (await a(lab, id2)).level === 'P6'), (await a(lab, id2)).level); lab.ok('and its card says the class has it', await lab.until(L, () => assignments.length === 2 && [...document.querySelectorAll('#wsList .chipSetOut')].length >= 2)); errs(lab, L, F);
} theLaptopBesideThePhone.limit = 120000;

export async function setAllOnTheOtherScreen(lab) {
  await lab.teacher(); K.ai(lab); const ids = []; for (const n of ['Beads paper', 'Ribbons paper', 'Marbles paper']) ids.push(await K.mine(lab, n));
  const L = await open(lab, lab.TEACHER, { size: 'laptop' }), F = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, L, 'Beads paper'); await reach(lab, F, 'Beads paper');
  await K.level(L, 'Beads paper', 0); await on(lab, async () => !!(await a(lab, ids[0]))); await K.level(L, 'Ribbons paper', 3, true); await on(lab, async () => !!(await a(lab, ids[1])));
  let q = ''; F.once('dialog', d => { q = d.message(); d.accept(); }); await F.locator('#setAllBtn').click(); lab.ok('the third one is set', await on(lab, async () => !!(await a(lab, ids[2])))); await lab.until(F, () => /now on your students/.test(window.__said.join())); lab.ok('he is asked about that one only', /Marbles/.test(q) && !/Beads|Ribbons/.test(q), q);
  const [x, y] = [await a(lab, ids[0]), await a(lab, ids[1])]; lab.ok('the others keep the level and the lock he chose', x.guidance === 'nudge' && x.guidanceLocked && y.guidance === 'answer' && !y.guidanceLocked, [x.guidance, x.guidanceLocked, y.guidance, y.guidanceLocked]);
  const r = await F.evaluate(id => pushWorksheet(id, 'method', true, { quiet: true, onlyNew: true }), ids[0]); lab.ok('nor does a late press write over one', r.ok && (await a(lab, ids[0])).guidance === 'nudge', r); errs(lab, L, F);
}
export async function whichHelpLevelTheCardSays(lab) {
  await lab.teacher(); K.ai(lab); await K.mine(lab, 'Beads paper', [4], { guidance: 'method' }); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Beads paper'); lab.ok('(not set: his own level is his to change)', (await cards(T))['Beads paper'].foot.some(b => /Help level/.test(b)));
  await K.level(T, 'Beads paper', 0); await on(lab, async () => (await sets(lab)).length === 1); await lab.until(T, () => assignments.length === 1); await lab.wait(300); const c = (await cards(T))['Beads paper']; lab.ok('set: the card says what the class has', c.chips.some(x => /🔒 .*[Nn]udge/.test(x) || /[Nn]udge/.test(x)), c.chips); lab.ok('and there is one button for it', c.foot.filter(b => /[Ll]evel/.test(b)).length === 1, c.foot); errs(lab, T);
}
