/* What the walk through the screens showed, one check each. */
import { crowd } from '../r3-look.mjs';
import { prep } from '../r3-prep.mjs';
import { mistake, btn } from '../practice-help.mjs';
import { free, box } from '../look-kit.mjs';
const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
/* A phone held sideways: every answer to "What should Chung GPT mark?" can be reached and pressed. */
export async function theMarkQuestionOnASidewaysPhone(lab) {
  const kid = await crowd(lab, { mistakes: 0, papers: 1 }), set = await lab.page({ user: kid, size: 'laptop' }); await prep(lab, set); await set.context().close();
  for (const release of ['classic', 'published']) for (const size of [[844, 390], [667, 375], [932, 430]]) {
    lab.release = release; const page = await lab.page({ user: kid, size, engine: 'webkit' }); await lab.openWs(page, 'ws0'); await page.evaluate(() => { openBuddy('marking'); }); await page.click('#buddyFoot .footRow .btnPrimary'); await lab.wait(300); await page.mouse.move(size[0] - 120, size[1] - 40); await page.mouse.wheel(0, 300).catch(() => {}); await lab.wait(250); await lab.shot(page, 'markq-' + release + size[0]);
    const bad = []; for (const t of ['Mark remaining', 'Remark all', 'Cancel']) { const b = page.locator('#buddyFoot button', { hasText: t }).first(); const r = await b.evaluate(n => { const r = n.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { ok: !!h && n.contains(h) && r.bottom <= innerHeight + 2, r: [r.top, r.bottom].map(Math.round), H: innerHeight }; }); if (!r.ok) bad.push([t, r]); }
    lab.ok(release + ' ' + size[0] + ': both answers and Cancel are on the screen', !bad.length, bad); quiet(lab, page); await page.context().close();
  }
}
/* The big buttons of a topic say their whole name on a phone. */
export async function theTopicButtonsFitThePhone(lab) {
  const kid = await lab.student({ name: 'Ana Lim', level: 'P6' }); for (let i = 0; i < 4; i++) await mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), subject: 'science', level: 'P6', docId: '', topic: i < 2 ? 'Cycles in Plants and Animals (Reproduction)' : 'Interaction of Forces (Frictional, Gravitational and Elastic Spring Force)' });
  for (const [size, engine] of [['phone', 'webkit'], ['ipad', 'webkit'], ['laptop', 'chromium']]) {
    const page = await lab.page({ user: kid, size, engine }); await page.evaluate(() => document.getElementById('mistakesBtn').click()); await lab.until(page, () => document.querySelectorAll('#lotHost .lot-card').length >= 2); const n = await page.locator('#lotHost .lot-card').count(), bad = [];
    for (let i = 0; i < n; i++) { await page.locator('#lotHost .lot-card').nth(i).locator('.lot-open').click(); await lab.wait(450); bad.push(...await page.evaluate(() => [...document.querySelectorAll('.lot-sheetActs .lot-btn')].map(b => { const g = document.createRange(); g.selectNodeContents(b); const t = g.getBoundingClientRect(), s = b.closest('.lot-sheet').getBoundingClientRect(); return [b.textContent, Math.round(t.right), Math.round(s.right)]; }).filter(x => x[1] > x[2] - 4))); await lab.shot(page, 'topic-' + size + i); await page.keyboard.press('Escape'); await lab.wait(200); }
    lab.ok(size + ': every word of the buttons is in the window', !bad.length, bad); quiet(lab, page); await page.context().close();
  }
}
/* The next question opens at its top, whatever was scrolled to in the last one. */
export async function theNextQuestionOpensAtItsTop(lab) {
  const kid = await lab.student({ name: 'Ana Lim' }), long = 'Mei Ling had 3/5 as many stickers as Muhammad Danish. After Muhammad Danish gave 48 stickers to his sister and Mei Ling bought another 250 stickers from the shop near her school, they had the same number of stickers. How many stickers did Mei Ling have at first? '; const fig = '<svg width=640 height=760><rect x=10 y=10 width=600 height=700 fill=none stroke=black /></svg>';
  for (let i = 0; i < 3; i++) await mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i, question: 'START' + i + ' ' + long + (i === 1 ? long : ''), ...(i === 2 ? { type: 'mcq', options: [1, 2, 3, 4].map(k => ({ label: String(k), text: 'Heat is lost from the warm water vapour to the cooler surface of the glass, answer ' + k })), option: '2', answer: '(2)' } : {}), pic: '<b>START' + i + '</b><br>' + fig, tall: true });
  for (const [size, engine] of [['phone', 'webkit'], [[844, 390], 'webkit'], ['ipadWide', 'webkit'], ['laptop', 'chromium']]) {
    const page = await lab.page({ user: kid, size, engine }); await page.click('#mistakesBtn'); await lab.until(page, () => mistakes.length === 3); await page.evaluate(() => pracStart(mistakes.map(m => m.id))); await lab.wait(900); const seen = []; const look = async n => seen.push([n, await page.evaluate(() => { const b = document.getElementById('pracBody'); return [Math.round(b.scrollTop), Math.round(b.scrollHeight - b.clientHeight), document.activeElement.tagName]; })]);
    await look('first'); await lab.shot(page, 'prac1-' + size); for (const n of ['second', 'third']) { await page.locator('#pracFoot button', { hasText: 'Show me the answer' }).click(); await lab.wait(300); await page.evaluate(() => { const b = document.getElementById('pracBody'); b.scrollTop = b.scrollHeight; }); await lab.wait(100); await page.locator('#pracFoot button', { hasText: /Next/ }).click(); await lab.wait(900); await look(n); await lab.shot(page, 'prac-' + n + '-' + size); }
    lab.ok(size + ': each question opens at its beginning', seen.every(s => s[1][0] < 60), seen); quiet(lab, page); await page.context().close();
  }
}
theNextQuestionOpensAtItsTop.limit = 200000; theMarkQuestionOnASidewaysPhone.limit = 240000;

/* The drawing tools leave room for the question, on a phone held sideways. */
export async function theDrawingToolsLeaveRoomForTheQuestion(lab) {
  const kid = await lab.student({ name: 'Ana Lim' }); await mistake(lab, kid.uid, { id: 'm0', question: 'Look at the figure.', pic: '<b>1.</b> Look at the figure.<svg width=300 height=160><rect x=10 y=10 width=200 height=120 fill=none stroke=black /></svg>' });
  for (const size of [[844, 390], [667, 375], [932, 430]]) { const page = await lab.page({ user: kid, size, engine: 'webkit' }); await page.click('#mistakesBtn'); await lab.until(page, () => mistakes.length === 1); await page.evaluate(() => pracStart(['m0'])); await lab.wait(900); await page.evaluate(() => { const b = document.getElementById('pracBody'), i = b.querySelector('img.pracShot, .pdPic img, img'); b.scrollTop += i.getBoundingClientRect().top - b.getBoundingClientRect().top - 60; }); await lab.wait(150); const r = await page.evaluate(() => { const b = document.getElementById('pracBody').getBoundingClientRect(), t = document.querySelector('#pracBody .pdBar').getBoundingClientRect(); return { window: Math.round(b.height), tools: Math.round(t.height), left: Math.round(b.bottom - Math.max(b.top, t.bottom)) }; }); await lab.shot(page, 'tools-' + size[0]); lab.ok(size[0] + ': at least half of the window is question', r.left >= r.window / 2, r); quiet(lab, page); await page.context().close(); }
}
