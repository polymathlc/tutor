import { diary, spy, said, seen, drag, tapAt, press, PAPER, SCI, goodAi, openPane, DONE, inkOn, markIt } from '../story-kit.mjs';
import { mistake, cleared } from '../practice-help.mjs';
const LINES = page => page.logs.filter(x => !/dropbox|Failed to load|preconnect|Service Worker|not cleaned/.test(x)).slice(0, 6), real = page => page.errors.filter(e => !/access control checks/.test(e));
const pick = (page, u) => page.evaluate(x => { window.__qaUser = x; }, { sub: u.sub, uid: u.uid, email: u.email, name: u.name });
async function start(lab, tag, { engine = 'webkit', size = 'ipad', student = {}, ws = {}, open = true, more = async () => {} } = {}) {
  lab.engine = engine; goodAi(lab); const u = await lab.student({ name: 'Tan Mei Lin', ...student });
  const pdf = await lab.pdf(PAPER), id = await lab.worksheet(u, { name: 'P5 Whole Numbers Practice', pdf, body: { ...DONE, annotations: [inkOn(1), inkOn(2), inkOn(3)] }, ...ws }); await more(u);
  const page = await lab.page({ user: u, size }); page.setDefaultTimeout(8000); await spy(page); const d = diary(lab, page, tag); page.asked = []; page.on('dialog', x => { page.asked.push(x.type() + ': ' + x.message()); x.accept().catch(() => {}); });
  if (open) await lab.openWs(page, id); return { u, id, pdf, page, d };
}
/* PROOF 1: marked, then straight to the mistake book, My progress and home, as the message after marking invites. */
async function afterMarking(lab, engine) {
  const { page, id } = await start(lab, 'P1', { engine }); await markIt(lab, page); await page.tap('#mistakesBtn'); await lab.wait(3000);
  const hero = await seen(page, '#lotHost'); lab.ok('the mistake book shows the marks of the paper just marked', !/Mastery appears once a paper is marked/.test(hero), hero.slice(0, 400));
  await page.tap('#mistBackBtn'); await lab.wait(2500); const card = await seen(page, '#wsList .wsCard'); lab.ok('its card at home says 4/7', /4\/7/.test(card), card.slice(0, 200));
  await page.tap('#progressBtn'); await lab.wait(800); const p = await seen(page, '.modalBack.open'); lab.ok('My progress has the paper', !/Nothing to add up yet/.test(p), p.slice(0, 300)); await lab.shot(page, 'P1-progress-' + engine);
  lab.note('on the server already?', !!(await lab.saved(id)).diagnostic, 'after a reload:'); await page.reload(); await lab.signIn(page); await lab.wait(1000); await page.tap('#progressBtn'); await lab.wait(700); lab.note((await seen(page, '.modalBack.open')).slice(0, 200));
  lab.ok('P1 no script errors', !real(page).length, real(page));
}
export const marksJustMadeCountSafari = lab => afterMarking(lab, 'webkit');
export const marksJustMadeCountChrome = lab => afterMarking(lab, 'chromium');
/* PROOF 2: Put it on my page → the box that says "tap the page" stands on the page. */
export async function theModelCanBePutOnThePage(lab) {
  for (const [engine, size] of [['webkit', 'ipad'], ['chromium', 'phone'], ['chromium', 'ipadWide']]) {
    const { page } = await start(lab, 'P2', { engine, size, ws: { body: { ...DONE, annotations: [], hints: [{ id: 'h1', page: 1, x: 200, y: 160, number: '3', question: 'Mei has 4 times as many stickers as Ali.', rungs: [{ key: 'nudge', text: 'Draw it.', keywords: [] }], shown: 1, working: false }] } } });
    await openPane(page, 'hints'); await page.locator('.hintCard button', { hasText: 'Draw a model' }).click(); await page.waitForSelector('.mthSegInput'); await lab.wait(500); for (const i of await page.locator('.mthSegInput').all()) await i.fill('19'); await page.locator('#mthPad button', { hasText: 'Check my labels' }).click(); await lab.wait(300); await page.locator('#mthPad button', { hasText: 'Put it on my page' }).click(); await lab.wait(500);
    const free = await page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(); let ok = 0, all = 0; for (let y = v.top + 5; y < Math.min(v.bottom, innerHeight); y += 10) { all++; const n = document.elementFromPoint(v.left + v.width / 2, y); if (n && n.closest('#viewerArea')) ok++; } return Math.round(100 * ok / all) + '% of the page is free to tap (' + ok * 10 + ' px)'; });
    lab.note(engine + ' ' + size, free, await said(page)); await lab.shot(page, 'P2-' + size); lab.ok(size + ': the box stands aside while the page is to be tapped', parseInt(free) > 60, free); await page.context().close();
  }
}
/* A paper is deleted: what happens to what it taught. */
export async function deletingAPaperAndMyProgress(lab) {
  const { page, id, d } = await start(lab, 'D'); await markIt(lab, page); await page.tap('#backBtn'); await lab.wait(2500);
  const mine = async () => { await page.tap('#progressBtn'); await lab.wait(700); const t = await seen(page, '.modalBack.open'); await page.locator('.modalBack.open button:visible', { hasText: 'Done' }).first().tap(); return t.slice(0, 260); };
  const was = await mine(); await page.locator('#wsList .wsCard').first().locator('button', { hasText: 'Delete' }).tap(); await lab.wait(600); const box = await seen(page, '.modalBack.open'); await page.locator('.modalBack.open button:visible', { hasText: 'Delete' }).last().tap(); await lab.wait(2500); const now = await mine(); lab.note({ was, now });
  lab.ok('the box says My progress goes too, or it stays', /progress/i.test(box) || !/Nothing to add up/.test(now), box);
}
/* Two children, one Google account. */
export async function aBrotherOnTheSameAccount(lab) {
  const { page, u, d } = await start(lab, 'B', { student: { students: [{ name: 'Tan Mei Lin', level: 'P5', subject: 'both' }, { name: 'Tan Jun', level: 'P3', subject: 'science' }] }, more: async u => { await lab.worksheet(u, { name: 'Magnets', level: 'P3', subject: 'science', pageCount: 1, body: DONE }); } });
  await d.step('Mei marks', async () => { await markIt(lab, page); await openPane(page, 'chat'); await page.fill('#chatInput', 'my secret question'); return seen(page, '#whoAmI'); }, false);
  await d.step('Mei filters', async () => { await page.tap('#mistakesBtn'); await lab.wait(2500); await page.locator('#mistFilters input[type=search], #mistFilters input').last().fill('stickers').catch(() => {}); await lab.wait(500); return seen(page, '#mistList'); });
  await d.step('switch', async () => { await page.tap('#whoAmI'); await lab.wait(1800); return { said: await said(page), who: await seen(page, '#whoAmI'), view: await page.evaluate(() => [view, currentDocId]), book: (await seen(page, '#mistakeView')).slice(0, 900) }; });
  await d.step('Jun home', async () => { if (await page.locator('#mistBackBtn').isVisible()) await page.tap('#mistBackBtn'); await lab.wait(1200); await page.evaluate(() => document.getElementById('wsList').scrollIntoView()); return seen(page, '#wsList'); });
  await d.step('Jun book', async () => { await page.tap('#mistakesBtn'); await lab.wait(1500); return (await seen(page, '#mistakeView')).slice(0, 1200); });
  await d.step('Jun fresh', async () => { await page.tap('#mistFresh'); await lab.wait(1500); return seen(page, '.modalBack.open'); });
  await d.step('Jun quick', async () => { await page.tap('#freshCancel'); await page.tap('#mistBackBtn'); await page.tap('#quickPracBtn'); await lab.wait(900); return seen(page, '#qpModal'); });
  lab.ok('B no script errors', !real(page).length, real(page));
}
aBrotherOnTheSameAccount.limit = 200000;
/* Signing out for a brother with his own account, with things left lying about. */
export async function signingOutForABrother(lab) {
  const { page, u, id, d } = await start(lab, 'O'); const bro = await lab.student({ name: 'Tan Jun', level: 'P6', subject: 'math' }); await lab.worksheet(bro, { name: 'Ratio', level: 'P6', pageCount: 1, body: DONE }); await mistake(lab, bro.uid, { id: 'bq1', level: 'P6', question: 'Ratio of boys to girls is 2 : 3.' });
  await d.step('mess', async () => { await openPane(page, 'chat'); await page.fill('#chatInput', 'my secret question'); await page.tap('#filesBtn'); await page.fill('#filesSearch', 'whole'); await page.tap('#filesClose'); await openPane(page, 'marking'); await page.tap('#buddyFoot .footRow .btnPrimary'); await lab.wait(500); await page.tap('.toolBtn[data-tool="pen"]'); await drag(page, 1, [80, 330], [220, 340]); return page.evaluate(() => [marking.running, dirty]); }, false);
  await d.step('sign out', async () => { await page.tap('#signOutBtn'); const t = Date.now(); await lab.until(page, () => !currentUser && document.getElementById('signedOutCard').checkVisibility(), null, 15000); await lab.wait(500); return { ms: Date.now() - t, said: await said(page), page: (await seen(page, 'body')).slice(0, 500) }; });
  await d.step('brother in', async () => { await pick(page, bro); await page.tap('#signInBtn2'); await lab.until(page, i => currentUser && currentUser.uid === i, bro.uid); await lab.wait(2500); await page.evaluate(() => document.getElementById('wsList').scrollIntoView()); return { list: await seen(page, '#wsList'), said: await said(page), who: await seen(page, '#whoAmI') }; });
  await d.step('brother paper', async () => { await page.locator('#wsList .wsCard button', { hasText: 'Open' }).first().tap(); await lab.wsReady(page); await openPane(page, 'chat'); const c = await page.inputValue('#chatInput'); await page.tap('#filesBtn'); await lab.wait(400); return { c, search: await page.inputValue('#filesSearch'), files: await seen(page, '#filesList'), marks: await page.evaluate(() => marking.items.length) }; });
  await d.step('brother book', async () => { await page.tap('#filesClose'); await page.tap('#mistakesBtn'); await lab.wait(1500); return (await seen(page, '#mistakeView')).slice(0, 600); });
  const s = await lab.saved(id); lab.ok('Mei’s last stroke was saved', s.body.annotations.length === 4, s.body.annotations.length); lab.note('marks kept for Mei', s.body.marking.items.length);
  await d.step('Mei back', async () => { await page.tap('#signOutBtn'); await lab.until(page, () => !currentUser); await pick(page, u); await page.tap('#signInBtn2'); await lab.until(page, i => currentUser && currentUser.uid === i, u.uid); await lab.wait(1500); await page.locator('#wsList .wsCard button', { hasText: 'Open' }).first().tap(); await lab.wsReady(page); await openPane(page, 'marking'); return { m: (await seen(page, '#pane-marking')).slice(0, 500), foot: await seen(page, '#buddyFoot'), said: await said(page) }; });
  lab.ok('O no script errors', !real(page).length, real(page)); lab.note(page.asked, LINES(page));
}
signingOutForABrother.limit = 200000;
/* ↻ Practise again, on an iPad with no Ctrl key. */
export async function practiseAgainAndUndo(lab) {
  const { page, d } = await start(lab, 'A'); await markIt(lab, page);
  await d.step('again', async () => { await page.locator('#buddyFoot button', { hasText: 'Practise again' }).tap(); await lab.wait(1500); return { asked: page.asked, said: await said(page), now: await page.evaluate(() => [annotations.length, marking.items.length, attempts]) }; });
  await d.step('undo', async () => { await page.tap('#undoBtn'); await lab.wait(500); return page.evaluate(() => [annotations.length, marking.items.length, attempts]); });
  const n = await page.evaluate(() => [annotations.length, marking.items.length]); lab.ok('“brings your work back” brings the marks back too', n[0] === 3 && n[1] === 8, n);
}
