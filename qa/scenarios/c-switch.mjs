import * as H from '../help.mjs';
// Write, then press Sign out straight away. The auto-save waits 2.5 s.
export async function signOutKeepsWriting(lab) {
  const kid = await lab.student({}); const id = await lab.worksheet(kid, { name: 'Beads', pageCount: 1 }), id2 = await lab.worksheet(kid, { name: 'Control', pageCount: 1 });
  const [page, ctl] = await Promise.all([lab.page({ user: kid }), lab.page({ user: kid })]); H.dialogs(page); await Promise.all([lab.openWs(page, id), lab.openWs(ctl, id2)]);
  await lab.wait(3500);
  await lab.write(page, 1); await lab.write(page, 1, [[60, 300], [240, 310]]); lab.note('save button', await lab.text(page, '#saveBtn')); await H.outBtn(page);
  await lab.write(ctl, 1); await lab.wait(6000);
  lab.ok('control: writing left for 6 s is saved', (await H.saved(lab, id2)).ink >= 1, await H.saved(lab, id2));
  lab.ok('writing done just before Sign out is on the server', (await H.saved(lab, id)).ink === 2, await H.saved(lab, id)); await lab.shot(page, 'signed-out-after-writing');
  lab.note('left on the device', await page.evaluate(() => Object.keys(localStorage)));
  await H.inAs(lab, page, kid); await lab.openWs(page, id); await lab.wait(1200); lab.note('offered back?', page.dialogs); lab.ok('the writing is there on signing back in', await page.evaluate(() => annotations.length) === 2, await page.evaluate(() => annotations.length)); H.end(lab, page);
}
// Tap a worksheet on slow wifi, then sign out before it opens.
export async function openThenSignOut(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), next = await lab.student({ name: 'Priya Nair' }); const id = await lab.worksheet(kid, { name: 'Caius private paper', pageCount: 2, body: { annotations: [], hints: [], marking: { items: [] }, chat: [{ role: 'user', text: 'secret question from Caius' }] } });
  for (const second of [null, next]) {
    const page = await lab.page({ user: kid }); H.dialogs(page); await page.route(/9199/, async r => { await lab.wait(3500); await r.continue().catch(() => {}); });
    await page.evaluate(i => { openWorksheet(i); }, id); await lab.wait(400); await H.outBtn(page); await H.isOut(lab, page); if (second) await H.inAs(lab, page, second);
    await lab.wait(11000);
    const st = await page.evaluate(() => ({ user: currentUser && currentUser.uid, view, doc: currentDocId, title: document.getElementById('wsTitle').textContent, chat: chat.length })); const words = await H.seen(page);
    lab.ok((second ? 'the next pupil' : 'nobody signed in') + ': the last pupil’s worksheet does not open', st.view === 'home' && !/Caius private/.test(words), st); await lab.shot(page, 'open-then-out-' + (second ? 'next' : 'none')); H.end(lab, page);
  }
}
// Signed out in one tab while the other tab is on a worksheet, or has a window open.
export async function otherTab(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), next = await lab.student({ name: 'Priya Nair' }); const id = await lab.worksheet(kid, { name: 'Caius private paper', pageCount: 1 });
  await lab.db.collection('users').doc(kid.uid).collection('mistakes').doc('m1').set({ question: 'Caius got this wrong', number: '3', topic: 'Division', subject: 'math', level: 'P5', answer: '24', createdAt: lab.Timestamp.now(), worksheetName: 'Caius private paper' });
  const a = await lab.page({ user: kid }), b = await lab.page({ context: a.context(), signIn: false }), c = await lab.page({ context: a.context(), signIn: false }); H.dialogs(b);
  lab.ok('a second tab is signed in too', await H.isIn(lab, b, kid.uid) && await H.isIn(lab, c, kid.uid)); await lab.openWs(b, id); await lab.wait(3500);
  await c.click('#progressBtn'); await lab.wait(1500); lab.note('open windows', await c.evaluate(() => [...document.querySelectorAll('.modalBack.open')].map(m => m.id)));
  await lab.write(b, 1); await b.evaluate(() => { document.getElementById('modalProbe'); });
  await H.outBtn(a); lab.ok('the other tab signs out', await H.isOut(lab, b, 12000)); await lab.wait(2500);
  lab.ok('writing in the other tab is not lost', (await H.saved(lab, id)).ink === 1 || (await b.evaluate(i => !!localStorage.getItem('polymath.tutor.unsaved:' + i), id)), await H.saved(lab, id));
  await H.isOut(lab, c, 8000).catch(() => {}); const left = await c.evaluate(() => [...document.querySelectorAll('.modalBack.open')].map(m => m.id)); lab.ok('no window of the last pupil’s stays open after sign-out', !left.length, left); await lab.shot(c, 'other-tab-window');
  await H.inAs(lab, a, next); lab.ok('the other tab follows the new account', await H.isIn(lab, b, next.uid)); await lab.wait(1000); const w = await H.seen(c); lab.ok('nothing of the last pupil in the window still open', !/Caius/.test(w), w.slice(0, 500)); await lab.shot(c, 'other-tab-next'); H.end(lab, b); H.end(lab, c);
}
// Everything one pupil leaves behind for the next on the same iPad.
export async function nothingLeaks(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), next = await lab.student({ name: 'Priya Nair' }); await lab.db.collection('users').doc(kid.uid).collection('mistakes').doc('m1').set({ question: 'Caius got this wrong', number: '3', topic: 'Division', subject: 'math', level: 'P5', answer: '24', createdAt: lab.Timestamp.now() });
  const id = await lab.worksheet(kid, { name: 'Caius private paper', pageCount: 1 }), nid = await lab.worksheet(next, { name: 'Priya paper', pageCount: 1 });
  const page = await lab.page({ user: kid }); H.dialogs(page); await lab.openWs(page, id);
  await page.evaluate(() => openBuddy('ask')).catch(() => {}); await lab.wait(300);
  const box = page.locator('#buddy textarea:visible, #buddy input[type=text]:visible').first(); if (await box.count()) { await box.fill('Caius typed this and did not send it'); }
  await page.click('#barModelBtn'); await lab.wait(1200); await lab.shot(page, 'model-a'); const mb = await page.locator('#msModal svg:visible, #msModal canvas:visible').evaluateAll(n => n.map(x => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })); const big = mb.sort((x, y) => y[2] * y[3] - x[2] * x[3])[0]; lab.note('board', big);
  const tools = await page.evaluate(() => [...document.querySelectorAll('#msModal button')].filter(b => b.checkVisibility()).map(b => b.id + '|' + (b.getAttribute('data-tool') || b.dataset.msTool || '') + '|' + b.innerText.trim().slice(0, 14)).slice(0, 40)); lab.note('tools', tools);
  await page.locator('#msModal button:visible', { hasText: /^Bar$/ }).first().click(); await page.mouse.move(big[0] + 150, big[1] + 150); await page.mouse.down(); await page.mouse.move(big[0] + 450, big[1] + 200, { steps: 8 }); await page.mouse.up(); await lab.wait(1200); await lab.shot(page, 'model-a-drawn');
  const drawn = await page.evaluate(() => localStorage.getItem('polymath.msBoard')); lab.note('scratch', (drawn || '').slice(0, 200)); lab.ok('(set-up: a bar was drawn)', !/"el":\[\]/.test(drawn || '"el":[]'));
  await page.evaluate(() => closeModelStudio()); await page.click('#backBtn'); await lab.wait(800); await page.click('#mistakesBtn'); await lab.wait(1200); lab.ok('first pupil sees their mistake', /Caius got this wrong/.test(await H.seen(page)));
  const keys = await page.evaluate(() => Object.keys(localStorage)); await H.outBtn(page); await H.isOut(lab, page); lab.ok('signed-out screen shows nothing of the first pupil', !/Caius/.test(await H.seen(page))); await H.inAs(lab, page, next);
  lab.ok('home shows nothing of the first pupil', !/Caius/.test(await H.seen(page))); await page.click('#mistakesBtn'); await lab.wait(1200); lab.ok('mistake book shows nothing of the first pupil', !/Caius/.test(await H.seen(page))); await page.evaluate(() => showView('home'));
  await lab.openWs(page, nid); await page.evaluate(() => openBuddy('ask')).catch(() => {}); await lab.wait(300); const typed = await page.locator('#buddy textarea, #buddy input[type=text]').evaluateAll(n => n.map(x => x.value).join('|')); lab.ok('the unsent question is not in the next pupil’s box', !/Caius/.test(typed), typed);
  await page.click('#barModelBtn'); await lab.wait(1200); lab.ok('the first pupil’s bar model is not on the next pupil’s board', await page.evaluate(() => msApi().isEmpty()), await page.evaluate(() => JSON.stringify(msApi().elements()).slice(0, 200))); await lab.shot(page, 'model-b');
  lab.note('storage keys', keys, await page.evaluate(() => Object.keys(localStorage))); H.end(lab, page);
}
// Slow wifi: the first pupil's reads are still in the air when the second signs in.
export async function slowReadsAcrossAccounts(lab) {
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), next = await lab.student({ name: 'Priya Nair', level: 'P6' }); await lab.worksheet(next, { name: 'Priya paper', level: 'P6' }); await lab.worksheet(kid, { name: 'Caius private paper' });
  for (const [u, q] of [[kid, 'Caius got this wrong'], [next, 'Priya got this wrong']]) await lab.db.collection('users').doc(u.uid).collection('mistakes').doc('m1').set({ question: q, number: '3', topic: 'Division', subject: 'math', level: 'P5', answer: '24', createdAt: lab.Timestamp.now() });
  const page = await lab.page({ size: 'ipad' }); await lab.until(page, () => document.getElementById('signInBtn2').checkVisibility()); let hold = true; await page.route(/:8080\//, async r => { while (hold) await lab.wait(100); await r.continue().catch(() => {}); });
  await H.pick(page, kid); await page.click('#signInBtn2'); await lab.until(page, () => currentUser); await lab.wait(1500); await lab.shot(page, 'slow-home'); lab.note('slow home', (await H.seen(page)).slice(0, 700));
  await H.outBtn(page); await H.isOut(lab, page); await H.pick(page, next); await page.click('#signInBtn2'); await lab.until(page, u => currentUser && currentUser.uid === u, next.uid); await lab.wait(300); hold = false; await lab.wait(6000);
  const who = await lab.text(page, '#whoAmI'), t = await H.seen(page); lab.ok('the header names the second pupil', /Priya/.test(who || ''), who); lab.ok('home is the second pupil’s', /Priya paper/.test(t) && !/Caius/.test(t), t.slice(0, 700)); await page.click('#mistakesBtn', { timeout: 3000 }).catch(e => lab.note('mistakes button', e.message.split('\n')[0])); await lab.wait(300);
  lab.note('mistakes held', await page.evaluate(() => mistakes.map(m => m.question))); await lab.shot(page, 'slow-second'); H.end(lab, page);
}
// The account is stopped by the centre, or its token is refused, in the middle of a worksheet.
export async function tokenRefused(lab) {
  const kid = await lab.student({}); const id = await lab.worksheet(kid, { name: 'Beads', pageCount: 1 }); const page = await lab.page({ user: kid }); await H.spyToasts(page); await lab.openWs(page, id); await lab.wait(3200);
  await lab.write(page, 1); await lab.auth.updateUser(kid.uid, { disabled: true }); await page.evaluate(() => auth.currentUser.getIdToken(true).catch(e => { window.__tok = e.code; })); await lab.wait(2500);
  lab.note('token error', await page.evaluate(() => window.__tok), 'toasts', await H.toasts(page), 'user', await page.evaluate(() => currentUser && currentUser.uid), 'server', await H.saved(lab, id), 'device', await page.evaluate(i => !!localStorage.getItem('polymath.tutor.unsaved:' + i), id)); await lab.shot(page, 'token-refused');
  const out = await page.evaluate(() => !currentUser); if (out) { lab.ok('signed out by the service: the page says why', (await H.toasts(page)).some(x => /sign/i.test(x)), await H.toasts(page)); lab.ok('signed out by the service: the last writing is kept somewhere', (await H.saved(lab, id)).ink === 1 || await page.evaluate(i => !!localStorage.getItem('polymath.tutor.unsaved:' + i), id)); } H.end(lab, page);
}
