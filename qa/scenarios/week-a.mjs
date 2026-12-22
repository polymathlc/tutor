/* Mei's first day: the class PIN, the first questions, the first worksheet, writing, typing, a hint, the maths pad, Ask. */
import { quiet, hands, drag, tapPage, toastNow, said, heard, read, P4, tool, free } from '../week-kit.mjs';
const S = { size: 'ipad', engine: 'webkit', init: hands };
export async function theDoor(lab) {
  const page = await lab.page({ ...S }); await page.waitForSelector('.opPin'); await lab.shot(page, 'door-first', { quality: 60 }); await read(lab, page, '#signedOutCard');
  lab.fn.ansKeyLiveClass = async body => ({ status: 403, json: { error: { code: 'pin_unknown', message: 'That PIN is not right.' } } });
  await page.fill('.opPin', '12'); await page.locator('.opGo').tap(); await lab.wait(1500); await read(lab, page, '#officePassSlot', 'short pin');
  await page.fill('.opPin', '1234'); await page.locator('.opGo').tap(); await lab.wait(2500); await read(lab, page, '#officePassSlot', 'wrong pin'); await lab.shot(page, 'door-wrong');
  quiet(lab, page);
}
export async function theFirstQuestions(lab) {
  const u = await lab.student({ onboarded: false, name: 'Mei' }), page = await lab.page({ ...S, user: u }); await said(lab, page);
  await lab.shot(page, 'ob-1', { quality: 60 }); await read(lab, page, '#onboardModal', 'ob 1');
  await page.locator('#obNext').tap(); await lab.wait(300); await read(lab, page, '#onboardModal', 'ob 1 empty');
  await page.fill('#obStu0', 'Mei Lin Tan'); await page.fill('#obParent', 'Mdm Tan'); await page.locator('#obNext').tap(); await lab.wait(300); await lab.shot(page, 'ob-2', { quality: 60 }); await read(lab, page, '#onboardModal', 'ob 2');
  await page.locator('#onboardBody .pickChip', { hasText: 'P4' }).first().tap(); await lab.wait(200); await lab.shot(page, 'ob-2b'); await page.locator('#obNextLevels').tap(); await lab.wait(300); await read(lab, page, '#onboardModal', 'ob after next');
  if (!await page.locator('#onboardModal .obChoice').count()) { await page.locator('#onboardBody .obLevelBlock .chipRow').nth(1).locator('.pickChip').last().tap(); await page.locator('#obNextLevels').tap(); await lab.wait(300); }
  await lab.shot(page, 'ob-3', { quality: 60 }); await read(lab, page, '#onboardModal', 'ob 3'); await page.locator('#onboardModal .obChoice').first().tap(); await lab.wait(300); await lab.shot(page, 'ob-4'); await page.locator('#onboardFoot .btnPrimary').tap();
  await lab.until(page, () => !document.getElementById('onboardModal').classList.contains('open')); await lab.wait(1500); await lab.shot(page, 'home-first', { quality: 60 }); await read(lab, page, '#homeSignedIn', 'home'); await read(lab, page, 'header'); lab.note('toasts', await heard(page));
  for (const [b, n] of [['#mistakesBtn', 'mist-empty'], ['#adventureNav', 'adv-empty']]) { if (await page.locator(b).isVisible()) { await page.locator(b).tap(); await lab.wait(1200); await lab.shot(page, n); } }
  await page.keyboard.press('Escape'); await page.evaluate(() => showView('home')); await page.locator('#progressBtn').tap(); await lab.wait(1200); await lab.shot(page, 'prog-empty'); lab.note('open', await page.evaluate(() => document.querySelector('.modalBack.open')?.innerText.slice(0, 600))); quiet(lab, page);
}
export async function theFirstWorksheet(lab) {
  const u = await lab.student({ name: 'Mei Lin Tan', level: 'P4', subject: 'both' }), page = await lab.page({ ...S, user: u }); await said(lab, page);
  await page.locator('#uploadBtn').tap(); await lab.wait(500); await lab.shot(page, 'upload', { quality: 60 }); await read(lab, page, '#uploadModal');
  const [c] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#upGo').tap()]); await c.setFiles([{ name: 'P4 Maths Practice 1.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(P4) }]);
  for (const t of [600, 1500]) { await lab.wait(t); await lab.shot(page, 'uploading-' + t); } await lab.until(page, () => view === 'ws' || worksheets.length, null, 30000); await lab.wait(1500); lab.note('after upload', await page.evaluate(() => view), await heard(page));
  if (await page.evaluate(() => view) !== 'ws') { await lab.shot(page, 'shelf'); await page.locator('#wsList .wsCard, #wsList .book, #wsList button').first().tap(); }
  await lab.wsReady(page); await lab.wait(800); await lab.shot(page, 'sheet', { quality: 60 }); await read(lab, page, '#buddy');
  // with a finger, as she would
  const ink = () => page.evaluate(() => annotations.length); const n0 = await ink(); await drag(page, 'touch', 1, [[80, 190], [140, 200], [200, 180]]); await drag(page, 'touch', 1, [[80, 200], [140, 210], [200, 190]]); await lab.wait(400);
  lab.note('finger drew', await ink() - n0, 'toasts', await heard(page)); await lab.shot(page, 'finger'); lab.note('✍️', await page.evaluate(() => { const b = document.getElementById('stylusBtn'); return [b.checkVisibility(), b.title, b.className]; }));
  await tool(page, '#stylusBtn'); await lab.wait(300); lab.note('after ✍️', await heard(page)); await drag(page, 'touch', 1, [[80, 190], [140, 200], [200, 180]]); lab.note('finger drew now', await ink() - n0); await lab.shot(page, 'finger2');
  await drag(page, 'pen', 1, [[80, 340], [90, 360], [100, 330], [140, 345]]); await lab.wait(300); lab.note('pencil drew', await ink() - n0, await heard(page), 'only', await page.evaluate(() => stylusOnly));
  await drag(page, 'touch', 1, [[80, 220], [140, 230], [200, 210]]); lab.note('finger after pencil', await ink() - n0, await heard(page));
  await tool(page, '[data-tool="text"]'); await tapPage(page, 1, 90, 460); await lab.wait(400); await page.keyboard.type('72 / 3 = 24'); await lab.wait(300); await lab.shot(page, 'typing', { quality: 60 }); lab.note('typing', await page.evaluate(() => document.activeElement.tagName + ' ' + document.activeElement.className));
  await tapPage(page, 1, 90, 620); await lab.wait(300); await page.keyboard.type('$14 - $3 = $11'); await tapPage(page, 1, 500, 740); await lab.wait(500); lab.note('texts', await page.evaluate(() => annotations.filter(a => a.type === 'text').map(a => a.text)));
  await lab.shot(page, 'typed'); quiet(lab, page);
}
theFirstWorksheet.limit = 120000;
export async function helpMe(lab) {
  const u = await lab.student({ name: 'Mei Lin Tan', level: 'P4', subject: 'both' }), id = await lab.worksheet(u, { name: 'P4 Maths Practice 1', level: 'P4', pdf: await lab.pdf(P4), pageCount: 2 }), page = await lab.page({ ...S, user: u }); await said(lab, page); await lab.openWs(page, id);
  await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); }); await page.locator('.bTab[data-bpane="hints"]').tap(); await lab.shot(page, 'hint-0'); await page.locator('#buddyFoot .btnPrimary').tap(); await lab.wait(500); await lab.shot(page, 'hint-tap');
  await tapPage(page, 1, 200, 470); await lab.wait(300); await lab.shot(page, 'hint-reading'); await lab.until(page, () => hints.length && hints.every(h => !h.working)); await lab.wait(1200); await lab.shot(page, 'hint-1', { quality: 60 }); await read(lab, page, '#hintList'); lab.note(await heard(page));
  const pad = '#mathPad, #mthPad, .mthPad, #mthBox'; lab.note('pad', await page.evaluate(() => [...document.querySelectorAll('[id^=mth],[id^=math]')].filter(n => n.checkVisibility()).map(n => n.id)));
  await read(lab, page, '#mthPad', 'maths pad'); const inp = page.locator('[id^=mth] input, [id^=mth] textarea').first(); if (await inp.count()) { await inp.fill('72 / 3 = 23'); await inp.press('Enter'); await lab.wait(1500); await lab.shot(page, 'pad-1'); await read(lab, page, '#mthPad', 'maths pad 2'); }
  await page.setViewportSize({ width: 1180, height: 820 }); await lab.wait(800); await lab.shot(page, 'pad-wide', { quality: 60 }); await page.setViewportSize({ width: 820, height: 1180 }); await lab.wait(600);
  await page.locator('.bTab[data-bpane="chat"]').tap(); await lab.wait(300); await lab.shot(page, 'ask-0'); await page.fill('#chatInput', 'what is the answer to question 3'); await page.locator('#buddyFoot button[title="Send"]').tap(); await lab.wait(2500); await lab.shot(page, 'ask-1', { quality: 60 }); await read(lab, page, '#buddy', 'ask');
  await page.locator('.bTab[data-bpane="live"]').tap(); await lab.wait(300); await lab.shot(page, 'live-0'); quiet(lab, page);
}
helpMe.limit = 120000;
