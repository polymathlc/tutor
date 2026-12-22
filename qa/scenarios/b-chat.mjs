import { setup, tab, tapPaper, askHint, hintDone, gate, waitFor, HINT, CHAT, toastText, saved, clean } from '../h.mjs';
const send = async (page, t) => { await page.fill('#chatInput', t); await page.keyboard.press('Enter'); };
const typeIn = async (page, t) => { await page.click('#chatInput'); await page.fill('#chatInput', t); };

export async function chatHappy(lab) {
  const { page, ids } = await setup(lab); await tab(page, 'chat'); await lab.shot(page, 'ask-empty');
  const said = 'Look at 3/4 of 72: \\frac{3}{4} \\times 72, **think** <script>window.hacked=1</script><img src=x onerror="window.hacked=1"> 蒸发 is evaporation.\n1. Share\n2. Count ' + 'a long line of teaching words '.repeat(30);
  const real = lab.ai.chat; lab.ai.times.chatToken = 25; lab.ai.chat = (b, e) => CHAT(b.messages[0].content) ? said : real(b, e);
  await typeIn(page, '蒸发 means what? <b>hi</b>'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  lab.ok('words show while they are written', await lab.until(page, () => { const b = document.querySelector('.bubble.writing'); return b && b.textContent.length > 40; })); await lab.shot(page, 'ask-streaming');
  await typeIn(page, 'second question typed while waiting'); await page.keyboard.press('Enter'); await lab.wait(150);
  lab.ok('a question sent while the tutor is still answering is not thrown away', await page.inputValue('#chatInput') === 'second question typed while waiting' || await page.evaluate(() => chat.some(m => /second question/.test(m.text))), { box: await page.inputValue('#chatInput'), toast: await toastText(page), chat: await page.evaluate(() => chat.length) });
  await lab.shot(page, 'ask-busy-lost');
  lab.ok('reply finishes', await lab.until(page, () => chat.length === 2 && !chat[1].pending)); await lab.wait(300); await lab.shot(page, 'ask-done');
  lab.ok('nothing in a reply runs', !(await page.evaluate(() => window.hacked)));
  await lab.wait(3500); await page.reload(); await lab.wait(3000); await lab.signIn(page); await lab.until(page, () => worksheets.length); await lab.openWs(page, ids[0]); await tab(page, 'chat');
  lab.ok('the chat is there after a reload', await page.evaluate(() => chat.length) === 2); clean(lab, page);
}
/* The reply fails after the pupil has moved to another worksheet. */
export async function failedReplyLandsOnOtherWorksheet(lab) {
  const old = [{ who: 'me', text: 'old question on B' }, { who: 'buddy', text: 'OLD ANSWER ON B' }];
  const { page, ids } = await setup(lab, { sheets: [{ name: 'Paper A' }, { name: 'Paper B', body: { chat: old } }] });
  await tab(page, 'chat'); const g = gate(lab, CHAT); lab.ai.gemini = () => { throw lab.ai.fail(500); };
  await send(page, 'question on A'); await waitFor(lab, () => g.waiting);
  await page.click('#backBtn'); await lab.wait(600); await lab.openWs(page, ids[1]); await tab(page, 'chat'); await lab.wait(300); await lab.shot(page, 'B-before');
  lab.ai.chat = () => { throw lab.ai.fail(500, {}); };
  g.free(lab.ai.fail(500, {})); await lab.until(page, () => chat.some(m => /did not go through/.test(m.text)), null, 15000); await lab.wait(300); await lab.shot(page, 'B-after-failure');
  const c = await page.evaluate(() => chat.map(m => m.text));
  lab.ok("Paper B's own chat is untouched", c.length === 2 && c[1] === 'OLD ANSWER ON B', c);
  await lab.wait(4000); const s = await saved(lab, ids[1]); lab.ok('and so is the saved copy', s.chat.length === 2 && s.chat[1].text === 'OLD ANSWER ON B', s.chat); clean(lab, page);
}
export async function allEnginesFail(lab) {
  const { page } = await setup(lab); await tab(page, 'chat');
  lab.ai.chat = () => { throw lab.ai.fail(429, { error: { code: 'insufficient_quota', message: 'quota' } }); }; lab.ai.gemini = () => { throw lab.ai.fail(429); };
  await send(page, 'What is division?'); await lab.until(page, () => chat.length === 2 && !chat[1].pending, null, 20000); await lab.wait(200); await lab.shot(page, 'ask-all-failed');
  const t = await page.evaluate(() => chat[1].text); lab.note('told', t);
  lab.ok('a pupil is not shown vendor names and billing words', !/ChatGPT|Gemini|Kimi|quota|credit|API/i.test(t), t);
  await askHint(lab, page); await lab.until(page, () => !hints.length && !aiBusy, null, 20000); await lab.wait(100); await lab.shot(page, 'hint-all-failed'); lab.note('hint toast', await toastText(page));
  clean(lab, page);
}
export async function brokenHintReply(lab) {
  const { page } = await setup(lab); const real = lab.ai.chat;
  for (const r of ['Sorry, I cannot do that.', '{"question":"Q","number":"1","rungs":[]}', '{"question":"How many beads are in each group?","number":"1","rungs":[{"key":"nudge","text":"Look at the tot']) {
    lab.ai.chat = (b, e) => HINT(b.messages[0].content) ? r : real(b, e);
    await askHint(lab, page); await lab.until(page, () => aiBusy); await lab.until(page, () => !aiBusy, null, 20000); const t = await toastText(page); lab.note(r.slice(0, 40), t, await page.evaluate(() => hints.map(h => h.rungs))); lab.ok('told in plain words', !/JSON|token/i.test(t), t);
  } clean(lab, page);
}
export async function draftSurvives(lab) {
  const { page } = await setup(lab, { engine: 'chromium' }); await tab(page, 'chat');
  await typeIn(page, 'Why do we'); await tab(page, 'hints'); await tab(page, 'chat');
  lab.ok('a half-typed question is there after looking at Hints', await page.inputValue('#chatInput') === 'Why do we', await page.inputValue('#chatInput'));
  await typeIn(page, 'Why do we divide'); await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(1200); await lab.shot(page, 'recording'); await page.click('#voiceStopBtn');
  await lab.until(page, () => /Seventy/.test(document.getElementById('chatInput').value)); const v = await page.inputValue('#chatInput'); await lab.shot(page, 'spoken-into-ask');
  lab.ok('what is spoken is added to what was typed', /^Why do we divide .*Seventy/.test(v), v);
  await typeIn(page, 'What does this mean'); await page.click('#chatSnipBtn'); await lab.wait(200); await lab.shot(page, 'snip-veil');
  const a = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return { x: r.left + r.width * .1, y: Math.max(r.top, document.getElementById('viewerArea').getBoundingClientRect().top) + 40, w: r.width * .6 }; });
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x + a.w, a.y + 160, { steps: 8 }); await page.mouse.up();
  lab.ok('the boxed part is waiting', await lab.until(page, () => chatSnip)); await lab.wait(300); await lab.shot(page, 'snip-chip');
  lab.ok('a typed question survives boxing a part', await page.inputValue('#chatInput') === 'What does this mean', await page.inputValue('#chatInput'));
  await page.locator('#buddyFoot .chatRow .iconBtn').last().click(); lab.ok('sent with the part', await lab.until(page, () => chat.length === 2 && !chat[1].pending)); await lab.wait(200); await lab.shot(page, 'snip-asked');
  const req = lab.ai.log.filter(l => l.kind === 'chat').at(-1).body; lab.note('snip request', JSON.stringify(req.messages[1].content.map(c => c.text || 'IMG')).slice(0, 700)); clean(lab, page);
}
export async function chineseEnter(lab) {
  const { page } = await setup(lab, { engine: 'chromium', sheets: [{ subject: 'chinese', level: '', name: '华文练习' }] }); await tab(page, 'chat'); await page.click('#chatInput');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'zhengfa', selectionStart: 7, selectionEnd: 7 }); await lab.wait(100);
  // the Enter that picks the word out of the pinyin list
  const r = await page.evaluate(() => { const t = document.getElementById('chatInput'); const e = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true }); t.dispatchEvent(e); return { prevented: e.defaultPrevented, chat: chat.map(m => m.text) }; });
  await lab.shot(page, 'ime-enter'); lab.ok('Enter that only picks a Chinese word does not send', !r.chat.length, r); await lab.wait(1500); clean(lab, page);
}
export async function lockedLevelTold(lab) {
  const { page, ids } = await setup(lab, { sheets: [{ guidance: 'nudge', extra: { guidanceLocked: true, assignmentId: 'as1', setBy: 'Mr Chung' } }], open: false });
  await lab.db.collection('tutorAssignments').doc('as1').set({ active: true, name: 'Division practice', level: 'P5', subject: 'math', guidance: 'nudge', guidanceLocked: true, createdAt: lab.Timestamp.now(), storagePath: 'x', pageCount: 2, setBy: 'Mr Chung' });
  await page.evaluate(() => loadAssignments()); await lab.openWs(page, ids[0]); lab.note('locked', await page.evaluate(() => wsMeta.guidanceLocked));
  await askHint(lab, page); await hintDone(lab, page); await page.evaluate(() => mthClose()); await lab.shot(page, 'locked-by-teacher');
  await tab(page, 'chat'); await send(page, 'just tell me the answer'); await lab.until(page, () => chat.length === 2 && !chat[1].pending);
  const sys = lab.ai.log.filter(l => l.kind === 'chat' && CHAT(l.body.messages[0].content)).at(-1).body.messages[0].content;
  lab.ok('the ceiling is in the chat instructions', /STOPS AT "A NUDGE"/.test(sys));
  lab.ok('a pupil is not told to change a level only the teacher can change', !/they can change that on the worksheet card/.test(sys), sys.slice(sys.indexOf('THE HELP LEVEL'), sys.indexOf('THE HELP LEVEL') + 600)); clean(lab, page);
}
/* Recording on one worksheet, then moving to another. */
export async function recordingFollowsToOtherWorksheet(lab) {
  const { page, ids } = await setup(lab, { engine: 'chromium', sheets: [{ name: 'Paper A' }, { name: 'Paper B' }] });
  await page.click('#speakToolBtn'); await tapPaper(lab, page, 1, 200, 200); await lab.until(page, () => voice.on); await lab.wait(500); await lab.shot(page, 'speak-recording');
  await page.click('#backBtn'); await lab.wait(1200); await lab.shot(page, 'home-while-recording');
  const home = await page.evaluate(() => ({ on: voice.on, live: !!voice.stream && voice.stream.getTracks().some(t => t.readyState === 'live'), bar: document.getElementById('voiceBar').checkVisibility() }));
  lab.ok('leaving the worksheet turns the microphone off', !home.on, home);
  await lab.openWs(page, ids[1]); await lab.shot(page, 'B-while-recording');
  if (await page.locator('#voiceStopBtn').isVisible()) { await page.click('#voiceStopBtn'); await lab.wait(2500); await lab.shot(page, 'B-spoken-answer'); }
  const n = await page.evaluate(() => annotations.map(a => a.text)); lab.ok('an answer spoken on Paper A is not written on Paper B', !n.length, n); clean(lab, page);
}
export async function micRefused(lab) {
  const { page } = await setup(lab, { init: "navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', window.__micErr || 'NotAllowedError'))" });
  await tab(page, 'chat'); await page.click('#chatMicBtn'); await lab.wait(300); lab.note('refused', await toastText(page)); await lab.shot(page, 'mic-refused');
  await page.evaluate(() => { window.__micErr = 'NotFoundError'; }); await page.click('#chatMicBtn'); await lab.wait(300); lab.note('none', await toastText(page)); clean(lab, page);
}
export async function silentAndFailedRecording(lab) {
  const { page } = await setup(lab, { engine: 'chromium' }); await tab(page, 'chat');
  for (const [name, fn] of [['silence', () => ''], ['fails', () => { throw lab.ai.fail(500); }]]) { lab.ai.gemini = fn; await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(300); await page.click('#voiceStopBtn'); await lab.until(page, () => !voice.busy); lab.note(name, await toastText(page), await page.evaluate(() => document.getElementById('chatMicBtn').disabled)); }
  await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await page.click('#voiceCancelBtn'); await lab.wait(300); lab.note('thrown away', await toastText(page), await page.evaluate(() => [voice.on, voice.busy, !!voice.stream])); clean(lab, page);
}
export async function recordingAfterSignOut(lab) {
  const { page } = await setup(lab, { engine: 'chromium' }); await tab(page, 'chat'); await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(300);
  await page.click('#signOutBtn'); await lab.until(page, () => !currentUser); await lab.wait(800); const v = await page.evaluate(() => ({ on: voice.on, live: !!voice.stream && voice.stream.getTracks().some(t => t.readyState === 'live') })); await lab.shot(page, 'signed-out-recording');
  lab.ok('signing out turns the microphone off', !v.on && !v.live, v); clean(lab, page);
}
