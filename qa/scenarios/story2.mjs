import { diary, spy, said, seen, drag, tapAt, press, PAPER, SCI, goodAi, openPane, DONE, inkOn, markIt } from '../story-kit.mjs';
const LINES = page => page.logs.filter(x => !/dropbox|Failed to load|preconnect|Service Worker/.test(x)).slice(0, 8);
async function start(lab, tag, { engine = 'webkit', size = 'ipad', student = {}, ws = {}, open = true } = {}) {
  lab.engine = engine; goodAi(lab); const u = await lab.student({ name: 'Tan Mei Lin', email: 'meilin.family@example.com', ...student });
  const pdf = await lab.pdf(PAPER), id = await lab.worksheet(u, { name: 'P5 Whole Numbers Practice', pdf, body: { ...DONE, annotations: [inkOn(1), inkOn(2), inkOn(3)] }, ...ws });
  const page = await lab.page({ user: u, size }); page.setDefaultTimeout(8000); await spy(page); const d = diary(lab, page, tag); page.asked = []; page.on('dialog', x => { page.asked.push(x.message()); x.accept().catch(() => {}); });
  if (open) await lab.openWs(page, id); return { u, id, pdf, page, d };
}
export async function theDaysAfter(lab) {
  const { u, id, pdf, page, d } = await start(lab, 'T'); const other = [['P5 Science — The Water Cycle', 'science', 'Water'], ['Fractions revision', 'math', 'Fractions'], ['WA3 paper 2025', 'math', '']];
  for (const [name, subject, topic] of other) await lab.worksheet(u, { name, subject, pageCount: 1, pdf: await lab.pdf(1), body: DONE, extra: { topic } });
  await d.step('mark', async () => { await markIt(lab, page); return { said: await said(page), sum: await seen(page, '#markSummary') }; }, false);
  await d.step('mistake book', async () => { await page.tap('#mistakesBtn'); await lab.wait(3000); return (await seen(page, '#mistakeView')).slice(0, 1500); });
  await d.step('mistake cards', async () => { await page.evaluate(() => document.getElementById('mistList').scrollIntoView()); await lab.wait(500); return seen(page, '#mistTools'); });
  await d.step('practise one', async () => { await page.locator('#mistList .mistCard .mistPick').first().tap(); await lab.wait(300); const b = await seen(page, '#mistTools'); await press(page, /Practise/, '#mistTools'); await lab.wait(700); return { b, p: await seen(page, '#pracModal') }; });
  await d.step('empty answer', async () => { await press(page, /Check/, '#pracFoot'); await lab.wait(600); return { p: await seen(page, '#pracModal'), said: await said(page) }; });
  await d.step('answer it', async () => { await page.locator('#pracBody textarea:visible').first().fill('0.405, 0.45, 0.54'); await press(page, /Check/, '#pracFoot'); await lab.wait(1500); return seen(page, '#pracModal'); });
  await d.step('finish', async () => { await page.locator('#pracFoot .btnPrimary').first().tap(); await lab.wait(900); return { p: await seen(page, '#pracModal'), said: await said(page) }; });
  await d.step('close practice', async () => { if (await page.locator('#pracModal.open').count()) await page.locator('#pracFoot button:visible').last().tap(); await lab.wait(700); return (await seen(page, '#mistakeView')).slice(0, 700); });
  await d.step('progress', async () => { await page.tap('#mistBackBtn'); await lab.wait(900); await page.tap('#progressBtn'); await lab.wait(800); return seen(page, '.modalBack.open'); });
  await d.step('home shelf', async () => { await page.locator('.modalBack.open button:visible', { hasText: 'Done' }).first().tap(); await lab.wait(500); await page.evaluate(() => document.getElementById('wsList').scrollIntoView()); await lab.wait(500); return seen(page, '#wsList'); });
  await d.step('reload at home', async () => { await page.reload(); await lab.signIn(page); await spy(page); await lab.wait(1500); return { view: await page.evaluate(() => [view, worksheets.length]), home: (await seen(page, '#homeSignedIn')).slice(0, 500) }; });
  await d.step('reload in paper', async () => { await page.locator('#wsList .wsCard', { hasText: 'P5 Whole Numbers' }).first().locator('button', { hasText: 'Open' }).tap(); await lab.wsReady(page); await lab.wait(800); const marks = await page.evaluate(() => marking.items.length); await page.reload(); await lab.signIn(page); await spy(page); await lab.wait(1500); return { marks, after: await page.evaluate(() => [view, currentDocId]) }; });
  await d.step('files panel', async () => { await page.locator('#wsList .wsCard', { hasText: 'P5 Whole Numbers' }).first().locator('button', { hasText: 'Open' }).tap(); await lab.wsReady(page); await page.tap('#filesBtn'); await lab.wait(700); return seen(page, '#filesPanel'); });
  await d.step('files search', async () => { await page.fill('#filesSearch', 'water'); await lab.wait(300); const a = await seen(page, '#filesList'); await page.fill('#filesSearch', 'zzz'); await lab.wait(300); return { a, b: await seen(page, '#filesList') }; }, false);
  await d.step('switch paper', async () => { await page.fill('#filesSearch', ''); await page.locator('.filesGo', { hasText: 'Fractions' }).tap(); await lab.until(page, () => docName === 'Fractions revision' && pages.length); await lab.wait(1200); return { t: await seen(page, '#wsTitle'), open: await page.evaluate(() => document.getElementById('filesPanel').classList.contains('open')) }; });
  await d.step('delete open one', async () => { await page.tap('#filesBtn'); await lab.wait(500); await page.locator('.filesRow', { hasText: 'P5 Whole Numbers' }).locator('.filesDel').tap(); await lab.wait(700); return seen(page, '.modalBack.open'); });
  await d.step('deleted', async () => { await page.locator('.modalBack.open button:visible', { hasText: 'Delete' }).last().tap(); await lab.wait(2500); return { said: await said(page), list: await seen(page, '#filesList'), view: await page.evaluate(() => [view, docName]) }; });
  await d.step('mistakes remain', async () => { await page.tap('#filesClose').catch(() => {}); await page.tap('#mistakesBtn'); await lab.wait(1800); await page.evaluate(() => document.getElementById('mistList').scrollIntoView()); await lab.wait(300); return (await seen(page, '#mistakeView')).slice(0, 900); });
  lab.ok('T no script errors', !page.errors.length, page.errors); lab.note('asked', page.asked, LINES(page));
}
theDaysAfter.limit = 280000;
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
