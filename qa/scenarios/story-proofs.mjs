import { diary, spy, said, seen, drag, tapAt, press, PAPER, SCI, goodAi, openPane, DONE, inkOn, markIt } from '../story-kit.mjs';
import { mistake } from '../practice-help.mjs';
const LINES = page => page.logs.filter(x => !/dropbox|Failed to load|preconnect|Service Worker|not cleaned/.test(x)).slice(0, 6), real = page => page.errors.filter(e => !/access control checks/.test(e));
const pick = (page, u) => page.evaluate(x => { window.__qaUser = x; }, { sub: u.sub, uid: u.uid, email: u.email, name: u.name });
async function start(lab, tag, { engine = 'webkit', size = 'ipad', student = {}, ws = {}, open = true, more = async () => {} } = {}) {
  lab.engine = engine; goodAi(lab); const u = await lab.student({ name: 'Tan Mei Lin', ...student });
  const pdf = await lab.pdf(PAPER), id = await lab.worksheet(u, { name: 'P5 Whole Numbers Practice', pdf, body: { ...DONE, annotations: [inkOn(1), inkOn(2), inkOn(3)] }, ...ws }); await more(u);
  const page = await lab.page({ user: u, size }); page.setDefaultTimeout(8000); await spy(page); const d = diary(lab, page, tag); page.asked = []; page.on('dialog', x => { page.asked.push(x.type() + ': ' + x.message()); x.accept().catch(() => {}); });
  await page.evaluate(() => { window.__out = []; const s = auth.signOut.bind(auth); auth.signOut = () => { window.__out.push('signOut: ' + new Error().stack.slice(0, 500)); return s(); }; auth.onAuthStateChanged(x => { window.__out.push((x ? x.uid : 'NOBODY') + ' at ' + Math.round(performance.now())); }); });
  if (open) await lab.openWs(page, id); return { u, id, pdf, page, d };
}
/* PROOF 1: marked, then straight to the mistake book, My progress and home, as the message after marking invites. */
async function afterMarking(lab, engine) {
  const { page, id } = await start(lab, 'P1', { engine }); await markIt(lab, page); if (await page.evaluate(() => !currentUser)) lab.ok('STILL SIGNED IN after marking', false, [await page.evaluate(() => window.__out), page.logs]); await page.tap('#mistakesBtn'); await lab.wait(3000);
  const hero = await seen(page, '#lotHost'); lab.ok('the mistake book shows the marks of the paper just marked', !/Mastery appears once a paper is marked/.test(hero), hero.slice(0, 400));
  await page.tap('#mistBackBtn'); await lab.wait(2500); const card = await seen(page, '#wsList .wsCard'); lab.ok('its card at home says 4/7', /4\/7/.test(card), card.slice(0, 200));
  await page.tap('#progressBtn'); await lab.wait(800); const p = await seen(page, '.modalBack.open'); lab.ok('My progress has the paper', !/Nothing to add up yet/.test(p), p.slice(0, 300)); await lab.shot(page, 'P1-progress-' + engine);
  lab.note('on the server already?', !!(await lab.saved(id)).diagnostic, 'after a reload:'); await page.reload(); await lab.signIn(page); await lab.wait(1000); await page.tap('#progressBtn'); await lab.wait(700); lab.note((await seen(page, '.modalBack.open')).slice(0, 200));
  lab.ok('P1 no script errors', !real(page).length, real(page));
}
export const marksJustMadeCountSafari = lab => afterMarking(lab, 'webkit');
export const marksJustMadeCountChrome = lab => afterMarking(lab, 'chromium');
export const marksJustMadeCountSafari2 = lab => afterMarking(lab, 'webkit');
export const marksJustMadeCountSafari3 = lab => afterMarking(lab, 'webkit');
export const marksJustMadeCountSafari4 = lab => afterMarking(lab, 'webkit');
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
/* ↻ Practise again, on an iPad with no Ctrl key. */
export async function practiseAgainAndUndo(lab) {
  const { page, d } = await start(lab, 'A'); await markIt(lab, page);
  await d.step('again', async () => { await page.locator('#buddyFoot button', { hasText: 'Practise again' }).tap(); await lab.wait(1500); return { asked: page.asked, said: await said(page), now: await page.evaluate(() => [annotations.length, marking.items.length, attempts]) }; });
  await d.step('undo', async () => { await page.tap('#undoBtn'); await lab.wait(500); return page.evaluate(() => [annotations.length, marking.items.length, attempts]); });
  const n = await page.evaluate(() => [annotations.length, marking.items.length]); lab.ok('“brings your work back” brings the marks back too', n[0] === 3 && n[1] === 8, n);
}
/* Language pupils: the first questions offer English and Chinese. */
export async function aChinesePupilIsMarked(lab) {
  const { page, d } = await start(lab, 'L', { engine: 'chromium', student: { subject: 'chinese', name: '陈美玲' }, ws: { name: '五年级华文练习', subject: 'chinese' } }); lab.ai.topicOf = '阅读理解';
  await d.step('zh hints pane', async () => { await openPane(page, 'hints'); return seen(page, '#pane-hints'); });
  await d.step('zh mark', async () => { await markIt(lab, page); return (await seen(page, '#markSummary')); }, false);
  await d.step('zh report', async () => { await press(page, 'My report', '#pane-marking'); await lab.wait(700); return (await seen(page, '#reportModal')).slice(0, 700); });
  await d.step('zh book', async () => { await page.locator('#reportModal button:visible', { hasText: 'Done' }).tap(); await page.tap('#mistakesBtn'); await lab.wait(2500); return (await seen(page, '#lotHost')); });
  lab.ok('the book does not say “once a paper is marked” after a paper is marked', !/Mastery appears once a paper is marked|No marks yet/.test(await seen(page, '#lotHost')));
  lab.ok('L no script errors', !page.errors.length, page.errors);
}
/* The browser's own Back, as on an Android phone or the iPad's swipe. */
export async function backFromAPaper(lab) {
  lab.engine = null; const u = await lab.student({ name: 'Tan Mei Lin' }), id = await lab.worksheet(u, { pageCount: 1, body: DONE }), page = await lab.page({ user: u, size: 'phone', path: '/offline.html', signIn: false });
  await page.goto(lab.site + '/index.html'); await lab.signIn(page); await lab.until(page, () => worksheets.length); await page.locator('#wsList .wsCard button', { hasText: 'Open' }).first().tap(); await lab.wsReady(page); await page.evaluate(() => closeBuddy()); await lab.write(page, 1);
  let asked = ''; page.on('dialog', x => { asked = x.type(); x.accept().catch(() => {}); }); await page.goBack({ timeout: 8000 }).catch(e => lab.note(e.message.split('\n')[0])); await lab.wait(1200);
  lab.ok('Back from a paper goes to My worksheets, not out of Study Buddy', /index\.html/.test(page.url()), page.url() + ' asked: ' + asked); await lab.shot(page, 'back');
  const s = await lab.saved(id); lab.note('ink saved', s.body.annotations.length);
}

/* Q6 was blank and is in the book as Skipped; Q3 was wrong. Both are answered again, wrongly, and the paper is marked again. */
export async function theBookFollowsASecondGo(lab) {
  const { page, u, d } = await start(lab, 'J'); await markIt(lab, page); const chat = lab.ai.chat;
  lab.ai.chat = async (b, e) => { const r = await chat(b, e); if (!/"questions"/.test(r)) return r; const j = JSON.parse(r); for (const q of j.questions) { if (q.number === '6') Object.assign(q, { studentAnswer: '47 000', verdict: 'wrong', marks: '0/1', feedback: 'That is the nearest thousand.' }); if (q.number === '3') Object.assign(q, { studentAnswer: '95 × 4 = 380', feedback: 'You multiplied this time.' }); } return JSON.stringify(j); };
  await page.tap('.toolBtn[data-tool="pen"]'); await drag(page, 1, [80, 640], [240, 645]); await markIt(lab, page); lab.note('second marks', await page.evaluate(() => marking.items.map(i => i.number + ':' + (i.marked ? i.verdict : 'blank') + ':' + i.studentAnswer).join(' | ')));
  await page.tap('#mistakesBtn'); await lab.wait(2500); await page.evaluate(() => document.getElementById('mistList').scrollIntoView()); await lab.wait(400); await lab.shot(page, 'J-book'); const cards = await page.evaluate(() => [...document.querySelectorAll('#mistList .mistCard')].map(c => c.innerText.replace(/\s+/g, ' '))); const of = n => cards.find(c => c.includes(' ' + n + ' ')) || '';
  lab.ok('Q6 no longer says it was left blank', !/You left this blank/.test(of('Q6')) , of('Q6').slice(0, 260)); lab.ok('Q3 shows what was written this time', /380/.test(of('Q3')), of('Q3').slice(0, 300));
}
/* Two children, one account: P3 Science Jun is offered P5 Maths Mei Lin's mistakes as his own. */
export async function aBrothersMistakesAreNotMine(lab) {
  const { page } = await start(lab, 'B', { open: false, student: { students: [{ name: 'Tan Mei Lin', level: 'P5', subject: 'both' }, { name: 'Tan Jun', level: 'P3', subject: 'science' }] }, more: async u => { for (let i = 0; i < 3; i++) await mistake(lab, u.uid, { id: 'm' + i, number: String(i + 1), ago: i }); } });
  await page.tap('#mistakesBtn'); await lab.wait(1500); await page.tap('#whoAmI'); await lab.wait(1500); const a = await seen(page, '#lotHost'); lab.ok('changing child on the mistake book changes the name on it', !/Tan Mei Lin/.test(a), a.slice(0, 160));
  await page.tap('#mistBackBtn'); await lab.wait(500); await page.tap('#mistakesBtn'); await lab.wait(1500); const b = await seen(page, '#lotHost'); lab.ok('“Tan Jun’s progress” is not Mei Lin’s P5 Maths', !(/Tan Jun/.test(b) && /3 Still to redo/.test(b)), b.slice(0, 260));
  await page.tap('#mistFresh'); await lab.wait(1200); lab.note('Start fresh counts Jun’s mistakes as', (await seen(page, '.modalBack.open')).match(/\d+ questions? in your mistake book/)?.[0]); await page.tap('#freshCancel');
  await page.tap('#mistBackBtn'); await page.tap('#quickPracBtn'); await lab.wait(900); const q = await seen(page, '#qpModal'); lab.ok('Quick practice does not offer them to Jun', !/3 still to redo/.test(q), q);
}
/* What the last pupil typed into 📂 Find a worksheet. */
export async function theNextPupilsFilesAreAllThere(lab) {
  const { page, id } = await start(lab, 'Z'); const bro = await lab.student({ name: 'Ben Lim', level: 'P6', subject: 'math' }), bid = await lab.worksheet(bro, { name: 'Ratio', level: 'P6', pageCount: 1, body: DONE });
  await page.tap('#filesBtn'); await page.fill('#filesSearch', 'whole'); await page.tap('#filesClose'); await page.tap('#signOutBtn'); await lab.until(page, () => !currentUser); await pick(page, bro); await page.tap('#signInBtn2'); await lab.until(page, i => currentUser && currentUser.uid === i, bro.uid); await lab.openWs(page, bid); await page.tap('#filesBtn'); await lab.wait(500); await lab.shot(page, 'Z-files');
  lab.ok('the search box is empty for the next pupil', await page.inputValue('#filesSearch') === '', [await page.inputValue('#filesSearch'), await seen(page, '#filesList')]);
}
export async function aPhotoLeftOutIsNamed(lab) {
  const { page, pdf } = await start(lab, 'Y', { open: false, engine: 'chromium' }); const jpg = await page.screenshot({ type: 'jpeg', quality: 30 }); await page.click('#uploadBtn'); const [c] = await Promise.all([page.waitForEvent('filechooser'), page.click('#upGo')]); await c.setFiles([{ name: 'page1.jpg', mimeType: 'image/jpeg', buffer: jpg }, { name: 'homework.pdf', mimeType: 'application/pdf', buffer: pdf }]); await lab.wsReady(page); await lab.wait(2500); const s = (await said(page)).join(' | '); lab.ok('the photo that was not uploaded is mentioned', /page1/.test(s), s);
}
export async function theReportOnPaper(lab) {
  const { page } = await start(lab, 'X', { engine: 'chromium' }); await markIt(lab, page); await page.evaluate(() => { window.print = () => {}; }); await press(page, 'My report', '#pane-marking'); await lab.wait(300); await page.locator('#reportModal button', { hasText: 'Print' }).click(); await lab.wait(300);
  const cut = await page.evaluate(() => { const t = document.querySelector('#reportModal .repScroll'); return [t.scrollWidth, t.clientWidth]; }); lab.ok('on an upright iPad the Result column is on screen', cut[0] <= cut[1] + 2, cut);
  const pdf = await page.pdf({ format: 'A4', printBackground: true }); const fs = await import('node:fs'), f = '/tmp/report-print.pdf'; fs.writeFileSync(f, pdf); lab.shots.push(['X-report-print', f]);
  await page.emulateMedia({ media: 'print' }); await page.setViewportSize({ width: 718, height: 1000 }); const wide = await page.evaluate(() => Math.max(...[...document.querySelectorAll('#reportModal table')].map(t => t.getBoundingClientRect().right))); lab.ok('on A4 the tables are inside the paper (718 px)', wide <= 720, wide);
}
/* The dark message stands on the panel's own button for four to nine seconds. */
export async function theMessageAndTheButton(lab) {
  const { page } = await start(lab, 'M'); await openPane(page, 'hints'); await page.tap('#buddyFoot .btnPrimary'); await lab.wait(400);
  const o = await page.evaluate(() => { const t = document.getElementById('toast').getBoundingClientRect(), b = document.querySelector('#buddyFoot .btnPrimary').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(document.querySelector('#buddyFoot .btnPrimary')); const w = r.getBoundingClientRect(); return { words: [w.left, w.right, w.top, w.bottom].map(Math.round), toast: [t.left, t.right, t.top, t.bottom].map(Math.round), over: t.top < w.bottom && t.bottom > w.top && t.left < w.right && t.right > w.left, b: Math.round(b.top) }; }); lab.ok('the message does not hide the words of the button', !o.over, o); await lab.shot(page, 'M-toast');
}
/* A phone: the model is asked onto the page; everything in the way is closed by hand; does the tap still work? */
export async function theModelOnAPhoneByHand(lab) {
  const { page } = await start(lab, 'W', { engine: 'chromium', size: 'phone', ws: { body: { ...DONE, hints: [{ id: 'h1', page: 1, x: 200, y: 160, number: '3', question: 'Mei has 4 times as many stickers as Ali.', rungs: [{ key: 'nudge', text: 'Draw it.', keywords: [] }], shown: 1, working: false }] } } });
  await openPane(page, 'hints'); await page.locator('.hintCard button', { hasText: 'Draw a model' }).click(); await page.waitForSelector('.mthSegInput'); await page.locator('#mthPad button', { hasText: 'Put it on my page' }).click(); await lab.wait(300); await page.click('#mthPad .mthClose'); await page.click('#buddyClose'); await lab.wait(500); await tapAt(page, 1, 80, 300); await lab.wait(500); lab.note('after closing both by hand: on the page', await page.evaluate(() => annotations.length)); await lab.shot(page, 'W-phone');
}
