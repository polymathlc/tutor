/* 💬 Ask, ✂ and 🎤: what is typed or said is never lost and never lands on another worksheet. */
import { setup, tab, tapPaper, askHint, gate, toastText, clean, down, sys, CHAT } from '../help-lab.mjs';
const send = async (page, t) => { await page.fill('#chatInput', t); await page.press('#chatInput', 'Enter'); }, box = page => page.inputValue('#chatInput'), answered = (lab, page, n) => lab.until(page, k => chat.length === k && !chat[k - 1].pending, n, 20000);

export async function aReplyThatFailsAfterLeaving(lab) {
  const { page, ids } = await setup(lab, { sheets: [{ name: 'Paper A' }, { name: 'Paper B', body: { chat: [{ who: 'me', text: 'old question' }, { who: 'buddy', text: 'OLD ANSWER' }] } }] });
  await tab(page, 'chat'); const g = gate(lab, CHAT); await send(page, 'question on A'); await g.held(); await lab.openWs(page, ids[1]); await tab(page, 'chat');
  lab.ok('the next worksheet’s Ask starts empty', await box(page) === ''); down(lab); g.free(lab.ai.fail(500, {})); await lab.until(page, () => !aiBusy, null, 15000); await lab.wait(300);
  const c = await page.evaluate(() => { const c = chat.map(m => m.text); setDirty(true); return c; }); await page.evaluate(() => performSave(true)); const kept = await lab.saved(ids[1]);
  lab.ok('its own conversation is untouched, on screen and saved', c.join() === 'old question,OLD ANSWER' && kept.body.chat.length === 2 && kept.body.chat[1].text === 'OLD ANSWER', { c, saved: kept.body.chat }); clean(lab, page);
}
export async function aTypedQuestionIsKept(lab) {
  const { page } = await setup(lab); await tab(page, 'chat'); const g = gate(lab, CHAT); await send(page, 'first'); await g.held(); await send(page, 'typed while waiting'); lab.ok('refused while a reply is coming, it stays in the box', await box(page) === 'typed while waiting', await box(page)); g.free(); await answered(lab, page, 2); lab.ok('…and when the reply lands', await box(page) === 'typed while waiting');
  await tab(page, 'hints'); await tab(page, 'chat'); lab.ok('…and after a look at another tab', await box(page) === 'typed while waiting');
  await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(500); await page.click('#voiceStopBtn'); lab.ok('spoken words are added to it', await lab.until(page, () => /^typed while waiting .*Seventy/.test(document.getElementById('chatInput').value)), await box(page));
  await page.click('#chatSnipBtn'); const a = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + r.width * .1, Math.max(r.top, document.getElementById('viewerArea').getBoundingClientRect().top) + 40, r.width * .6]; });
  await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(a[0] + a[2], a[1] + 160, { steps: 6 }); await page.mouse.up(); await lab.until(page, () => chatSnip); lab.ok('…and so does ✂', /^typed while waiting .*Seventy/.test(await box(page)), await box(page));
  await page.click('#buddyFoot .chatRow button[title="Send"]'); lab.ok('sent, the box is empty', await box(page) === '' && await answered(lab, page, 4)); clean(lab, page);
}
export async function typingWhileThePaperIsMarked(lab) {
  const { page } = await setup(lab); await lab.write(page, 1); await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await tab(page, 'chat'); await page.click('#chatInput');
  const words = 'please explain this question to me'; await page.keyboard.type(words, { delay: 60 }); const s = await page.evaluate(() => ({ box: document.getElementById('chatInput').value, on: document.activeElement.id, tool }));
  lab.ok('every letter lands in Ask, none on the tools', s.box === words && s.on === 'chatInput' && s.tool === 'pen', s); lab.ok('the marking still finishes', await lab.until(page, () => !marking.running && marking.items.length === 8, null, 40000));
  await tab(page, 'marking'); lab.ok('and its button is back', /Mark it again/.test(await lab.text(page, '#buddyFoot') || '')); clean(lab, page);
}
export async function theQuestionThatIsSent(lab) {
  const old = Array.from({ length: 24 }, (_, i) => ({ who: i % 2 ? 'buddy' : 'me', text: 'message ' + i + ' ' + 'words '.repeat(20) }));
  const { page } = await setup(lab, { sheets: [{ guidance: 'nudge', body: { chat: old } }] }); await page.evaluate(() => { wsMeta.guidanceLocked = true; }); await tab(page, 'chat');
  lab.ok('Ask opens at the newest message', await page.evaluate(() => { const l = document.getElementById('chatThread').lastChild.getBoundingClientRect(), b = document.getElementById('buddyBody').getBoundingClientRect(); return l.bottom <= b.bottom + 24 && l.bottom > b.top; }));
  const ime = await page.evaluate(() => { const t = document.getElementById('chatInput'); t.value = 'zhengfa'; t.dispatchEvent(new Event('input')); t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true })); return chat.length; }); lab.ok('the Enter that picks a Chinese word does not send', ime === 24 && await box(page) === 'zhengfa');
  lab.ai.times.chatToken = 40; await send(page, 'UNIQUE-QUESTION'); await lab.until(page, () => document.querySelector('.bubble.writing')); lab.ok('the writing caret follows the words', await page.evaluate(() => getComputedStyle(document.querySelector('.bubble.writing'), '::after').position) === 'static'); await answered(lab, page, 26);
  const b = lab.ai.log.filter(l => l.kind === 'chat' && CHAT(sys(l.body))).at(-1).body, said = b.messages[1].content.map(c => c.text || '').join('\n');
  lab.ok('the question goes in once, with what came before it', said.split('UNIQUE-QUESTION').length === 2 && /message 23/.test(said)); lab.ok('a locked level is the teacher’s to change', /only Mr Chung can change/.test(sys(b)) && !/they can change that/.test(sys(b))); clean(lab, page);
}
export async function everyAiFails(lab) {
  const { page, ids } = await setup(lab); down(lab); await tab(page, 'chat'); await send(page, 'What is division?'); await answered(lab, page, 2); const bad = /ChatGPT|Gemini|Kimi|quota|credit|API|JSON|token|route/i, t = await page.evaluate(() => chat[1].text);
  await page.evaluate(() => performSave(true)); lab.ok('a pupil reads a plain sentence, and that is what is saved', !bad.test(t) && /try again/i.test(t) && !bad.test((await lab.saved(ids[0])).body.chat[1].text), t);
  await askHint(lab, page); await lab.until(page, () => !aiBusy && !hints.length); const h = await toastText(page); lab.ok('…for a hint as well', !!h && !bad.test(h), h); clean(lab, page);
}
export async function theMicrophone(lab) {
  const { page, ids } = await setup(lab, { sheets: [{ name: 'Paper A' }, { name: 'Paper B' }] }), off = () => lab.until(page, () => !voice.on && !(voice.stream && voice.stream.getTracks().some(t => t.readyState === 'live')), null, 3000);
  const speak = async () => { await page.click('#speakToolBtn'); await tapPaper(lab, page, 1, 200, 200); await lab.until(page, () => voice.on); await lab.wait(300); };
  await speak(); await page.click('#backBtn'); lab.ok('leaving the worksheet turns it off', await off());
  await lab.openWs(page, ids[0]); await speak(); const real = lab.ai.gemini; let go; const wait = new Promise(r => { go = r; }); lab.ai.gemini = async q => { if (/transcri/i.test(q.text)) await wait; return real(q); };
  await page.click('#voiceStopBtn'); await lab.openWs(page, ids[1]); go(); await lab.until(page, () => !voice.busy); lab.ok('words said on one worksheet are not written on the next', await page.evaluate(() => !annotations.length));
  await speak(); await page.click('#signOutBtn'); await lab.until(page, () => !currentUser); lab.ok('signing out turns it off', await off()); clean(lab, page);
}
