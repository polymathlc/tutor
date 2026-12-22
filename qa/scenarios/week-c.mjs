/* Mei again: the first questions to the end, her PIN, the first maths paper's helper line, a finger that does nothing, a set paper. */
import { quiet, hands, drag, tapPage, said, heard, read, P4, tool, free } from '../week-kit.mjs';
const S = { size: 'ipad', engine: 'webkit', init: hands };
export async function theFirstQuestions(lab) {
  const u = await lab.student({ onboarded: false, name: 'Mei' }), page = await lab.page({ ...S, user: u }); await said(lab, page);
  await page.fill('#obStu0', 'Mei Lin Tan'); await page.fill('#obParent', 'Mdm Tan'); await page.locator('#obNext').tap(); await lab.wait(300); await lab.shot(page, 'ob-2'); await read(lab, page, '#onboardModal', 'ob 2');
  await page.locator('#onboardBody .pickChip', { hasText: 'P4' }).first().tap(); await lab.wait(200); await read(lab, page, '#onboardBody', 'ob P4'); const row = page.locator('#onboardBody .obLevelBlock .chipRow'); if (await row.count() > 1) await row.nth(1).locator('.pickChip').last().tap(); await lab.wait(200); await lab.shot(page, 'ob-2b'); await page.locator('#obNextLevels').tap(); await lab.wait(300);
  await lab.shot(page, 'ob-3'); await read(lab, page, '#onboardModal', 'ob 3'); await page.locator('#onboardModal .obChoice').first().tap(); await lab.wait(300); await page.locator('#onboardFoot .btnPrimary').tap();
  await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open')); await lab.wait(1500); await lab.shot(page, 'home-first'); await read(lab, page, '#homeSignedIn', 'home'); lab.note('toasts', await heard(page));
  await page.locator('#mistakesBtn').tap(); await lab.wait(1200); await lab.shot(page, 'mist-empty'); await read(lab, page, '.view.on', 'empty book');
  await page.evaluate(() => showView('home')); await page.locator('#quickPracBtn').tap(); await lab.wait(1200); await lab.shot(page, 'qp-empty'); await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelector('#wsList').scrollIntoView()); await lab.wait(300); await lab.shot(page, 'shelf-empty'); await page.locator('#adventureHome button', { hasText: 'practise' }).tap(); await lab.wait(1200); await lab.shot(page, 'lets-practise'); lab.note(await heard(page));
  await page.evaluate(() => scrollTo(0, 0)); await page.locator('#adventureHome button', { hasText: 'My collection' }).tap(); await lab.wait(1000); await lab.shot(page, 'collection'); quiet(lab, page);
}
theFirstQuestions.limit = 120000;
export async function herPin(lab) {
  lab.fn.ansKeyLiveClass = async body => { await lab.wait(300); if (body.pin !== '4821') return { status: 403, json: { error: { code: 'pin_unknown', message: 'That PIN is not right.' } } }; const uid = 'office-fam1-kid1'; await lab.db.collection('studentProfiles').doc(uid).set({ name: 'Mei Lin Tan', level: 'P4', subject: 'math', tutorOnboard: { v: 2, parent: 'Class list', enrolled: true, students: [{ name: 'Mei Lin Tan', level: 'P4', subject: 'math' }] } }, { merge: true }); return { json: { token: await lab.auth.createCustomToken(uid, { officePass: true, officeId: 'fam1_kid1' }), me: { name: 'Mei Lin Tan' } } }; };
  const page = await lab.page({ ...S }); await page.waitForSelector('.opPin'); await page.fill('.opPin', '1234'); await page.locator('.opGo').tap(); await lab.wait(2500); await read(lab, page, '#officePassSlot', 'wrong pin'); await lab.shot(page, 'pin-wrong');
  await page.fill('.opPin', '4821'); await page.locator('.opGo').tap(); await lab.until(page, () => currentUser && document.getElementById('homeSignedIn').checkVisibility()); await lab.wait(2000); await lab.shot(page, 'pin-in'); await read(lab, page, 'header'); quiet(lab, page);
}
/* A child of two subjects uploads a maths paper: the helper line must be the maths one. */
export async function theFirstMathsPaperOffersTheMathsPad(lab) {
  const u = await lab.student({ name: 'Mei Lin Tan', level: 'P4', subject: 'both' }), page = await lab.page({ ...S, user: u }); await said(lab, page); lab.ai.paper = { subject: 'math', level: 'P4', title: 'P4 Whole Numbers', school: '', exam: false, topic: 'Whole Numbers', keyPages: [] };
  await lab.upload(page, { pdf: await lab.pdf(P4), name: '' }); await lab.wsReady(page); await lab.until(page, () => wsMeta.subject === 'math'); await lab.wait(2500);
  const line = await lab.text(page, '#hintGuideLine'); lab.note(line); lab.ok('a maths paper names the maths helper', /working line/.test(line) && !/keyword check/.test(line), line);
  const before = await page.evaluate(() => [mthPref.on, kwQuizPref.on]); await page.locator('#hintPadToggle').tap(); const after = await page.evaluate(() => [mthPref.on, kwQuizPref.on]); lab.note('"Turn it off" beside the keyword check changed [maths pad, keyword check]', before, '→', after, await lab.text(page, '#hintGuideLine'));
  quiet(lab, page);
}
/* She has no pencil. Three strokes with a finger on a brand-new iPad. */
export async function aFingerThatDoesNothingSaysWhy(lab) {
  const u = await lab.student({ name: 'Mei Lin Tan', level: 'P4', subject: 'math' }), id = await lab.worksheet(u, { name: 'P4 Maths', level: 'P4', pdf: await lab.pdf(P4), pageCount: 2 }), page = await lab.page({ ...S, user: u }); await lab.openWs(page, id); await said(lab, page);
  for (const x of [80, 120, 160, 200]) await drag(page, 'touch', 1, [[x, 190], [x + 20, 200], [x + 40, 185]]); await lab.wait(800); const t = await heard(page), n = await page.evaluate(() => annotations.length);
  lab.note('strokes', n, 'said', t); lab.ok('either it writes, or it says how to', n > 0 || t.some(x => /finger|pencil/i.test(x)), t); lab.note('is ✍️ on the bar', await free(page, '#stylusBtn')); quiet(lab, page);
}
export async function aSetPaper(lab) {
  await lab.teacher(); const p = 'tutor-worksheets/set1.pdf'; await lab.bucket.file(p).save(await lab.pdf([...P4], { key: true }), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
  const at = d => lab.Timestamp.fromMillis(Date.now() - d * 86400000); await lab.db.collection('tutorAssignments').doc('set1').set({ name: 'P4 Whole Numbers WA1', level: 'P4', subject: 'math', active: true, storagePath: p, keyPages: [3], keyRows: [{ number: '2', answer: '24', working: '72 / 3', marks: '2' }], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 3, createdAt: at(1) });
  await lab.db.collection('tutorAssignments').doc('set2').set({ name: 'P5 paper for others', level: 'P5', subject: 'math', active: true, storagePath: p, keyPages: [3], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 3, createdAt: at(1) });
  const u = await lab.student({ name: 'Mei Lin Tan', level: 'P4', subject: 'both' }), page = await lab.page({ ...S, user: u }); await said(lab, page); await lab.until(page, () => assignmentsForMe().length); await lab.wait(800); await page.evaluate(() => document.querySelector('#wsList').scrollIntoView()); await lab.wait(300); await lab.shot(page, 'set-shelf', { quality: 60 }); await read(lab, page, '#wsList');
  await page.locator('.wsCard button', { hasText: 'Start it' }).first().tap(); await lab.wsReady(page); await lab.wait(800); await lab.shot(page, 'set-open', { quality: 60 }); lab.note(await heard(page)); lab.note('pages', await page.evaluate(() => studentPages().length + '/' + pages.length), 'subject', await page.evaluate(() => wsMeta.subject)); await read(lab, page, '#hintGuideLine');
  await drag(page, 'pen', 1, [[80, 300], [120, 310], [160, 300]]); await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); }); await page.locator('.bTab[data-bpane="marking"]').tap(); await page.locator('#buddyFoot .footRow .btnPrimary').tap(); await lab.until(page, () => marking.running); await lab.until(page, () => !marking.running, null, 60000); await lab.wait(1500); await lab.shot(page, 'set-marked'); lab.note(await heard(page));
  await page.locator('#wsMoreBtn').tap(); await lab.wait(300); await lab.shot(page, 'more-menu'); await page.keyboard.press('Escape'); await page.setViewportSize({ width: 1180, height: 820 }); await lab.wait(800); await lab.shot(page, 'set-wide'); await page.locator('#keyChip').tap().catch(() => lab.note('no key chip')); await lab.wait(500); await lab.shot(page, 'key'); lab.note('key window', await page.evaluate(() => document.querySelector('.modalBack.open')?.innerText.slice(0, 700)));
  await page.keyboard.press('Escape'); await page.locator('#backBtn').tap(); await lab.until(page, () => view === 'home'); await lab.wait(1200); await page.evaluate(() => document.querySelector('#wsList').scrollIntoView()); await lab.wait(300); await lab.shot(page, 'set-after'); await read(lab, page, '#wsList'); quiet(lab, page);
}
aSetPaper.limit = 180000;
