/* The live lesson, round 5: each answer fits the question just asked, the page just shown and what was said before. */
import { ask, go, quiet, fresh, noErrors, saidBy, said, words } from '../live-help.mjs';
import { askHint, hintDone, tab } from '../help-lab.mjs';
import { lesson, prepared, ready, given, PENS } from '../talk-help.mjs';

/* "Now the pens one." Then "What should I do next?": the next step of the pens, not of the question before. */
export async function theNextStepOfTheQuestionInHand(lab) {
  prepared(lab, () => '[[focus p1 | 2 | ' + PENS + ']] Suppose the files cost the same as the pens. What would change in the bill?');
  const { page } = await lesson(lab, 'tall'); lab.ok('(hints are ready)', await ready(lab, page));
  lab.ok('(question 1 is helped with)', /Question 1, step 1/.test(await ask(lab, page, ' Give me a hint for question one'))); await lab.wait(300);
  lab.ok('(then the pens, named by its words)', /files cost the same/.test(await ask(lab, page, ' Now help me with the one about pens and files'))); await lab.wait(300);
  const next = await ask(lab, page, ' What should I do next'); lab.ok('"What should I do next?" goes on with the pens', next && !/Question 1/.test(next), next); noErrors(lab, page);
}
/* She cuts in, and the tutor's last word arrives in the middle of her sentence. */
export async function herSentenceIsKeptWhole(lab) {
  for (const release of ['classic', 'published']) {
    prepared(lab, d => 'A fresh look at: ' + d.studentRequest + '. What would you write first here?'); const { page } = await lesson(lab, 'tall', { release }); await ready(lab, page); await fresh(lab);
    const at = (who, delta, a, b) => { const ms = Date.now() - lab.voice.calls.at(-1).at; return lab.voice.send({ type: 'session.' + who + '_transcript.delta', delta, start_ms: ms + a, end_ms: ms + b }); };
    await ask(lab, page, ' Give me a hint for question one'); await at('output', ' Question 1, step 1 of the prepared hints', 0, 1200); await lab.wait(1300);
    const t = Date.now(); await at('input', ' Can we do question two', 0, 900); await at('output', ' MARIGOLD', 300, 700); await lab.wait(900); await at('input', ' how do I start', 0, 700); await lab.wait(500);
    lab.ok(release + ': her sentence is one, and the tutor’s words are one', await page.evaluate(() => { const p = liveConversationParts().slice(-2); return /hints MARIGOLD$/.test(p[0].text) && /question two how do I start$/.test(p[1].text); }), await page.evaluate(() => liveConversationParts()));
    await lab.voice.send({ type: 'session.delegation.created', delegation: { id: 'cut' + t, target: 'client' } }); await quiet(lab, page); await saidBy(lab, t, 1, 5000); const out = words(said(lab, t)); lab.ok(release + ': she is answered about question 2', /question (?:2|two)/i.test(out), out);
    await lab.voice.say(' Think of the pens.'); lab.ok(release + ': the subtitle is the new answer alone', await lab.until(page, () => liveSubs.text && !/MARIGOLD/.test(liveSubs.text), null, 3000), await page.evaluate(() => liveSubs.text)); noErrors(lab, page); await page.context().close();
  }
}
/* On a phone the panel lies over the page: the tutor is shown the page she sees, by voice and in Ask. */
export async function thePageAboveThePhonesPanel(lab) {
  prepared(lab, () => 'What would you do first with these numbers here?'); const { page } = await lesson(lab, 'tall', { size: 'phone', extra: { touch: true } });
  for (const f of [0.42, 0.63]) { await page.evaluate(y => { tutorMarksClear(); mthClose(); const a = document.getElementById('viewerArea'), r = pages[0].wrap.getBoundingClientRect(); a.scrollTop += r.top + r.height * y - a.getBoundingClientRect().top - 12; }, f); await lab.wait(300); await ask(lab, page, ' Is this one a division question'); lab.ok(f * 100 + '% down page 1, the tutor is shown page 1 first', given(lab).attachedPages[0] === 1, given(lab).attachedPages); }
  await tab(page, 'chat'); await page.fill('#chatInput', 'what is this about'); await page.keyboard.press('Enter'); await lab.until(page, () => chat.length && !chat.at(-1).pending); const s = JSON.stringify(lab.ai.log.filter(x => x.kind === 'chat').at(-1).body); lab.ok('Ask is shown page 1 first, and what is behind the panel after it', /in this order: 1(?:, \d)*\./.test(s), (/in this order: [^.]*/.exec(s) || [])[0]); noErrors(lab, page);
}
/* A hint and a question in Ask, then Live: "I don't understand the hint". And a lesson that was cut goes on. */
export async function whatWasSaidBefore(lab) {
  const old = lab.ai.chat; lab.ai.chat = (b, e) => { const s = String(b.messages[0].content); return /who is stuck on ONE/.test(s) ? JSON.stringify({ question: 'A puddle of water became smaller. Explain why.', number: '1', rungs: [{ key: 'nudge', text: 'Think about where the marigold water goes.', keywords: [] }, { key: 'concepts', text: 'It is a zinnia change of state.', keywords: [] }], point: null, work: null }) : /ONE short fill/.test(s) ? '{"concept":"","sentence":"","blanks":[]}' : /^You are Chung GPT, a friendly/.test(s) ? 'Imagine a tulip kettle that boils dry.' : old(b, e); };
  prepared(lab, () => 'Suppose the puddle were an orchid lake. What would the sun do to it?'); const { page } = await lesson(lab, 'science', { start: false });
  await askHint(lab, page, 1, 200, 120); await hintDone(lab, page); await tab(page, 'chat'); await page.fill('#chatInput', 'what do you mean by goes'); await page.keyboard.press('Enter'); await lab.until(page, () => chat.length && !chat.at(-1).pending); await tab(page, 'live'); lab.ok('(the lesson starts)', await go(lab, page));
  await ask(lab, page, ' I do not understand the hint you gave me'); let d = JSON.stringify(given(lab)); lab.ok('the tutor knows the hint', /marigold/.test(d)); lab.ok('…but not the step that was never opened', !/zinnia/.test(d)); lab.ok('…and what was said in Ask', /tulip/.test(d)); await lab.voice.say(' Suppose the puddle were an orchid lake. What would the sun do to it?'); await lab.wait(300);
  await tab(page, 'hints'); await lab.until(page, () => liveTutor.phase === 'idle'); await tab(page, 'live'); lab.ok('(another lesson starts)', await go(lab, page)); await ask(lab, page, ' ok let us go on with what we said'); d = JSON.stringify(given(lab).recentConversation); lab.ok('the lesson of a minute ago is remembered', /orchid/.test(d), d); lab.ok('…and is not shown as said in this one', await page.evaluate(() => !/orchid/.test(document.getElementById('liveTranscript').textContent))); noErrors(lab, page);
}
herSentenceIsKeptWhole.limit = 120000;
