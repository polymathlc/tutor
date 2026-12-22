import { KEYED, open, docs, setPaper, state, clean, realFont } from '../home-help.mjs';
async function shelfFull(lab, kid) {
  const cover = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
  const names = ['Fractions', 'Nan Hua Primary School — P5 Mathematics End-of-Year Examination 2025 Paper 1 and Paper 2 with worked solutions', '五年级华文 阅读理解 第三单元 练习', 'Ratio', 'Volume of cubes and cuboids', 'WA1', 'Percentage', 'Angles', 'Averages', 'Rate'];
  const pdf = await lab.pdf(1);
  await Promise.all(Array.from({ length: 24 }, (_, i) => lab.worksheet(kid, { id: 'w' + i, name: names[i % 10] + (i > 9 ? ' ' + i : ''), pdf, subject: i % 3 ? 'math' : 'science', body: KEYED, pageCount: 1 + i % 9, extra: { topic: ['Fractions', 'Heat', 'Ratio and proportion'][i % 3], school: i % 4 ? '' : 'Methodist Girls\u2019 School (Primary)', score: { correct: i % 9, attempted: i % 2 ? 9 : 0 }, cover: i % 2 ? cover : '' } })));
  await setPaper(lab, { pdf }); await setPaper(lab, { pdf, name: 'Set maths paper', subject: 'math' });
}
export async function homeOnEveryScreen(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }); await shelfFull(lab, kid);
  for (const size of ['ipad', 'ipadWide', 'phone', 'smallPhone', 'laptop']) {
    const page = await lab.page({ user: kid, size }); lab.note(size, 'Inter loaded', await realFont(page)); await lab.wait(700); await lab.shot(page, size + '-top');
    lab.ok(size + ': nothing runs off the side', !(await lab.sideways(page)).length, await lab.sideways(page));
    lab.ok(size + ': the header fits', await page.evaluate(() => { const h = document.querySelector('#app > header'); return h.scrollWidth <= h.clientWidth + 1; }), await page.evaluate(() => { const h = document.querySelector('#app > header'); return [h.scrollWidth, h.clientWidth, ...[...h.children].filter(n => n.checkVisibility()).map(n => (n.id || n.className) + ' ' + Math.round(n.getBoundingClientRect().left) + '..' + Math.round(n.getBoundingClientRect().right))]; }));
    lab.note('from the top to My worksheets', await page.evaluate(() => Math.round(document.getElementById('uploadBtn').getBoundingClientRect().top)), 'px');
    await page.evaluate(() => document.getElementById('uploadBtn').scrollIntoView({ block: 'start' })); await page.mouse.wheel(0, -90); await lab.wait(700); await lab.shot(page, size + '-shelves'); clean(lab, page); await page.context().close();
  }
}
homeOnEveryScreen.limit = 200000;
export async function shelfWheel(lab) {
  const kid = await lab.student(); await shelfFull(lab, kid); const page = await lab.page({ user: kid, size: 'laptop' }); await realFont(page); await page.evaluate(() => document.getElementById('shelfBar').scrollIntoView({ block: 'start' })); await lab.wait(500);
  const row = page.locator('.shelf').nth(1); const before = await row.locator('.shelfRow').evaluate(r => r.scrollLeft); for (let i = 0; i < 3; i++) await row.locator('.shelfBtn').nth(1).click(); await lab.wait(900); lab.ok('› moves along the shelf', await row.locator('.shelfRow').evaluate(r => r.scrollLeft) > before + 100); await lab.shot(page, 'shelf-moved');
  for (let i = 0; i < 30; i++) await row.locator('.shelfBtn').nth(1).click({ delay: 0 }); await lab.wait(1200); lab.ok('the last card can be reached and pressed', await row.locator('.shelfItem').last().evaluate(c => { const r = c.getBoundingClientRect(), p = c.parentElement.getBoundingClientRect(); return r.right <= p.right + 2; })); await lab.shot(page, 'shelf-end');
  await page.selectOption('#shelfBar select', 'science'); await lab.wait(400); lab.ok('the subject filter', !/Mathematics/.test(await page.evaluate(() => [...document.querySelectorAll('#wsList .chip')].map(c => c.textContent).join())), ''); await page.reload(); await lab.signIn(page); await lab.wait(800); lab.note('after a reload the filter is', await page.evaluate(() => document.querySelector('#shelfBar select').value)); clean(lab, page);
}
export async function dialogs(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Paper', body: KEYED });
  for (const size of ['ipad', 'phone', 'laptop']) { const page = await lab.page({ user: kid, size }); await realFont(page); await page.click('#uploadBtn'); await lab.wait(400); await lab.shot(page, 'upload-' + size); lab.ok(size + ': the upload button is on screen', await page.evaluate(() => { const r = document.getElementById('upGo').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth && r.width > 40; })); lab.note('sideways', await lab.sideways(page)); await page.click('#upCancel'); await page.locator('.wsCard button', { hasText: 'Help level' }).first().click(); await lab.wait(300); if (size === 'phone') await lab.shot(page, 'help-level'); await page.locator('#gradeGrid .gradeOpt').last().click(); await page.click('#gradeSave'); await lab.wait(600); lab.note(await lab.text(page, '#toast')); clean(lab, page); await page.context().close(); }
}
