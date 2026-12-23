import * as K from '../r5-kit.mjs';
/* The other repository's half of the class link: polymathlc/anskey, action `study`. */
function classPass(lab) {
  const p = { uid: 'office-fam1-kid1', pin: '4821', code: 'fam1_kid1.1.abcdefghij' };
  lab.fn.ansKeyLiveClass = async (body, req) => { await lab.wait(1500); const no = (code, message) => ({ status: 403, json: { error: { code, message } } });
    try { await lab.auth.verifyIdToken(String(req.headers.authorization || '').replace('Bearer ', '')); } catch { return no('sign_in_required', 'Sign in first.'); }
    if (body.pin ? body.pin !== p.pin : body.code !== p.code) return body.pin ? no('pin_unknown', 'That PIN is not right.') : no('pass_unknown', 'That link is not working any more. Ask your teacher for a new one.');
    await lab.db.collection('studentProfiles').doc(p.uid).set({ name: K.KID, level: 'S1', subject: 'math', tutorOnboard: { v: 2, parent: 'Class list', enrolled: true, students: [{ name: K.KID, level: 'S1', subject: 'math' }] } }, { merge: true });
    return { json: { token: await lab.auth.createCustomToken(p.uid, { officePass: true, officeId: 'fam1_kid1' }), me: { name: K.KID } } }; };
  return p;
}
async function evening(lab, engine) {
  K.people(lab); await lab.teacher(); await K.setPaper(lab, 'set1', 'Algebra homework 1'); await K.setPaper(lab, 'set2', 'Ratio homework 2'); const p = classPass(lab), T = engine + '-', tap = l => l.tap();
  const page = await lab.page({ size: K.PHONE, engine, path: '/index.html?pass=' + p.code }); await K.spyNow(page); await lab.wait(700); await K.see(lab, page, T + 'link-first'); lab.ok('signed in by the link', await lab.until(page, () => currentUser && view === 'home' && worksheetsLoaded && document.getElementById('homeSignedIn').checkVisibility(), null, 25000)); await lab.wait(1500); await K.see(lab, page, T + 'link-home'); await lab.shot(page, T + 'link-home-full', { full: true });
  lab.note('words', (await page.locator('#homeSignedIn').innerText()).replace(/\s+/g, ' ').slice(0, 700)); lab.note('off the side', await lab.sideways(page));
  const card = page.locator('#wsList .wsCard, #wsList .shelfItem').filter({ hasText: 'Algebra homework 1' }).first(); await card.scrollIntoViewIfNeeded(); await lab.wait(400); await K.see(lab, page, T + 'shelf'); await tap(card.locator('button', { hasText: 'Start' }).first()); await lab.wait(500); await lab.shot(page, T + 'starting'); await lab.wsReady(page, 40000); await lab.wait(700); await K.see(lab, page, T + 'open');
  // first thing a child does: a finger on the page
  const f = async (x, y, dx = 70) => { const [X, Y] = await K.pt(page, 1, x, y); await page.touchscreen.tap(X, Y); return [X, Y]; };
  await f(120, 150); await lab.wait(400); await K.see(lab, page, T + 'finger-tap'); lab.note('tool, pencil-only', await page.evaluate(() => [tool, stylusOnly]));
  await page.locator('.toolBtn[data-tool="text"]').tap(); await f(90, 140); await lab.wait(200); await page.keyboard.type('2a + 7b'); await lab.shot(page, T + 'typing'); await f(90, 300); await page.keyboard.type('8x - 12'); await f(90, 460); await page.keyboard.type('x = 4'); await lab.wait(300); lab.note('texts', await K.texts(page)); await K.see(lab, page, T + 'typed');
  const fab = page.locator('#buddyFab'); if (await fab.isVisible()) await tap(fab); await lab.wait(400); await K.see(lab, page, T + 'panel'); await tap(page.locator('.bTab[data-bpane="marking"]')); await lab.wait(300); await K.see(lab, page, T + 'mark-pane'); await tap(page.locator('#buddyFoot .footRow .btnPrimary')); await lab.wait(3000); await K.see(lab, page, T + 'marking'); await K.ended(lab, page, 80000); await lab.wait(900); await K.see(lab, page, T + 'marked');
  const cel = page.locator('.adv-celebration button').first(); if (await cel.isVisible().catch(() => false)) await tap(cel); await lab.wait(400);
  // the parent: closes the panel, looks at the ticks, opens the report
  await tap(page.locator('#buddyClose')); await lab.wait(500); await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); await lab.wait(500); await K.see(lab, page, T + 'ticks'); await tap(page.locator('#buddyFab')); await lab.wait(300); const rep = page.locator('button', { hasText: /report/i }).locator('visible=true').first(); lab.note('report button', await rep.innerText().catch(() => 'none')); await tap(rep); await lab.wait(700); await K.see(lab, page, T + 'report'); await page.locator('#repClose').tap(); await lab.wait(300);
  await K.calm(lab, page); await tap(page.locator('#backBtn')); await K.home(lab, page); await lab.wait(800); await K.see(lab, page, T + 'home-after'); lab.note('words', (await page.locator('#wsList').innerText()).replace(/\s+/g, ' ').slice(0, 500)); K.noErrors(lab, page);
}
export async function firstEveningSafari(lab) { await evening(lab, 'webkit'); }
export async function firstEveningAndroid(lab) { await evening(lab, 'chromium'); }
firstEveningSafari.limit = firstEveningAndroid.limit = 200000;

/* Another family has no link: Google, the first questions, the empty shelf, a paper photographed or found in Files. */
export async function firstEveningWithGoogle(lab) {
  K.people(lab, { blank: [4, 7, 8] }); await lab.teacher(); await K.setPaper(lab, 'set1', 'Algebra homework 1'); const u = await lab.student({ onboarded: false, name: 'New' }), page = await lab.page({ user: u, size: K.PHONE, engine: 'webkit', signIn: false }); await K.spyNow(page); await lab.until(page, () => document.getElementById('signInBtn2').checkVisibility()); await lab.wait(400); await K.see(lab, page, 'g-landing'); await lab.shot(page, 'g-landing-full', { full: true }); await page.locator('#signInBtn2').tap(); await lab.until(page, () => document.querySelector('#onboardModal.open'), null, 20000); await lab.wait(500); await K.see(lab, page, 'g-ask1');
  lab.note('the student’s name is already filled in as', await page.inputValue('#obStu0'), 'signed in as', u.name); await page.fill('#obParent', 'Mdm Koh'); await page.fill('#obStu0', K.KID); await page.locator('#obNext').tap(); await lab.wait(300); await K.see(lab, page, 'g-ask2'); lab.note('levels offered', await page.locator('#onboardBody .obLevelBlock .pickChip').allInnerTexts()); await page.locator('#onboardBody .obLevelBlock .pickChip', { hasText: 'P6' }).first().tap(); await lab.wait(200); await K.see(lab, page, 'g-ask2b'); await page.locator('#onboardBody .obLevelBlock .chipRow').nth(1).locator('.pickChip').first().tap(); await page.locator('#obNextLevels').tap(); await lab.wait(300); await K.see(lab, page, 'g-ask3'); await page.locator('#onboardModal .obChoice').first().tap(); await lab.wait(300); await K.see(lab, page, 'g-ask4'); await page.locator('#onboardFoot .btnPrimary').tap(); await lab.until(page, () => !document.querySelector('#onboardModal.open')); await K.home(lab, page); await lab.wait(1200); await K.see(lab, page, 'g-home'); await lab.shot(page, 'g-home-full', { full: true });
  // a paper of their own
  await page.locator('#uploadBtn').scrollIntoViewIfNeeded(); await page.locator('#uploadBtn').tap(); await lab.wait(300); await K.see(lab, page, 'g-upload'); const [ch] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#upGo').tap()]); await ch.setFiles([{ name: 'WA2 2025.pdf', mimeType: 'application/pdf', buffer: await K.paperPdf(lab, 'WA2 Mathematics', 2) }]); await lab.wait(1500); await K.see(lab, page, 'g-uploading'); await lab.wsReady(page, 60000); await lab.wait(600); await K.see(lab, page, 'g-open'); lab.note('called', await page.evaluate(() => [docName, wsMeta.level, wsMeta.subject]));
  K.noErrors(lab, page);
}
firstEveningWithGoogle.limit = 150000;
