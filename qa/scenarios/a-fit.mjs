/* Does each answer fit the question just asked and the page just shown? */
import { begin, ask, said, words, quiet, fresh, noErrors, saidBy } from '../live-help.mjs';
import { sheet, packFor } from '../r5-talk-kit.mjs';
const req = lab => JSON.parse(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body.input[0].content[0].text);
const fulls = lab => lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).length;
/* Hints prepared for questions 1 to 4; a fresh look answers with `fresh`. */
function prepared(lab, freshText) { const old = lab.ai.responses; lab.ai.responses = b => b.text?.format?.name === 'teaching_pack' ? JSON.stringify(packFor(b.input[0].content[0].text.includes('"page":1') ? [1, 2, 3, 4] : [5, 6, 7, 8])) : b.text?.format ? old(b) : freshText(JSON.parse(b.input[0].content[0].text)); lab.ai.decide = q => q.choices.find(c => c.value === 'FRESH')?.value || q.choices[0].value; }
async function open(lab, release, size = 'ipadWide', extra = {}, fresh) { if (fresh) prepared(lab, fresh); await lab.teacher(); const kid = await lab.student({ name: 'Aisha Rahman', level: 'P5' }), id = await sheet(lab, kid, 'tall'), r = await begin(lab, { release, size, user: kid, id, extra }); r.sent = []; r.page.on('request', q => { if (/studyBuddyTeach/.test(q.url()) && q.method() === 'POST') { const b = JSON.parse(q.postData() || '{}'); if (b.action === 'reply') r.sent.push({ q: b.message, questionId: b.questionId, after: !!b.afterResponseId, forceFresh: b.forceFresh, preparedOnly: b.preparedOnly, pack: !!b.cacheKey }); } }); return r; }
const ready = (lab, page) => lab.until(page, () => /Hints are ready/.test(document.getElementById('livePreparation').textContent), null, 15000);
/* "Now the pens one." Then "What should I do next?" */
export async function theNextStepOfTheOtherQuestion(lab) {
  for (const release of ['classic', 'published']) {
    const { page, sent } = await open(lab, release, 'ipadWide', {}, () => '[[focus p1 | 2 | Mrs Lim bought 6 pens and 4 files for $26]] Suppose the files cost the same as the pens. What would change in the bill?'); lab.ok('(hints are ready)', await ready(lab, page));
    const say = async t => { const out = await ask(lab, page, t); lab.note(release + ' ▸ ' + t + ' → ' + out); if (out) await lab.voice.say(' ' + out); await lab.wait(700); return out; };
    lab.ok(release + ': (question 1 is helped with)', /Question 1, step 1/.test(await say(' Give me a hint for question one'))); lab.ok(release + ': (then the pens question, freshly)', /files cost the same/.test(await say(' Now help me with the one about pens and files')));
    lab.note('state', await page.evaluate(() => ({ snap: !!fastTutorState.lastSnapshot, same: fastTutorState.lastSnapshot && fastTutorState.lastSnapshot.binding === fastTutorBinding(worksheetContextPages({ max: LIVE_CONTEXT_MAX, dominant: LIVE_CONTEXT_DOMINANT })), refs: fastTutorReferencesReady(), routes: fastTutorState.timings.map(t => t.route), timing: fastTutorState.timing.route, pages: worksheetContextPages({ max: 2, dominant: 0.7 }).length })), 'packs', (await lab.db.collectionGroup('teachingPacks').get()).docs.map(d => [d.id.slice(-3), d.data().questions.map(q => q.label).join()]));
    const out = await say(' What should I do next'); lab.ok(release + ': "what should I do next" is about the pens, not about question 1', !/Question 1/.test(out), out); lab.note('requests', sent); noErrors(lab, page); await lab.shot(page, 'other-' + release); await page.context().close();
  }
}
/* She cuts in, as the card says she may. The tutor's last word and her first ones overlap. */
export async function cuttingIn(lab) {
  for (const release of ['classic', 'published']) for (const late of [false, true]) {
    const { page, sent } = await open(lab, release, 'ipadWide', {}, d => 'A fresh look at: ' + d.studentRequest + '. What would you write first here?'); await ready(lab, page); await fresh(lab);
    const at = (type, delta, a, b) => { const ms = Date.now() - lab.voice.calls.at(-1).at; return lab.voice.send({ type: 'session.' + type + '_transcript.delta', delta, start_ms: ms + a, end_ms: ms + b }); }, ask1 = await ask(lab, page, ' Give me a hint for question one'); await at('output', ' Question 1, step 1 of the prepared hints', 0, 1200); await lab.wait(1300);
    const t = Date.now(), n = fulls(lab); await at('input', ' Can we do question two', 0, 900); if (late) await at('output', ' for you', 300, 700); await lab.wait(900); await at('input', ' how do I start', 0, 700); await lab.wait(700);
    await lab.voice.send({ type: 'session.delegation.created', delegation: { id: 'cut' + t, target: 'client' } }); await quiet(lab, page); await saidBy(lab, t, 1, 5000); const out = words(said(lab, t)); lab.note(release + (late ? ', overlapping' : ', one after the other') + ' → ' + out, fulls(lab) > n ? 'asked: ' + req(lab).studentRequest : 'prepared', 'number the page has: ' + await page.evaluate(() => liveTutor.about));
    lab.ok(release + (late ? ': she cuts in, and it is still question 2' : ': (without the overlap it is question 2)'), /Question 2|question two/i.test(out), out); lab.note('requests', sent); noErrors(lab, page); await page.context().close();
  }
}
/* On a phone the panel lies over the page. The tutor must be shown the page she sees, not the one behind the panel. */
export async function thePageBehindThePanel(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await open(lab, release, 'phone', { touch: true }, () => 'What would you do first with these numbers here?');
    for (const y of [0.42, 0.63]) {
      await page.evaluate(f => { tutorMarksClear(); mthClose(); const a = document.getElementById('viewerArea'), r = pages[0].wrap.getBoundingClientRect(); a.scrollTop += r.top + r.height * f - a.getBoundingClientRect().top - 12; }, y); await lab.wait(400);
      const sees = await page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), c = {}; for (let Y = v.top + 2; Y < innerHeight; Y += 6) for (let X = 20; X < innerWidth - 20; X += 20) { const h = document.elementFromPoint(X, Y), p = h && pages.find(q => q.wrap.contains(h)); if (p) c[p.num] = (c[p.num] || 0) + 1; } return c; });
      await ask(lab, page, ' Is this one a division question'); const d = req(lab), first = Object.entries(sees).sort((a, b) => b[1] - a[1])[0]?.[0]; lab.note(release + ' question at ' + y + ' of page 1. On her screen, by page: ', sees, 'the tutor was given pages', d.attachedPages); if (y === 0.7) await lab.shot(page, 'behind-' + release);
      lab.ok(release + ', ' + y * 100 + '% down page 1: the tutor is shown the page she sees, first', String(d.attachedPages[0]) === first, { sees, given: d.attachedPages });
    }
    noErrors(lab, page); await page.context().close();
  }
}
/* A hint is on the screen; then she opens Live and asks what it means. */
export async function whatDoesTheHintMean(lab) {
  const { page } = await begin(lab, { start: false, id: undefined, ...(await (async () => { const kid = await lab.student({ level: 'P6' }); return { user: kid, id: await sheet(lab, kid, 'science') }; })()) }); const old = lab.ai.chat;
  lab.ai.chat = (b, e) => /who is stuck on ONE/.test(String(b.messages[0].content)) ? JSON.stringify({ question: 'A puddle of water became smaller. Explain why.', number: '1', rungs: [{ key: 'nudge', text: 'Think about where the marigold water goes.', keywords: [] }, { key: 'concepts', text: 'It is a change of state.', keywords: [] }], point: null, work: null }) : /ONE short fill/.test(String(b.messages[0].content)) ? '{"concept":"","sentence":"","blanks":[]}' : /^You are Chung GPT, a friendly/.test(String(b.messages[0].content)) ? 'Imagine a tulip kettle that boils dry.' : old(b, e);
  const { askHint, hintDone, tab } = await import('../help-lab.mjs'); await askHint(lab, page, 1, 200, 120); await hintDone(lab, page); lab.ok('(the hint is there)', await page.evaluate(() => /marigold/.test(document.getElementById('buddyBody').innerText)));
  await tab(page, 'chat'); await page.fill('#chatInput', 'what do you mean by goes'); await page.keyboard.press('Enter'); await lab.until(page, () => chat.length && !chat.at(-1).pending); await tab(page, 'live'); const { go } = await import('../live-help.mjs'); lab.ok('(the lesson starts)', await go(lab, page));
  await ask(lab, page, ' I do not understand the hint you gave me'); const d = JSON.stringify(req(lab)); lab.ok('the tutor knows the hint she means', /marigold/.test(d), d.slice(-900)); lab.ok('and what was said in Ask', /tulip/.test(d)); noErrors(lab, page);
}
theNextStepOfTheOtherQuestion.limit = cuttingIn.limit = thePageBehindThePanel.limit = 200000;

/* A lesson that was cut by a look at Hints, or by a call: Start, and "carry on". */
export async function carryingOn(lab) {
  const { page } = await open(lab, 'classic', 'ipadWide', {}, () => 'Suppose the files cost the same as the marigold pens. What changes?'); await ask(lab, page, ' help me with the pens and files'); await lab.voice.say(' Suppose the files cost the same as the marigold pens. What changes?'); await lab.wait(300);
  const { tab } = await import('../help-lab.mjs'), { go } = await import('../live-help.mjs'); await tab(page, 'hints'); await lab.until(page, () => liveTutor.phase === 'idle'); await tab(page, 'live'); await go(lab, page); await ask(lab, page, ' ok carry on'); const d = JSON.stringify(req(lab)); lab.ok('the tutor remembers the lesson of a minute ago', /marigold/.test(d.slice(d.indexOf('recentConversation'))), d.slice(d.indexOf('recentConversation'), d.indexOf('recentConversation') + 300)); noErrors(lab, page);
}
