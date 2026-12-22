import { teacherPage, pupilPage, paper, doc, cardBtn, cardText, card, toastText, toasts, setPaper, reload, clean, keyBody } from '../teach.mjs';
const shelves = p => p.evaluate(() => [...document.querySelectorAll('.shelfRackHead, .shelf')].map(s => s.classList.contains('shelf') ? s.querySelector('h3').textContent + ' [' + s.querySelector('.shelfCount').textContent + ']' : '== ' + s.textContent.replace(/\s+/g, ' ')));
const newShelf = async (p, name, level, subject, year) => { await p.locator('#shelfBar button', { hasText: 'New shelf' }).click(); await p.fill('#shelfNameInput', name); if (level !== undefined) await p.selectOption('#shelfNameLevel', level); if (subject !== undefined) await p.selectOption('#shelfNameSubject', subject); if (year !== undefined) await p.selectOption('#shelfNameYear', year); await p.click('#shelfNameGo'); await p.waitForTimeout(900); };
const tool = (p, shelf, t) => p.locator('.shelf', { has: p.locator('h3', { hasText: shelf }) }).first().locator('.shelfHead button', { hasText: t });

export async function shelvesOnTwoScreens(lab) {
  const T = await teacherPage(lab), kid = await lab.student({ name: 'Caius Tan', level: 'P5' });
  const a = await paper(lab, 'Paper A'), b = await paper(lab, 'Paper B'), c = await paper(lab, 'Science C', { subject: 'science', level: 'P5' });
  await reload(lab, T);
  // set them all
  lab.note('set-all button', await lab.text(T, '#setAllBtn')); await T.click('#setAllBtn'); await lab.until(T, () => window.__toasts.some(t => /now on your students/.test(t)), null, 20000);
  lab.note('asked', T.dialogs, 'told', await toastText(T)); lab.ok('nothing left to set', !(await lab.text(T, '#setAllBtn')), await lab.text(T, '#setAllBtn'));
  lab.note('card buttons after Set all', await cardText(T, 'Paper A'));
  await newShelf(T, 'WA1', 'P5', 'math', '2026'); await newShelf(T, 'WA1', 'P5', 'math', '2025'); await newShelf(T, 'WA1', 'P5', 'math', '2025'); lab.note('duplicate said', await T.evaluate(() => document.getElementById('toast').textContent));
  await newShelf(T, 'Prelims with a really long name that goes on and on', 'P5', 'math', ''); await newShelf(T, 'P6 only', 'P6', 'math', '');
  await T.locator('#shelfBar select').nth(0).selectOption('P5'); await lab.wait(300); await T.locator('#shelfBar select').nth(1).selectOption('math'); await lab.wait(500);
  lab.note('teacher shelves', await shelves(T)); await lab.shot(T, 'shelves-teacher', { full: true });
  const P = await pupilPage(lab, kid); lab.note('pupil shelves', await shelves(P)); lab.ok('the P6 shelf is not on a P5 bookcase', !(await shelves(P)).some(s => /P6 only/.test(s)));
  lab.ok('a pupil has no shelf tools', !(await P.locator('.shelfTool, .shelfGrip').count()) && !(await P.locator('#shelfBar button').count()));
  // move Paper A by the button
  await cardBtn(T, 'Paper A', 'Shelf'); await lab.wait(300); await lab.shot(T, 'shelf-pick'); await T.locator('#shelfPickList .obChoice').first().click(); await lab.wait(1200); lab.note('moved', await T.evaluate(() => document.getElementById('toast').textContent));
  await reload(lab, P); lab.note('pupil shelves after move', await shelves(P)); await lab.shot(P, 'shelves-pupil', { full: true });
  // drag Paper B with the mouse
  const src = T.locator('.shelf:not(.shelfRecent) .shelfItem', { has: T.locator('h3', { hasText: 'Paper B' }) }).first(), dst = T.locator('.shelf[data-shelf-id]').first();
  await src.dragTo(dst, { timeout: 8000 }).catch(e => lab.note('drag', e.message.split('\n')[0])); await lab.wait(1200); lab.note('after drag', await shelves(T), await T.evaluate(() => document.getElementById('toast').textContent));
  // order
  await tool(T, 'WA1', '▼').click(); await lab.wait(900); lab.note('after ▼', await shelves(T), await T.evaluate(() => document.getElementById('toast').textContent));
  // three quick presses
  await toasts(T); const up = tool(T, 'Prelims', '▲'); await up.click(); await up.click().catch(() => {}); await up.click().catch(() => {}); await lab.wait(1500); lab.note('after ▲▲▲', await shelves(T), await toastText(T));
  lab.note('stored order', (await doc(lab, 'tutorAssignments', 'shelfCatalogue')).shelves.map(s => s.name + ' ' + s.year));
  // rename the shelf, with the class changed so the paper falls off
  await tool(T, 'WA1', '✎').first().click(); await lab.wait(200); await T.fill('#shelfNameInput', '<b>会考</b> 2026 & "WA2"'); await lab.shot(T, 'shelf-rename'); await T.keyboard.press('Enter'); await lab.wait(1200); lab.note('renamed', await shelves(T)); lab.ok('Enter closes the box', !(await T.locator('#shelfNameModal.open').count()));
  // delete the shelf with papers
  await T.locator('.shelf[data-shelf-id]').first().locator('.shelfHead button', { hasText: '🗑' }).click(); await lab.wait(1200); lab.note('deleted', T.dialogs.at(-1), await shelves(T));
  await reload(lab, P); lab.ok('the papers are all still there', await cardText(P, 'Paper A') && await cardText(P, 'Paper B') && await cardText(P, 'Science C')); lab.note(await shelves(P));
  // rename a paper while the pupil has it open
  await cardBtn(P, 'Paper A', 'Start it'); await lab.wsReady(P); await lab.write(P, 1);
  await cardBtn(T, 'Paper A', 'Rename'); await lab.wait(200); await lab.shot(T, 'paper-rename'); await T.fill('#wsNameInput', '南华小学 P5 Paper A <img src=x onerror=alert(1)>'); await T.keyboard.press('Enter'); await lab.wait(1200); lab.note('renamed', await T.evaluate(() => document.getElementById('toast').textContent));
  await lab.wait(3500); lab.note('pupil title', await lab.text(P, '#wsTitle')); await P.click('#backBtn'); await lab.wait(2500); lab.ok('the pupil reads the new name', await cardText(P, '南华小学') !== null);
  lab.ok('…and their writing is still there', JSON.parse((await lab.db.collection('tutorWorksheets').where('ownerUid', '==', kid.uid).get()).docs[0].data().body).annotations.length === 1);
  lab.note('sideways', await lab.sideways(T), await lab.sideways(P)); clean(lab, T, P);
}
shelvesOnTwoScreens.limit = 210000;

export async function teacherOnPhoneAndTablet(lab) {
  await paper(lab, 'Long name '.repeat(8).trim()); const T = await teacherPage(lab, { size: 'phone' }); await paper(lab, 'x'); 
  await lab.wait(200); lab.note('sideways', await lab.sideways(T)); await lab.shot(T, 'teacher-phone', { full: true });
  await T.close(); const I = await teacherPage(lab, { size: 'ipad' }); lab.note('sideways', await lab.sideways(I)); await lab.shot(I, 'teacher-ipad', { full: true });
  await I.locator('#shelfBar button', { hasText: 'New shelf' }).click(); await lab.wait(300); await lab.shot(I, 'shelf-name-ipad'); clean(lab, I);
}

export async function staleListsAndFailures(lab) {
  // set, delete own copy, then the class; refused writes; two teacher tabs
  const T = await teacherPage(lab), kid = await lab.student(); const id = await paper(lab, 'Solo'); await paper(lab, 'No level', { level: '', subject: 'math' }); await reload(lab, T);
  await setPaper(T, 'Solo'); await lab.until(T, () => window.__toasts.some(t => /Set at/.test(t))); await lab.wait(600);
  lab.ok('the card can take it off again straight away', /take it off/.test(await cardText(T, 'Solo')), await cardText(T, 'Solo'));
  lab.note('set-all', await lab.text(T, '#setAllBtn')); T.dialogs = []; await T.click('#setAllBtn'); await lab.wait(800); lab.note('no-level set all', T.dialogs, await T.evaluate(() => document.getElementById('toast').textContent));
  await cardBtn(T, 'No level', 'Set for my students'); await T.click('#pushGo'); await lab.wait(2000); lab.note('no level pushed', await T.evaluate(() => document.getElementById('toast').textContent)); lab.note(await lab.text(T, '#assignToggle')); await T.click('#assignToggle'); await lab.wait(300); await lab.shot(T, 'set-list');
  // the teacher deletes their own copy
  await cardBtn(T, 'Solo', 'Delete'); await lab.wait(900); lab.note('delete box', await lab.text(T, '#delModal')); await lab.shot(T, 'delete-box'); await lab.wait(300); await T.click('#delYes'); await lab.wait(2500); lab.note('after', await cardText(T, 'Solo'));
  const P = await pupilPage(lab, kid); await cardBtn(P, 'Solo', 'Start it'); await lab.wsReady(P); lab.ok('the class can still open it', true); await P.click('#backBtn');
  await cardBtn(T, 'Solo', 'Take off the list', '#assignList'); await lab.wait(2000); lab.note('taken off', await T.evaluate(() => document.getElementById('toast').textContent), await lab.text(T, '#assignToggle'));
  // offline
  await T.context().setOffline(true); await toasts(T); await T.locator('#shelfBar button', { hasText: 'New shelf' }).click(); await T.fill('#shelfNameInput', 'Offline shelf'); await T.click('#shelfNameGo'); await lab.wait(4000); lab.note('offline shelf told', await toastText(T)); await lab.shot(T, 'offline-shelf'); await T.context().setOffline(false); await lab.wait(4000); lab.note('back online', await toastText(T), await shelves(T));
  clean(lab, T, P);
}
staleListsAndFailures.limit = 180000;
