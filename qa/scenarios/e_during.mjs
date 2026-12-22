import { open, press, finished, seen, book, saved, clean, marks, four, row } from '../help.mjs';
/* While a paper is being marked the pupil types a question in 💬 Ask, scrolls the marks and presses 📊 My report. */
export async function askWhileMarking(lab) {
  marks(lab, p => four(p)); lab.ai.times.chatToken = 30; const { page } = await open(lab, { pages: 6 });
  await press(page); await lab.wait(300); await page.evaluate(() => openBuddy('chat')); await page.click('#chatInput'); const text = 'Why do we divide here and not multiply? I am not sure about it.';
  await page.keyboard.type(text, { delay: 70 }); const got = await page.evaluate(() => ({ v: document.getElementById('chatInput').value, focus: document.activeElement?.id, running: marking.running })); lab.note(got); await lab.shot(page, 'typing-in-ask-while-marking');
  lab.ok('every letter typed in Ask is still there', got.v === text, got); await finished(lab, page); clean(lab, page);
}
export async function pressAndScrollWhileMarking(lab) {
  marks(lab, p => four(p)); lab.ai.times.chatToken = 40; const { page } = await open(lab, { pages: 8 });
  await press(page); await lab.until(page, () => marking.items.length >= 7, null, 20000);
  await page.evaluate(() => { document.getElementById('buddyBody').scrollTop = 0; }); let opened = 0;
  for (let i = 0; i < 5; i++) { const b = await page.locator('.markTools .btnPrimary').boundingBox(); await page.mouse.move(b.x + 20, b.y + 10); await page.mouse.down(); await lab.wait(110); await page.mouse.up(); await lab.wait(120); if (await page.evaluate(() => document.getElementById('reportModal').classList.contains('open'))) { opened++; if (opened === 1) await lab.shot(page, 'report-mid-run'); await page.click('#repClose'); } }
  const run = await page.evaluate(() => marking.running); lab.note('still running', run); lab.ok('📊 My report opens every time it is pressed (5 presses of 110 ms)', opened === 5, opened + ' of 5');
  await page.evaluate(() => { document.getElementById('buddyBody').scrollTop = 1500; }); await lab.wait(50); const y = []; for (let i = 0; i < 8; i++) { y.push(await page.evaluate(() => [document.getElementById('buddyBody').scrollTop, document.querySelector('.ansCard:nth-child(4)')?.getBoundingClientRect().top | 0])); await lab.wait(200); }
  lab.note('scroll', y, 'running', await page.evaluate(() => marking.running)); lab.ok('the marks stay where they were scrolled', Math.max(...y.map(v => v[0])) - Math.min(...y.map(v => v[0])) < 5, y); await finished(lab, page); clean(lab, page);
}
export async function markAhead(lab) {
  marks(lab, async p => { if (p === 1) await lab.wait(3000); return four(p); }); const { kid, page } = await open(lab, { pages: 3 });
  await page.evaluate(() => scrollToPage(2)); await lab.until(page, () => _premark.busy && _premark.num === 1, null, 9000); await press(page); await press(page).catch(() => {}); lab.note(await seen(page));
  lab.ok('ends', await finished(lab, page)); lab.ok('page 1 asked once', lab.asked.filter(a => a.p === 1).length === 1, lab.asked); const s = await seen(page); lab.ok('12 questions, 3 mistakes', s.items.length === 12 && (await book(lab, kid)).length === 3, s); clean(lab, page);
}
export async function markAsIGo(lab) {
  lab.release = 'published'; marks(lab, p => four(p)); const { kid, id, page } = await open(lab, { pages: 4, inkOn: [1, 2] }); await lab.wait(600);
  await lab.shot(page, 'published-marking'); await page.locator('label:has(#cmToggle), #cmToggle').first().click(); lab.note(await lab.text(page, '#cmStatus'));
  await page.evaluate(() => scrollToPage(2)); lab.ok('page 1 checked', await lab.until(page, () => /Page 1 checked/.test(document.getElementById('cmStatus').textContent), null, 20000), await lab.text(page, '#cmStatus')); await lab.shot(page, 'cm-page1');
  await page.evaluate(() => scrollToPage(3)); await lab.until(page, () => /Page 2 checked/.test(document.getElementById('cmStatus').textContent), null, 20000);
  lab.ok('nothing filed or saved', !(await book(lab, kid)).length && !(await seen(page)).items.length); await page.click('#cmReview'); await lab.wait(700); await lab.shot(page, 'cm-review'); lab.note('layers', await page.locator('.cmLayer').count());
  await lab.write(page, 2, [[80, 420], [200, 425], [300, 420]]); await lab.wait(500); lab.ok('a new stroke takes page 2’s feedback off', (await page.locator('.cmLayer').count()) === 1, await lab.text(page, '#cmStatus'));
  await page.evaluate(() => scrollToPage(3)); await lab.wait(700); await press(page); await lab.wait(200); lab.note('mid', await lab.text(page, '#cmStatus')); lab.ok('ends', await finished(lab, page)); await lab.wait(500); const s = await seen(page); lab.note(s, 'asks', lab.asked.map(a => a.p)); await lab.shot(page, 'cm-after-batch');
  lab.ok('16 questions once', s.items.length === 16); lab.ok('4 mistakes', (await book(lab, kid)).length === 4); lab.ok('no provisional layers left', (await page.locator('.cmLayer').count()) === 0);
  await page.click('#backBtn'); await lab.wait(1000); lab.ok('off after leaving', !(await page.evaluate(() => ContinuousMarking.enabled))); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await lab.wait(400); await lab.shot(page, 'cm-reopened'); clean(lab, page);
}
