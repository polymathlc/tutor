/* What was found on the way through the week, each on its own. */
import * as K from '../teach-kit.mjs';
import { askHint, hintDone } from '../help-lab.mjs';
import { ask, join, linked } from '../class-help.mjs';
const { open, said, on, doc, sets, cards, show, inside, errs, reach, tap, pick, file, pdfOf } = K;
const settled = (lab, T) => lab.until(T, () => view === 'ws' && currentDocId && !wsKey.scanPending, null, 40000);

/* ⬆ He chooses P4 for one paper. An hour later he uploads a P6 one and leaves everything to Chung GPT, as the window says. */
export async function theLevelOfTheLastUpload(lab) {
  await lab.teacher(); K.ai(lab); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), F = await lab.student({ name: 'Farid', level: 'P6', subject: 'math' }), D = await lab.student({ name: 'Dina', level: 'P4', subject: 'math' });
  await K.shelf(T, 'Term one', 'P4', 'math'); await lab.wait(800); await pick(T, file('area.pdf', await pdfOf(lab, 'M4')), { level: 'P4', shelf: 'Term one' }); await on(lab, async () => (await sets(lab)).length === 1, 30000); await settled(lab, T); await T.click('#backBtn');
  await T.click('#uploadBtn'); await T.locator('#uploadModal.open').waitFor(); const now = await T.evaluate(() => ({ level: document.getElementById('upLevel').value, subject: document.getElementById('upSubject').value, shelf: document.getElementById('upShelf').selectedOptions[0].textContent })); lab.note('the window opens with', now);
  lab.ok('the level is left to Chung GPT again', now.level === '', now.level); lab.ok('and no shelf is chosen', /Not on a shelf/.test(now.shelf), now.shelf); await lab.shot(T, 'p1-window'); await T.evaluate(() => document.getElementById('upLevel').scrollIntoView({ block: 'center' })); await lab.shot(T, 'p1-window-level'); await T.click('#upCancel');
  await pick(T, file('ratio.pdf', await pdfOf(lab, 'M6'))); await on(lab, async () => (await sets(lab)).length === 2, 30000); await settled(lab, T); await lab.wait(1000); lab.note('said', (await said(T)).split(' | ').slice(-5)); const a = (await sets(lab)).find(x => /Ratio/.test(x.name)); lab.ok('the P6 paper is set for P6', a.level === 'P6', [a.name, a.level]); await T.click('#backBtn');
  const [P6, P4] = await Promise.all([open(lab, F, { size: 'ipad' }), open(lab, D, { size: 'ipad' })]); await lab.wait(1500); show(lab, 'Farid P6', await cards(P6)); show(lab, 'Dina P4', await cards(P4)); lab.ok('Farid has it', /Ratio/.test(Object.keys(await cards(P6)).join())); lab.ok('Dina has not', !/Ratio/.test(Object.keys(await cards(P4)).join())); await lab.shot(P4, 'p1-dina'); errs(lab, T, P6, P4);
}
theLevelOfTheLastUpload.limit = 150000;

/* 🔎 Two papers off the SG Exam list, one after the other: P6 and then P5. He never touches a level. */
export async function twoPapersOffTheList(lab) {
  await lab.teacher(); K.ai(lab); const pdf = await pdfOf(lab, 'M5B'); lab.paper = async url => url.includes('sgexam.com') ? new Response('<html><title>Paper</title><a href="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view">Download</a></html>', { headers: { 'Content-Type': 'text/html' } }) : new Response(pdf, { headers: { 'Content-Type': 'application/pdf' } });
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await lab.until(T, () => paperListReady(), null, 15000);
  for (const [i, l] of ['P6', 'P5'].entries()) { await T.click('#findPaperBtn'); await T.locator('#uploadModal.open').waitFor(); await T.selectOption('#upPickLevel', l); await T.selectOption('#upPickSubject', { label: 'Maths' }).catch(() => {}); await lab.wait(300); lab.note('row', await T.locator('.upPickRow').first().innerText()); await T.locator('.upPickRow').first().click(); await on(lab, async () => (await K.own(lab)).length === i + 1, 40000); await settled(lab, T); await lab.wait(2500); lab.note('said', (await said(T)).split(' | ').slice(-4)); await T.click('#backBtn'); await lab.wait(800); }
  const got = (await K.own(lab)).map(w => [w.name, w.level, w.subject]); lab.note('papers', got, 'set', (await sets(lab)).map(a => [a.name, a.level])); lab.ok('one is P6 and one is P5', got.map(x => x[1]).sort().join() === 'P5,P6', got); show(lab, 'laptop', await cards(T)); errs(lab, T);
}
twoPapersOffTheList.limit = 150000;

/* 💡 “Help level” on the card of a paper the class has. */
export async function whichHelpLevelTheCardSays(lab) {
  await lab.teacher(); K.ai(lab); await K.mine(lab, 'Beads paper'); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), kid = await lab.student({ name: 'Aisha', level: 'P5', subject: 'math' }); await reach(lab, T, 'Beads paper'); await K.level(T, 'Beads paper', 3); await on(lab, async () => (await sets(lab)).length === 1); await lab.wait(800); show(lab, 'set at Full answers', await cards(T));
  const P = await open(lab, kid, { size: 'ipad' }); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P); await K.card(T, 'Beads paper').locator('button', { hasText: /^.*Help level$/ }).first().click(); await T.locator('#gradeModal.open').waitFor(); lab.note('window', (await lab.text(T, '#gradeModal')).slice(0, 300)); await lab.shot(T, 'p3-window'); await T.locator('#gradeGrid button').first().click(); await T.click('#gradeSave'); await lab.wait(1200);
  lab.note('said', (await said(T)).split(' | ').slice(-2)); show(lab, 'after Help level → nudge', await cards(T)); await lab.shot(T, 'p3-card'); const c = Object.values(await cards(T))[0].chips.join(' '), x = await inside(P); lab.ok('what his card says of the help is what the class has', !/Nudges only/.test(c) || x.level === 'nudge', [c, x.level]); errs(lab, T, P);
}

/* 🎓 Moved to P6 while a P5 pupil’s shelf still shows it: he starts it, works, and comes back tomorrow. */
export async function startedAfterItWasMoved(lab) {
  await lab.teacher(); K.ai(lab); await K.mine(lab, 'Ratio paper'); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Ratio paper'); await K.set(lab, T, 'Ratio paper'); const kid = await lab.student({ name: 'Bryan', level: 'P5', subject: 'math' }), P = await open(lab, kid, { size: 'ipad' }); await reach(lab, P, 'Ratio paper'); await K.rename(T, 'Ratio paper', 'P6 Ratio', { level: 'P6' }); await on(lab, async () => (await sets(lab))[0].level === 'P6'); await lab.wait(600);
  await tap(P, 'Ratio paper', 'Start it'); await lab.wsReady(P).catch(() => {}); lab.note('view', await P.evaluate(() => view), await said(P)); if (await P.evaluate(() => view) === 'ws') { await lab.write(P, 1); await lab.until(P, () => !dirty && !savingNow); await P.click('#backBtn'); await lab.wait(2000); show(lab, 'Bryan', await cards(P)); await P.reload(); await lab.again(P, kid); await lab.wait(2500); show(lab, 'Bryan, next day', await cards(P)); lab.ok('what he wrote on is on his shelf', /Ratio/.test(Object.keys(await cards(P)).join())); } errs(lab, T, P);
}

/* 🔑 The key could not be read at upload (the AI was down for a moment). What he is told, and what the class has. */
export async function theKeyThatWasNotRead(lab) {
  await lab.teacher(); K.ai(lab, { ms: 300 }); const chat = lab.ai.chat, gem = lab.ai.gemini; let bad = true; const isKey = b => /ANSWER KEY/.test(JSON.stringify(b)) && /transcribing/i.test(JSON.stringify(b)); lab.ai.chat = async (b, e) => { if (bad && isKey(b)) throw lab.ai.fail(503, {}); return chat(b, e); }; lab.ai.gemini = async r => { if (bad && isKey(r)) throw lab.ai.fail(503, {}); return gem(r); };
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await pick(T, [file('wa1.pdf', await pdfOf(lab, 'M5A')), file('drill.pdf', await pdfOf(lab, 'M5B'))]); await on(lab, async () => (await sets(lab)).length === 2, 60000); await lab.until(T, () => view === 'home', null, 20000); await lab.wait(1500); lab.note('said', await said(T)); lab.note('sets', (await sets(lab)).map(a => [a.name, a.keyPages, a.keyRows.length])); lab.ok('the last word he reads says that a key was not read', /key/i.test(await T.evaluate(() => document.getElementById('toast').textContent)), await T.evaluate(() => document.getElementById('toast').textContent)); show(lab, 'laptop', await cards(T)); await lab.shot(T, 'p5-end');
  bad = false; const kid = await lab.student({ name: 'Aisha', level: 'P5', subject: 'math' }), P = await open(lab, kid, { size: 'ipad' }); await reach(lab, P, 'WA1'); await tap(P, 'WA1', 'Start it'); await lab.wsReady(P); await lab.wait(4000); lab.note('pupil at once', await inside(P)); await lab.write(P, 1); await P.evaluate(() => openBuddy('marking')); await P.locator('#buddyFoot .footRow .btnPrimary').click(); await lab.until(P, () => marking.items.length > 0 && !marking.running, null, 60000); lab.note('pupil after marking', await inside(P)); lab.ok('the marking has the key', (await inside(P)).rows === 12); await tap(T, 'WA1', 'Open'); await lab.wsReady(T); await lab.wait(3000); lab.note('teacher opens it', await inside(T), await lab.text(T, '#keyChip')); errs(lab, T, P);
}
theKeyThatWasNotRead.limit = 150000;

/* 💡 He lowers the level while a hint is on its way, and she climbs. */
export async function loweredWhileAHintIsComing(lab) {
  await lab.teacher(); K.ai(lab); await K.mine(lab, 'Beads paper'); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), kid = await lab.student({ name: 'Aisha', level: 'P5', subject: 'math' }); await reach(lab, T, 'Beads paper'); await K.level(T, 'Beads paper', 3); await on(lab, async () => (await sets(lab)).length === 1); const P = await open(lab, kid, { size: 'ipadWide' }); await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P);
  lab.ai.times.chatFirst = 4000; await askHint(lab, P, 1); await K.level(T, 'Beads paper', 0); await lab.until(P, () => wsMeta.guidance === 'nudge'); await hintDone(lab, P); await lab.wait(1000); await lab.shot(P, 'p6-hint'); lab.note('hint', (await lab.text(P, '#buddyBody')).slice(0, 700)); for (let i = 0; i < 4; i++) { const b = P.locator('#buddyBody button', { hasText: /more|next|Show|Tell/i }).first(); if (!await b.count() || !await b.isVisible()) break; lab.note('press', await b.innerText()); await b.click().catch(() => {}); await lab.wait(1200); } await lab.shot(P, 'p6-hint2'); const t = await lab.text(P, '#buddyBody'); lab.ok('she cannot climb past a nudge', !/The (method|answer) rung/.test(t), t.slice(0, 900)); errs(lab, T, P);
}
