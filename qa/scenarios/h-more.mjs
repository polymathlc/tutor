import * as H from '../help.mjs';
async function setPaper(lab, over = {}) { // a paper the teacher has set for the class
  const t = await lab.teacher(); const id = await lab.worksheet(t, { name: over.name || 'Set paper', pageCount: 1, ...over }); const w = (await lab.db.collection('tutorWorksheets').doc(id).get()).data();
  await lab.db.collection('tutorAssignments').doc(id).set({ name: w.name, level: w.level, subject: w.subject, storagePath: w.storagePath, pageCount: 1, active: true, guidance: 'method', guidanceLocked: false, keyPages: [], keyRows: [], createdAt: lab.Timestamp.now() }); return id;
}
// Real presses: Start it on a set paper, open one's own paper from the shelf, and a ?ws= link.
export async function openingAPaper(lab) {
  const aid = await setPaper(lab), kid = await lab.student({}); const id = await lab.worksheet(kid, { name: 'Own paper', pageCount: 1 });
  const page = await lab.page({ user: kid, size: 'ipad' }); await H.spyToasts(page); await page.locator('button:visible', { hasText: 'Start it' }).first().click(); await lab.until(page, () => view === 'ws' && pages.length); await lab.wait(1500);
  let t = await H.toasts(page); lab.ok('Start it: no error message when it opened', !t.some(x => /could not/i.test(x)), t); await lab.shot(page, 'start-it');
  await page.click('#backBtn'); await lab.wait(1200); await page.evaluate(() => { window.__toasts.length = 0; }); await page.locator('.wsCard', { hasText: 'Own paper' }).first().locator('button', { hasText: /Open|Carry on/ }).first().click(); await lab.until(page, i => view === 'ws' && currentDocId === i, id); await lab.wait(1200); lab.note('own paper toasts', await H.toasts(page)); lab.ok('opening: no script errors', !page.errors.length, page.errors);
  const p2 = await lab.page({ context: page.context(), path: '/index.html?ws=' + id, signIn: false }); await H.spyToasts(p2); await lab.until(p2, () => view === 'ws' && pages.length); await lab.wait(1500); t = await H.toasts(p2); lab.ok('?ws= link: no error message when it opened', !t.some(x => /could not/i.test(x)), t); await lab.shot(p2, 'ws-link');
}
// A parent with two children, on a phone.
export async function phoneSecondChild(lab) {
  const fam = await lab.student({ students: H.TWO, name: 'Mei Ling Goh' }); await lab.worksheet(fam, { name: 'P5 beads', level: 'P5' }); await lab.worksheet(fam, { name: 'P3 plants', level: 'P3', subject: 'science' });
  for (const size of ['phone', 'ipad']) { const page = await lab.page({ user: fam, size }); const names = await page.evaluate(() => [...document.querySelectorAll('header *, main *')].filter(n => n.children.length === 0 && n.checkVisibility() && /Mei Ling|Jun Wei/.test(n.textContent)).map(n => n.id || n.className));
    lab.ok(size + ': which child is working is on screen', names.length > 0, names); lab.ok(size + ': there is a way to change child', await page.evaluate(() => document.getElementById('whoAmI').checkVisibility()));
    await page.click('#appsBtn'); await lab.wait(200); lab.note(size, 'apps menu', (await lab.text(page, '#appsPanel') || '').replace(/\s+/g, ' ')); await page.keyboard.press('Escape'); await lab.shot(page, 'two-children-' + size); }
}
export async function phoneHeaderOverlap(lab) {
  const kid = await lab.student({});
  for (const [w, user] of [[360, null], [390, null], [430, null], [390, kid]]) { const page = await lab.page({ size: [w, 844], user }); await lab.until(page, () => document.getElementById('appsBtn').checkVisibility()); await lab.wait(500);
    const over = await page.evaluate(() => { const r = [...document.querySelectorAll('header > *, header .brandLogo')].filter(n => n.checkVisibility() && n.getBoundingClientRect().width).map(n => [n.id || n.className, n.getBoundingClientRect()]); const bad = []; const logo = document.querySelector('.brandLogo').getBoundingClientRect(); for (const [id, b] of r) if (!/brand/i.test(id) && b.left < logo.right - 1 && b.top < logo.bottom && b.bottom > logo.top) bad.push(id + ' starts at ' + Math.round(b.left) + ', logo ends at ' + Math.round(logo.right)); return bad; });
    lab.ok(w + (user ? ' signed in' : ' signed out') + ': no button lies over the logo', !over.length, over); await lab.shot(page, 'header-' + w + (user ? '-in' : ''), { clip: { x: 0, y: 0, width: w, height: 130 } }); }
}
// Slow wifi: what does the shelf say while the papers are still coming?
export async function slowShelf(lab) {
  const kid = await lab.student({}); for (let i = 0; i < 4; i++) await lab.worksheet(kid, { name: 'Paper ' + i, pageCount: 1 }); const page = await lab.page({ user: kid, size: 'ipad' }); await page.route(/:8080\//, async r => { await lab.wait(3000); await r.continue().catch(() => {}); });
  await page.reload(); await lab.until(page, () => currentUser && document.getElementById('homeSignedIn').checkVisibility()); await lab.wait(500); const t = await lab.text(page, '#wsList'); lab.ok('a pupil with four papers is not told "No worksheets yet" while they load', !/No worksheets yet/.test(t || ''), t); await lab.shot(page, 'slow-shelf'); lab.note('papers arrive', await lab.until(page, () => /Paper 0/.test(document.getElementById('wsList').innerText), null, 30000)); H.end(lab, page);
}
// A pupil presses Sign out right after marking: the teacher's "who did what" should still count it.
export async function usageOnSignOut(lab) {
  const kid = await lab.student({}); const id = await lab.worksheet(kid, { name: 'Beads', pageCount: 1 }); const page = await lab.page({ user: kid }); await lab.openWs(page, id); await lab.wait(3000); await lab.write(page, 1); await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await lab.until(page, () => marking.items.length >= 4 && !marking.running, null, 30000); await lab.wait(4000);
  await H.outBtn(page); await H.isOut(lab, page); await lab.wait(2000); const d = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data(); lab.ok('the marking is counted for the teacher', !!(d.tutorUsage && d.tutorUsage.marked || d.tutorUsage && d.tutorUsage.questions), d.tutorUsage || 'nothing recorded'); lab.note(page.logs.filter(l => /usage/.test(l)));
}
// Work in the air when the account changes: an upload, a marking run, a chat reply, a live lesson.
export async function uploadAcrossAccounts(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), next = await lab.student({ name: 'Priya Nair' }); const page = await lab.page({ user: kid }); await H.spyToasts(page);
  await page.route(/9199\/.*upload|9199\/v0\/b.*\?/, async r => { if (r.request().method() === 'POST') await lab.wait(5000); await r.continue().catch(() => {}); });
  await lab.upload(page, { name: 'Caius private upload' }); await lab.wait(900); await lab.shot(page, 'uploading'); await H.outBtn(page); await H.isOut(lab, page); await H.inAs(lab, page, next); await lab.wait(14000);
  const rows = (await lab.db.collection('tutorWorksheets').get()).docs.map(d => d.data()).map(d => ({ name: d.name, owner: d.ownerUid === kid.uid ? 'Caius' : d.ownerUid === next.uid ? 'Priya' : d.ownerUid })); lab.ok('Caius’s upload is not filed under Priya', !rows.some(r => r.owner === 'Priya'), rows); lab.ok('and does not open on Priya’s screen', await page.evaluate(() => view) === 'home', await page.evaluate(() => view + ' ' + docName)); lab.note('toasts', await H.toasts(page)); await lab.shot(page, 'upload-next'); H.end(lab, page);
}
export async function markingAcrossAccounts(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), next = await lab.student({ name: 'Priya Nair' }); const id = await lab.worksheet(kid, { name: 'Caius private paper', pageCount: 2 }); const page = await lab.page({ user: kid }); await H.spyToasts(page); await lab.openWs(page, id); await lab.wait(3000); await lab.write(page, 1); await lab.wait(3000); lab.ai.times.chatFirst = 6000; lab.ai.log.length = 0;
  await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await lab.wait(1500); await H.outBtn(page); await H.isOut(lab, page); await H.inAs(lab, page, next); await page.evaluate(() => { window.__toasts.length = 0; }); await lab.wait(20000); lab.ai.times.chatFirst = 500;
  const mine = (await lab.db.collection('users').doc(next.uid).collection('mistakes').get()).docs.map(d => d.data().question); lab.ok('none of Caius’s mistakes in Priya’s book', !mine.length, mine); lab.ok('no messages about Caius’s marking on Priya’s screen', !(await H.toasts(page)).some(t => /mistake|mark|page/i.test(t)), await H.toasts(page));
  await page.evaluate(() => usageFlush(true)); await lab.wait(1500); const p = (await lab.db.collection('studentProfiles').doc(next.uid).get()).data(); lab.ok('Caius’s marking is not counted as Priya’s work', !(p.tutorUsage && (p.tutorUsage.questions || p.tutorUsage.marked)) && !JSON.stringify(p.tutorRecent || '').includes('Caius'), { usage: p.tutorUsage, recent: p.tutorRecent }); H.end(lab, page);
}
export async function liveAcrossSignOut(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), next = await lab.student({ name: 'Priya Nair' }); const id = await lab.worksheet(kid, { name: 'Caius private paper', pageCount: 1 }), nid = await lab.worksheet(next, { name: 'Priya paper', pageCount: 1 }); const page = await lab.page({ user: kid }); await lab.openWs(page, id); await lab.wait(1500); await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn'); lab.ok('lesson starts', await lab.until(page, () => liveTutor.phase === 'live', null, 20000)); await lab.voice.ask('Caius asks about question 1'); await lab.wait(3500);
  await H.outBtn(page); await H.isOut(lab, page); await lab.wait(2500); lab.ok('signing out hangs up the voice call', !!lab.voice.calls[0].closedBy || lab.voice.heard('session.close').length > 0, lab.voice.calls.map(c => c.closedBy)); await H.inAs(lab, page, next); await lab.openWs(page, nid); await page.evaluate(() => openBuddy('live')); await lab.wait(500); lab.ok('nothing of the last lesson on the Live tab', !/Caius/.test(await H.seen(page))); await page.click('#liveStartBtn'); lab.ok('the next pupil can start their own', await lab.until(page, () => liveTutor.phase === 'live', null, 20000), await lab.text(page, '#liveStatus')); await lab.shot(page, 'live-next'); H.end(lab, page);
}
// Centre practice runs out while the child is writing. The signed claims are the server's own, with a short time.
export async function practiceRunsOut(lab) {
  await lab.teacher(); const kid = await lab.student({ name: 'Mei Ling Goh', students: H.TWO }); const id = await lab.worksheet(kid, { name: 'P5 beads', pageCount: 1 }); const { centreStudentKey } = lab.require ? lab.require('./centre-auth') : { centreStudentKey: () => 'a'.repeat(64) };
  const token = await lab.auth.createCustomToken(kid.uid, { centrePractice: true, centreActorUid: lab.TEACHER.uid, centreStudentIndex: 0, centreStudentKey: centreStudentKey(H.TWO[0]), centrePracticeExpiresAt: Math.floor(Date.now() / 1000) + 14 });
  const page = await lab.page({ size: 'ipad' }); await H.spyToasts(page); await page.evaluate(t => auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).then(() => auth.signInWithCustomToken(t)).then(() => {}), token); lab.ok('practice opens', await lab.until(page, () => document.getElementById('centrePracticeBanner'))); await lab.openWs(page, id); await lab.wait(3000); await lab.write(page, 1); await lab.shot(page, 'practice-ws'); 
  lab.ok('it signs out by itself when the time is up', await H.isOut(lab, page, 25000)); await lab.wait(800); lab.ok('the writing was saved', (await H.saved(lab, id)).ink === 1, await H.saved(lab, id)); lab.note('told', await H.toastNow(page), (await H.seen(page)).slice(0, 300)); lab.ok('the child is told why the page went back to sign-in', /practice|time/i.test(await H.toastNow(page) + (await H.seen(page)).replace(/worksheet.*/i, '')), await H.toastNow(page)); await lab.shot(page, 'practice-over'); H.end(lab, page);
}
// The owner has the private preview today. Practise as…, and a pupil's class link, from there.
export async function ownerPractiseAgain(lab) {
  lab.release = 'owner'; await lab.teacher(); const kid = await lab.student({ name: 'Mei Ling Goh', students: H.TWO }); const page = await lab.page({ user: lab.TEACHER, size: 'laptop' }); const nav = []; page.on('framenavigated', f => { if (f === page.mainFrame()) nav.push('load'); }); page.on('request', r => { if (/signInWithCustomToken/.test(r.url())) nav.push('customToken sent'); }); page.on('requestfailed', r => { if (/signInWithCustomToken/.test(r.url())) nav.push('customToken cut off'); });
  await page.click('.adv-teacher-hero button'); await page.click('.peopleRow'); await page.click('text=Practise as Mei Ling Goh'); await page.click('text=Start practice'); await lab.wait(8000); const st = await page.evaluate(() => ({ user: currentUser && currentUser.uid, banner: !!document.getElementById('centrePracticeBanner'), toast: document.getElementById('toast').textContent })); lab.note(nav, st); lab.ok('owner preview: practice opens', st.user === kid.uid && st.banner, st); H.end(lab, page);
}
openingAPaper.limit = 180000;
