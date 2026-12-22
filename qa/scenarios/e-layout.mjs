import { setup, tab, tapPaper, askHint, hintDone, withWork, at, keyboard, gate, HINT, CHAT, toastText, clean, waitFor } from '../h.mjs';
const quiet = page => page.evaluate(() => document.getElementById('toast').classList.remove('show'));
/* The ✍️ "Next step" chip stands on the panel's own buttons. */
export async function stepChipCoversButtons(lab) {
  for (const size of ['ipadWide', 'laptop', 'ipad', 'phone']) {
    lab.ai.worked = false; const { page } = await setup(lab, { size }); withWork(lab);
    if (size === 'phone') await tapHintPhone(lab, page); else await askHint(lab, page); await hintDone(lab, page); await page.evaluate(() => mthClose()); await quiet(page); await lab.wait(400);
    const hint = await at(page, '#buddyFoot .btnPrimary'); await tab(page, 'chat'); await lab.wait(300);
    const send = await at(page, '#buddyFoot .chatRow .iconBtn'), mic = await at(page, '#chatMicBtn'); await lab.shot(page, 'chip-' + size);
    const chip = await at(page, '#workStep'), foot = await at(page, '#buddyFoot'), cut = await at(page, '#chatSnipBtn');
    lab.ok(size + ': the "Next step" chip does not lie over the buttons at the foot of the panel', chip.box[3] <= foot.box[1] + 2 || chip.box[2] <= foot.box[0], { chip: chip.box, foot: foot.box });
    lab.ok(size + ': ✂️ 🎤 ➤ and 💡 can all be pressed', send.free && mic.free && cut.free && hint.free, { send, mic, cut, hint }); clean(lab, page); await page.context().close();
  }
}
stepChipCoversButtons.limit = 240000;
async function tapHintPhone(lab, page) { await page.evaluate(() => { setTool('hint'); if (!document.getElementById('buddy').classList.contains('closed')) closeBuddy(); }); await tapPaper(lab, page, 1, 200, 110); }
/* Is the hint the pupil just asked for on the screen when it lands? */
export async function newHintOnScreen(lab) {
  for (const size of ['laptop', 'ipadWide', 'ipad', 'phone']) {
    const { page } = await setup(lab, { size });
    await page.evaluate(() => setMthPref(false));
    for (const y of [110, 260, 410]) { if (size === 'phone') { await page.evaluate(() => { setTool('hint'); closeBuddy(); }); await tapPaper(lab, page, 1, 200, y); } else await askHint(lab, page, 1, 200, y); await hintDone(lab, page, y === 110 ? 1 : y === 260 ? 2 : 3); }
    await quiet(page); await lab.wait(900); await lab.shot(page, 'third-hint-' + size);
    const r = await page.evaluate(() => { const c = [...document.querySelectorAll('.hintCard')].at(-1).querySelector('.rungText').getBoundingClientRect(), b = document.getElementById('buddyBody').getBoundingClientRect(); return { hint: [Math.round(c.top), Math.round(c.bottom)], panel: [Math.round(b.top), Math.round(b.bottom)] }; });
    lab.ok(size + ': the newest hint is on the screen when it lands', r.hint[0] >= r.panel[0] && r.hint[1] <= r.panel[1] + 2, r); clean(lab, page); await page.context().close();
  }
}
newHintOnScreen.limit = 240000;
/* On a phone the panel covers the page; the button tells the pupil to tap a question that is under it. */
export async function phoneTapQuestion(lab) {
  const { page } = await setup(lab, { size: 'phone' }); await page.click('#buddyFab'); await lab.wait(300); await page.click('#buddyFoot .btnPrimary'); await lab.wait(400);
  const seen = await page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), b = document.getElementById('buddy'), t = b.classList.contains('closed') ? v.bottom : b.getBoundingClientRect().top; return { page: Math.round(t - v.top), of: Math.round(v.height) }; });
  lab.ok('phone: the page can be seen after "Tap the question you are stuck on"', seen.page > seen.of * .5, seen); await lab.shot(page, 'phone-told-to-tap'); clean(lab, page);
}
/* Keyboard up on an iPad / phone: can the box being typed in be seen? */
export async function keyboardCoversPads(lab) {
  for (const [size, kb] of [['ipadWide', 400], ['ipad', 380], ['phone', 330]]) for (const subject of ['math', 'science']) {
    const { page } = await setup(lab, { size, sheets: [{ subject }] });
    if (size === 'phone') await tapHintPhone(lab, page); else await askHint(lab, page); await hintDone(lab, page); await lab.until(page, () => mthPad.open || kwQuiz.open);
    await quiet(page); await keyboard(page, kb); await lab.wait(300);
    const r = await page.evaluate(k => { const n = document.querySelector('#mthPad .mthLine, #kwQuiz .kwqBlank'), b = n.getBoundingClientRect(); return { line: [Math.round(b.top), Math.round(b.bottom)], keyboardFrom: innerHeight - k }; }, kb);
    await page.evaluate(k => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:' + k + 'px;background:#9aa3b5;z-index:9999;font:20px sans-serif;padding:20px'; d.textContent = '(the on-screen keyboard)'; document.body.append(d); }, kb); await lab.shot(page, 'keyboard-' + size + '-' + subject);
    lab.ok(size + ' ' + subject + ': the box being typed in is above the keyboard', r.line[1] <= r.keyboardFrom, r); await page.context().close();
  }
}
keyboardCoversPads.limit = 240000;
export async function padCoversOpenButton(lab) {
  const { page } = await setup(lab, { size: 'ipad' }); await askHint(lab, page); await hintDone(lab, page); await quiet(page); await lab.wait(300); await page.click('#buddyClose'); await lab.wait(300);
  const b = await at(page, '#buddyFab'); await lab.shot(page, 'pad-over-open-button'); lab.ok('iPad upright: "Open control panel" can be pressed with the maths pad open', b.free, b); clean(lab, page);
}
export async function longChat(lab) {
  const old = Array.from({ length: 40 }, (_, i) => ({ who: i % 2 ? 'buddy' : 'me', text: 'message ' + (i + 1) + ' ' + 'words '.repeat(20) }));
  const { page } = await setup(lab, { sheets: [{ body: { chat: old } }] }); await tab(page, 'chat'); await lab.wait(500);
  const r = () => page.evaluate(() => { const c = document.getElementById('chatThread').lastChild.getBoundingClientRect(), b = document.getElementById('buddyBody').getBoundingClientRect(); return { last: Math.round(c.bottom), panel: Math.round(b.bottom), top: document.getElementById('buddyBody').scrollTop }; });
  let s = await r(); await lab.shot(page, 'long-chat-opened'); lab.ok('opening Ask shows the latest message', s.last <= s.panel + 40, s);
  lab.ai.log = []; await page.fill('#chatInput', 'UNIQUE-Q'); await page.click('#chatInput'); await page.keyboard.press('Enter'); await lab.until(page, () => !chat.at(-1).pending); s = await r(); lab.ok('after asking, the reply is in view', s.last <= s.panel + 40, s);
  const said = lab.ai.log.find(l => CHAT(l.body.messages?.[0]?.content || '')).body.messages[1].content.map(c => c.text || '').join('\n'); lab.ok('the question is sent to the tutor once', said.split('UNIQUE-Q').length === 2, said.split('\n').slice(-4));
  await tab(page, 'hints'); await tab(page, 'chat'); await lab.wait(300); s = await r(); lab.ok('back on Ask, the latest message is still in view', s.last <= s.panel + 40, s); clean(lab, page);
}
export async function caretPlace(lab) {
  const { page } = await setup(lab); await tab(page, 'chat'); lab.ai.times.chatToken = 120; await page.fill('#chatInput', 'hello'); await page.click('#chatInput'); await page.keyboard.press('Enter');
  await lab.until(page, () => document.querySelector('.bubble.writing')?.textContent.length > 30); const c = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.bubble.writing'), '::after'); return { position: s.position, left: s.left, top: s.top }; });
  const b = await page.evaluate(() => { const r = document.querySelector('.bubble.writing').getBoundingClientRect(); return { x: r.left - 40, y: r.top - 20, width: r.width + 50, height: 120 }; }); await lab.shot(page, 'caret', { clip: b, quality: 90 });
  lab.ok('the writing caret follows the words', c.position === 'static', c); await lab.until(page, () => !chat[1].pending); clean(lab, page);
}
export async function penAfterHint(lab) {
  const { page } = await setup(lab); await askHint(lab, page); await hintDone(lab, page); await page.evaluate(() => mthClose());
  lab.note('tool after a hint', await page.evaluate(() => tool)); await tapPaper(lab, page, 1, 250, 400); await lab.wait(400); lab.note('hints after touching the paper again', await page.evaluate(() => hints.length)); await hintDone(lab, page, 1); clean(lab, page);
}
export async function snipEdges(lab) {
  const { page } = await setup(lab); await page.click('#snipBtn'); await page.mouse.click(300, 400); await lab.wait(150); lab.note('tap says', await lab.text(page, '.snipTip'));
  await page.keyboard.press('Escape'); lab.ok('Escape ends it', !(await page.locator('.snipVeil').count()));
  await page.click('#snipBtn'); await page.mouse.move(900, 300); await page.mouse.down(); await page.mouse.move(1100, 500, { steps: 5 }); await page.mouse.up(); await lab.wait(300); lab.note('box over the panel only', await toastText(page));
  await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = pages[1].wrap.offsetTop - 250; }); await lab.wait(500); await page.click('#snipBtn'); await page.mouse.move(100, 280); await page.mouse.down(); await page.mouse.move(700, 700, { steps: 5 }); await page.mouse.up(); await lab.until(page, () => chatSnip); lab.note('two pages', await page.evaluate(() => chatSnip && { label: chatSnip.label, text: chatSnip.text })); await lab.shot(page, 'snip-two-pages');
  await page.click('.snipChip button'); lab.ok('✕ takes the part off', !(await page.evaluate(() => chatSnip))); clean(lab, page);
}
export async function modelOnPage(lab) {
  const { page } = await setup(lab); const real = lab.ai.chat;
  lab.ai.chat = async (b, e) => b.messages[0].content.includes('Draw the BAR MODEL') ? JSON.stringify({ why: 'Beads in 3 equal groups', bars: [{ label: 'Group A', segments: [{ text: '35', units: 1, ask: true }, { text: '24', units: 2, unknown: true }] }], total: '72 beads', note: 'Find one part.' }) : real(b, e);
  await askHint(lab, page); await hintDone(lab, page); await page.click('#mthPad >> text=Draw a model'); await lab.until(page, () => mthPad.mode === 'model'); await quiet(page); await lab.shot(page, 'model-pad');
  lab.ok('the unknown is hidden', !/24/.test(JSON.stringify(await page.evaluate(() => mthPad.model))));
  await page.click('text=Put it on my page'); await tapPaper(lab, page, 1, 60, 200); await lab.wait(300); await lab.shot(page, 'model-on-page');
  const t = await page.evaluate(() => annotations.map(a => a.text).filter(Boolean)); lab.note('written on the page before any label was tried', t); lab.note('tool', await page.evaluate(() => tool)); await page.click('#undoBtn').catch(() => {}); lab.note('after undo', await page.evaluate(() => annotations.length)); clean(lab, page);
}
export async function offlineAsk(lab) {
  const { page } = await setup(lab); await tab(page, 'chat'); lab.offlineFns.add('*'); const t = Date.now(); await page.fill('#chatInput', 'hello'); await page.click('#chatInput'); await page.keyboard.press('Enter');
  await lab.until(page, () => chat.length === 2 && !chat[1].pending, null, 60000); lab.note('no server at all, after ' + (Date.now() - t) + ' ms', await page.evaluate(() => chat[1]?.text)); lab.offlineFns.clear();
  await page.fill('#chatInput', 'again'); await page.click('#chatInput'); await page.keyboard.press('Enter'); await lab.until(page, () => chat.length === 4 && !chat[3].pending, null, 30000); lab.note('back online', await page.evaluate(() => chat[3]?.text)); clean(lab, page);
}
export async function newLook(lab) {
  lab.release = 'published'; const { page } = await setup(lab); withWork(lab); await askHint(lab, page); await hintDone(lab, page); await quiet(page); await lab.wait(400); await lab.shot(page, 'new-look-hint'); await page.evaluate(() => mthClose()); await tab(page, 'chat'); await lab.wait(200); await lab.shot(page, 'new-look-ask'); lab.note('send', await at(page, '#buddyFoot .chatRow .iconBtn')); clean(lab, page);
}

export async function practiseAgainMidHint(lab) {
  const { page } = await setup(lab); const g = gate(lab, HINT); page.on('dialog', d => d.accept()); await askHint(lab, page); await waitFor(lab, () => g.waiting);
  await tab(page, 'marking'); await page.click('text=Practise again'); await lab.wait(800); g.free(); await lab.wait(2000); await lab.shot(page, 'practise-again-late-hint');
  const s = await page.evaluate(() => ({ hints: hints.length, pad: mthPad.open, point: tutorPoints.length })); lab.ok('after ↻ Practise again nothing from the old hint appears', !s.hints && !s.pad && !s.point, s); clean(lab, page);
}
