import { paper, box, free, keyboardInit, keyboard, quiet } from '../look-kit.mjs';
const WORK = () => { tutorWork = { epoch: wsEpoch, page: 1, made: Date.now(), at: { x: 200, y: 300 }, lines: ['3 groups = 72', '1 group = 72 \u00f7 3', '1 group = 24'], step: 1 }; renderWorkStep(); };
const PAD = () => mthShow({ number: '1', ask: 'What would you do to find one group?', question: '3 equal groups contain 72 beads.' });
const over = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
/* The box being typed in is never behind the on-screen keyboard. */
export async function typingStaysAboveTheKeyboard(lab) {
  for (const [name, size, kb] of [['iPhone', [390, 844], 336], ['iPad sideways', [1180, 820], 420], ['iPad upright', [820, 1180], 380]]) {
    const { page } = await paper(lab, { size, init: keyboardInit }), hid = [];
    const look = async (what, open, sel, shut) => { await page.evaluate(open); await lab.until(page, s => document.querySelector(s), sel, 4000); await page.locator(sel).first().focus(); await keyboard(page, kb); const b = await box(page, sel); if (!b || b.b > size[1] - kb || b.t < 0) hid.push([what, b, 'seen ' + (size[1] - kb)]); const n = await page.evaluate(s => document.activeElement === document.querySelector(s), sel); if (!n) hid.push([what, 'lost the focus']); await keyboard(page, 0); await page.evaluate(shut); };
    await look('maths pad', PAD, '#mthPad .mthLine', () => mthClose());
    await look('maths pad over the panel', () => { openBuddy('hints'); mthShow({ number: '1', ask: 'Next?' }); }, '#mthPad .mthLine', () => mthClose());
    await look('keyword check', () => kwQuizShow({ concept: 'Sharing equally is division.', sentence: 'To share a total into equal groups we use [1].', blanks: [{ n: 1, answer: 'division', alt: [], clue: 'x' }], praise: 'Well done!' }, { number: '1' }), '#kwQuiz .kwqBlank', () => kwQuizClose());
    await look('Ask with the maths pad open', () => { openBuddy('chat'); mthShow({ number: '1', ask: 'Next?' }); }, '#chatInput', () => mthClose());
    await look('a window', () => { document.getElementById('uploadModal').classList.add('open'); }, '#upName', () => document.getElementById('uploadModal').classList.remove('open'));
    lab.ok(name + ': what is typed in stays above the keyboard, and keeps the focus', !hid.length, hid); quiet(lab, page); await page.context().close();
  }
}
typingStaysAboveTheKeyboard.limit = 100000;
/* The step chip, the working line, the subtitles and the panel's own buttons never lie on each other. */
export async function floatingBoxesKeepOutOfTheWay(lab) {
  for (const [name, size] of [['iPad sideways', [1180, 820]], ['laptop', [1366, 768]], ['iPad upright', [820, 1180]], ['phone', [390, 844]], ['small phone', [360, 640]]]) {
    const { page } = await paper(lab, { size }); await page.evaluate(() => openBuddy('chat')); await page.evaluate(WORK);
    const talk = () => page.evaluate(() => { const s = document.getElementById('liveSubs'); s.hidden = false; s.classList.add('on'); s.textContent = 'Three equal groups hold 72 beads altogether. What would you do to find one group?'; floatBoxLayout(); }); await talk(); await lab.wait(150);
    const seen = async () => ({ chip: await page.evaluate(() => getComputedStyle(document.getElementById('workStep')).visibility === 'visible') ? await box(page, '#workStep') : null, subs: await box(page, '#liveSubs'), pad: await box(page, '#mthPad'), foot: await box(page, '#buddyFoot') });
    let b = await seen(); const send = await free(page, '#buddyFoot .chatRow .iconBtn:last-child'), mic = await free(page, '#chatMicBtn');
    lab.ok(name + ': the chip is off the Ask row', !over(b.chip, b.foot) && send.free && mic.free, { b, send, mic }); lab.ok(name + ': the subtitles are off the chip', !over(b.subs, b.chip) && b.subs.t >= 0, b);
    await page.evaluate(PAD); await lab.wait(200); b = await seen();
    lab.ok(name + ': with the working line open nothing lies on anything', b.subs.t >= 0 && !over(b.chip, b.pad) && !over(b.subs, b.pad) && !over(b.subs, b.chip) && !over(b.pad, b.foot) && !over(b.chip, b.foot), b);
    await page.evaluate(() => closeBuddy()); await lab.wait(200); const open = await free(page, '#buddyFab'); lab.ok(name + ': Open control panel can be pressed', open.free, open);
    lab.ok(name + ': the working line can be used', (await free(page, '#mthPad .btnPrimary')).free, await free(page, '#mthPad .btnPrimary')); quiet(lab, page); await page.context().close();
  }
}
floatingBoxesKeepOutOfTheWay.limit = 100000;
/* A live lesson on a phone, with the working line up: the lesson can still be muted and ended. */
export async function aLiveLessonOnAPhoneCanBeEnded(lab) {
  const { page } = await paper(lab, { size: 'phone' }); await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn'); await lab.until(page, () => liveTutor.phase === 'live', null, 20000);
  await page.evaluate(PAD); await lab.wait(250); const m = await free(page, '#liveMuteBtn'), e = await free(page, '#liveEndBtn'), v = await box(page, '#viewerArea'), b = await box(page, '#buddy');
  lab.ok('Mute and End can be pressed', m.free && e.free, { m, e }); lab.ok('the page is still to be seen above', b.t - v.t > 100, { v, b });
  await page.click('#liveEndBtn'); lab.ok('and it ends', await lab.until(page, () => liveTutor.phase === 'idle')); quiet(lab, page);
}
/* A message uses the width of a phone, and stands clear of a window's buttons. */
export async function messagesAreReadable(lab) {
  const { page } = await paper(lab, { size: 'phone' }); await page.evaluate(() => { closeBuddy(); toast('Opened. This paper has 12 questions, and Chung GPT has read every one of them for you.', 9000); }); await lab.wait(300);
  const t = await box(page, '#toast'); lab.ok('a message is wide on a phone', t.w > 390 * .8 && t.l >= 8 && t.r <= 382, t);
  await page.evaluate(() => openPrintModal()); await lab.wait(100); const a = await box(page, '#toast'), f = await box(page, '#printModal .modalFoot'); lab.ok('over a window it leaves the buttons alone', !over(a, f), { a, f }); quiet(lab, page);
}
/* The reward card: at the top, under the tools, taps go through it, two are one, and it waits for a window to close. */
export async function rewardsStayOutOfTheWay(lab) {
  const { page } = await paper(lab, { size: 'phone' }); await page.evaluate(() => { document.getElementById('printModal').classList.add('open'); StudyAdventureUI.celebrate({ xp: 5, message: 'Your practice paid off!' }); StudyAdventureUI.celebrate({ xp: 10, message: 'Your practice paid off!' }); }); await lab.wait(200);
  lab.ok('not over a window', !(await page.locator('.adv-celebration').count())); await page.evaluate(() => { document.getElementById('printModal').classList.remove('open'); toast('Saved.', 9000); });
  lab.ok('then one card for both', await lab.until(page, () => document.querySelectorAll('.adv-celebration').length === 1 && /\+15 XP/.test(document.querySelector('.adv-celebration').textContent)));
  await lab.wait(500); const c = await box(page, '.adv-celebration'), t = await box(page, '#toast'); const bar = await box(page, '#wsTop'); lab.ok('it is under the tools, clear of the message', c.t >= bar.b && c.t < bar.b + 60 && !over(c, t), { c, t, bar });
  lab.ok('a tap goes through it', await page.evaluate(([x, y]) => !document.elementFromPoint(x, y).closest('.adv-celebration'), [(c.l + c.r) / 2, (c.t + c.b) / 2])); await page.click('.adv-toast-close'); lab.ok('✕ takes it away', !(await page.locator('.adv-celebration').count())); quiet(lab, page);
}
