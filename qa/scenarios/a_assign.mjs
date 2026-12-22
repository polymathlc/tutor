import { teacherPage, pupilPage, paper, doc, copies, cardBtn, cardText, card, toastText, toasts, setPaper, reload, clean, keyBody } from '../teach.mjs';

export async function setStartLockAndTakeOff(lab) {
  const T = await teacherPage(lab), kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), other = await lab.student({ name: 'Mei Lin', level: 'P6' });
  const id = await paper(lab, 'Beads paper');
  await reload(lab, T);
  lab.note('card before', await cardText(T, 'Beads paper'));
  await cardBtn(T, 'Beads paper', 'Set for my students'); await lab.wait(300); await lab.shot(T, 'push-modal');
  await T.click('#pushGo');
  lab.ok('teacher is told it is set', await lab.until(T, () => window.__toasts.some(t => /Set at/.test(t))), await toastText(T));
  const a = await doc(lab, 'tutorAssignments', id);
  lab.ok('key pages travel', JSON.stringify(a?.keyPages) === '[4]', a);
  await lab.wait(500); lab.note('card after', await cardText(T, 'Beads paper')); await lab.shot(T, 'teacher-set');
  const P = await pupilPage(lab, kid), O = await pupilPage(lab, other);
  lab.ok('the P5 pupil has it', await cardText(P, 'Beads paper') !== null); lab.note('pupil card', await cardText(P, 'Beads paper'));
  lab.ok('the P6 pupil does not', await cardText(O, 'Beads paper') === null);
  const sent = await O.evaluate(() => assignments.map(a => [a.name, a.level, JSON.stringify(a.keyRows || [])])); lab.ok('a P6 pupil\'s device is not sent the P5 answer key', !JSON.stringify(sent).includes('SECRET42'), sent);
  await lab.shot(P, 'pupil-home');
  await card(P, 'Beads paper').locator('button', { hasText: 'Start it' }).dblclick();
  await lab.wsReady(P).catch(e => lab.note('not ready', e.message.split('\n')[0])); await lab.wait(2500);
  const mine = await copies(lab, kid.uid); lab.ok('one copy after a double tap', mine.length === 1, mine.map(w => w.id));
  const open = await P.evaluate(() => currentDocId); lab.ok('the open copy exists', mine.some(w => w.id === open), { open, have: mine.map(w => w.id) });
  await lab.write(P, 1); await lab.wait(4500);
  const od = await doc(lab, 'tutorWorksheets', open); lab.ok('the open copy still belongs to the pupil', od?.ownerUid === kid.uid, od && Object.keys(od));
  lab.ok('page 4 is hidden', await P.evaluate(() => getComputedStyle(pages[3].wrap).display === 'none'));
  await P.click('#keyChip'); await lab.wait(300); lab.ok('the key window stays shut', !(await P.locator('#keyModal.open').count()), await toastText(P));
  lab.ok('SECRET42 is not in the page text', !(await P.evaluate(() => document.body.innerHTML.includes('SECRET42'))));
  await P.click('#printBtn'); await lab.wait(300); lab.note('print', await lab.text(P, '#printModal')); lab.ok('no print-with-key', !(await P.locator('#printWithKey').isVisible())); await lab.shot(P, 'pupil-print'); await P.keyboard.press('Escape');
  await lab.shot(P, 'pupil-ws');
  lab.ok('the card offers the class level and take-off without a reload', /take it off/.test(await cardText(T, 'Beads paper')), await cardText(T, 'Beads paper')); await reload(lab, T);
  await toasts(T); await cardBtn(T, 'Beads paper', 'Level for the class'); await lab.wait(200); await lab.shot(T, 'level-modal');
  lab.note('grades', await T.locator('#pushGradeGrid > *').allInnerTexts());
  await T.locator('#pushGradeGrid > *').first().click(); await T.click('#pushGo'); await lab.until(T, () => window.__toasts.some(t => /Set at/.test(t)));
  await lab.wait(1500); lab.note('pupil level while open', await P.evaluate(() => [wsMeta.guidance, wsMeta.guidanceLocked]));
  await P.click('#backBtn'); await lab.wait(2500); lab.note('pupil card after change', await cardText(P, 'Beads paper'));
  await cardBtn(P, 'Beads paper', 'Open'); await lab.wsReady(P); lab.note('pupil level after reopening', await P.evaluate(() => [wsMeta.guidance, wsMeta.guidanceLocked]));
  await P.click('#backBtn'); await lab.wait(1500);
  await toasts(T); await cardBtn(T, 'Beads paper', 'take it off'); await lab.until(T, () => window.__toasts.some(t => /Taken off/.test(t))); lab.note('dialogs', T.dialogs || []); lab.note('card off', await cardText(T, 'Beads paper'));
  await reload(lab, P); lab.note('shelves', await P.evaluate(() => [...document.querySelectorAll('.shelf h3')].map(x => x.textContent)));
  lab.ok('the copy is still there', await cardText(P, 'Beads paper') !== null); lab.note('card', await cardText(P, 'Beads paper')); await lab.shot(P, 'pupil-backup');
  clean(lab, T, P, O);
}
setStartLockAndTakeOff.limit = 200000;

export async function doubleTapStartSlow(lab) {
  const T = await teacherPage(lab), kid = await lab.student(); await paper(lab, 'Beads paper'); await reload(lab, T); await setPaper(T, 'Beads paper'); await lab.until(T, () => window.__toasts.some(t => /Set at/.test(t)));
  const P = await pupilPage(lab, kid);
  await P.route('**/v0/b/**', async r => { await lab.wait(700); r.continue().catch(() => {}); });
  const b = card(P, 'Beads paper').locator('button', { hasText: 'Start it' });
  await b.click(); await lab.wait(250); await b.click({ timeout: 1500 }).catch(() => {}); await lab.wait(350); await b.click({ timeout: 1500 }).catch(() => {});
  await lab.wsReady(P, 40000).catch(e => lab.note('not ready', e.message.split('\n')[0])); await lab.wait(300);
  const open1 = await P.evaluate(() => currentDocId); await lab.write(P, 1); await lab.wait(6000);
  const open2 = await P.evaluate(() => currentDocId), ink = await P.evaluate(() => annotations.length);
  lab.note('open first', open1, 'then', open2, 'ink', ink, await toastText(P));
  const all = (await lab.db.collection('tutorWorksheets').get()).docs.map(d => [d.id, d.data().ownerUid === kid.uid, d.data().name, JSON.parse(d.data().body || '{}').annotations?.length]); lab.note('documents', all);
  lab.ok('the page the pupil is writing on has an owner', all.some(d => d[0] === open2 && d[1]), all);
  lab.ok('the writing was not thrown away', ink >= 1, ink);
  await reload(lab, P); await lab.wait(1000); lab.note('card', await cardText(P, 'Beads paper'));
  await cardBtn(P, 'Beads paper', 'Open').catch(async () => { await cardBtn(P, 'Beads paper', 'Start it'); }); await lab.wsReady(P); lab.ok('the writing is there after a reload', await P.evaluate(() => annotations.length) >= 1, await P.evaluate(() => annotations.length));
  clean(lab, T, P);
}
doubleTapStartSlow.limit = 180000;

export async function keyPageHiddenLater(lab) {
  const T = await teacherPage(lab), kid = await lab.student(); const id = await paper(lab, 'Late key paper', { keyPages: [], body: keyBody([], []) }); await reload(lab, T);
  await setPaper(T, 'Late key paper'); await lab.until(T, () => window.__toasts.some(t => /Set at/.test(t)));
  const P = await pupilPage(lab, kid); await cardBtn(P, 'Late key paper', 'Start it'); await lab.wsReady(P);
  lab.note('pupil sees pages', await P.evaluate(() => studentPages().map(p => p.num)));
  await P.click('#backBtn'); await lab.wait(1200);
  await cardBtn(T, 'Late key paper', 'Open'); await lab.wsReady(T); await toasts(T);
  await T.click('#keyChip'); await lab.wait(300); await T.locator('#keyPageList input').nth(3).check(); await lab.wait(500); await lab.shot(T, 'key-modal'); lab.note('key state', await lab.text(T, '#keyState'));
  await T.click('#keyClose'); await lab.wait(4500); await lab.shot(T, 'teacher-ws-key');
  lab.note('teacher told', await toastText(T)); lab.note('chip', await lab.text(T, '#keyChip'));
  lab.note('teacher doc', (await doc(lab, 'tutorWorksheets', id)).keyPages, 'assignment', (await doc(lab, 'tutorAssignments', id)).keyPages);
  await reload(lab, P); await cardBtn(P, 'Late key paper', 'Open'); await lab.wsReady(P); await lab.wait(1500);
  lab.ok('the answer page is hidden from the class', !(await P.evaluate(() => studentPages().map(p => p.num))).includes(4), await P.evaluate(() => studentPages().map(p => p.num)));
  await P.evaluate(() => pages[3].wrap.scrollIntoView()); await lab.wait(1200); await lab.shot(P, 'pupil-reads-key');
  const kid2 = await lab.student({ name: 'New Kid' }), Q = await pupilPage(lab, kid2); await cardBtn(Q, 'Late key paper', 'Start it'); await lab.wsReady(Q);
  lab.ok('...and from a pupil who starts afterwards', !(await Q.evaluate(() => studentPages().map(p => p.num))).includes(4), await Q.evaluate(() => studentPages().map(p => p.num)));
  clean(lab, T, P, Q);
}
keyPageHiddenLater.limit = 180000;

export async function keyWindow(lab) {
  const T = await teacherPage(lab); await paper(lab, 'Key work'); await reload(lab, T);
  await cardBtn(T, 'Key work', 'Open'); await lab.wsReady(T); await toasts(T);
  await T.click('#keyChip'); await lab.wait(300); lab.note('state', await lab.text(T, '#keyState'));
  await T.click('#keyReread'); await lab.until(T, () => wsKey.rows.length > 1, null, 15000); await lab.wait(300); lab.note('after re-read, window says', await lab.text(T, '#keyState'), 'rows', await T.evaluate(() => wsKey.rows.length));
  lab.ok('the window shows what was read', /12 answers/.test(await lab.text(T, '#keyState') || ''), await lab.text(T, '#keyState')); await lab.shot(T, 'key-reread');
  await T.locator('#keyPageList input').nth(2).check(); await lab.wait(200); await T.locator('#keyPageList input').nth(2).uncheck(); await lab.wait(800);
  lab.note('after tick + untick', await lab.text(T, '#keyState'), await T.evaluate(() => [wsKey.pages, wsKey.rows.length, wsKey.reading]));
  await T.click('#keyClose'); await lab.wait(4000); lab.ok('the answers come back by themselves after a change', await T.evaluate(() => wsKey.rows.length) > 0, await T.evaluate(() => wsKey.rows.length));
  await T.click('#keyChip'); const key = await lab.pdf(['<h2>Answer key</h2><p>1) 24</p>']);
  const [fc] = await Promise.all([T.waitForEvent('filechooser'), T.click('#keyAttach')]); await fc.setFiles([{ name: 'A very long answer key file name for the P5 Nan Hua Semestral Assessment 2 paper of 2024 (final) (1).pdf', mimeType: 'application/pdf', buffer: key }]);
  await lab.until(T, () => wsKey.path && wsKey.rows.length > 12, null, 20000); await lab.wait(500); lab.note('attached', await lab.text(T, '#keyState')); await lab.shot(T, 'key-attached');
  await T.click('#keyDetach'); await lab.wait(3000); lab.note('detached', await lab.text(T, '#keyState'), await T.evaluate(() => [wsKey.path, wsKey.rows.length]));
  lab.ai.chat = () => { throw lab.ai.fail(500, { error: { message: 'down' } }); }; lab.ai.gemini = () => { throw lab.ai.fail(500, {}); };
  await toasts(T); await T.click('#keyReread'); await lab.wait(300); await T.click('#keyReread'); await lab.wait(9000); lab.note('failed read', await lab.text(T, '#keyState'), await toastText(T), await T.evaluate(() => [wsKey.rows.length, wsKey.reading])); await lab.shot(T, 'key-failed');
  clean(lab, T);
}
keyWindow.limit = 150000;
