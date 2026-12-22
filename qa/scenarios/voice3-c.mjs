/* Round 3: leaving, coming back, the panel, the help level, Mark as I go. */
import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, noErrors, openCalls, held, settled } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
const card = page => page.evaluate(() => document.getElementById('liveStatus').textContent);
const boths = async (lab, f) => { for (const r of ['classic', 'published']) await f(r); };
const seenText = page => page.evaluate(() => [...document.querySelectorAll('#toast.show,#liveFloat,#liveSubs,#buddyFab,#liveStatus,[role=status]')].filter(n => n.checkVisibility() && (() => { const r = n.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; })()).map(n => (n.id || n.className) + ': ' + n.innerText.trim()).filter(t => !/: $/.test(t)));
const last = lab => JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1)?.body.input || '').replace(/data:image[^"\\]+/g, '(picture)').replace(/\\+"/g, '"');

// On a phone and an upright iPad the panel stands over the page. The child closes it to write.
export async function closingThePanel(lab) {
  await boths(lab, async release => { for (const size of ['phone', 'ipad']) {
    const { page } = await begin(lab, { release, size, extra: { touch: true } }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1'); await lab.wait(300); await lab.shot(page, 'panel-' + release + '-' + size);
    await page.click('#buddyClose'); await lab.wait(1200); const seen = await seenText(page), phase = await page.evaluate(() => liveTutor.phase); await lab.shot(page, 'closed-' + release + '-' + size);
    lab.ok(release + ' ' + size + ': closing the panel to write either keeps the lesson or says it has ended', phase === 'live' || seen.some(t => /end|off/i.test(t)), { phase, seen }); noErrors(lab, page); await page.context().close();
  } });
}
export async function theHintTool(lab) {
  await boths(lab, async release => { const { page } = await begin(lab, { release }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1');
    await page.click('.bTab[data-bpane="hints"]'); await lab.wait(900); const seen = await seenText(page), phase = await page.evaluate(() => liveTutor.phase); await lab.shot(page, 'hints-' + release); lab.ok(release + ': a look at Hints either keeps the lesson or says it has ended', phase === 'live' || seen.some(t => /end|off/i.test(t)), { phase, seen });
    await page.click('.bTab[data-bpane="live"]'); lab.note(release + ' back on Live', await status(page)); await go(lab, page); lab.ok(release + ': started again, one paid call', openCalls(lab) === 1); await page.click('#liveEndBtn'); await idle(lab, page); noErrors(lab, page); await page.context().close(); });
}
/* The Wi-Fi goes for ten seconds, then for two minutes. */
export async function theWifi(lab) {
  const net = (page, s) => page.evaluate(x => { const pc = liveTutor.pc; if (!pc) return; Object.defineProperty(pc, 'connectionState', { configurable: true, get: () => x }); pc.onconnectionstatechange && pc.onconnectionstatechange(); }, s);
  await boths(lab, async release => { const { page } = await begin(lab, { release }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1');
    await page.context().setOffline(true); await net(page, 'disconnected'); await lab.wait(400); const a = await card(page); await fresh(lab); const t = Date.now(); await lab.voice.ask(' Is question 2 right'); await lab.wait(5500); const b = await card(page), h = said(lab, t); await lab.shot(page, 'wifi-' + release);
    lab.ok(release + ': while it is off the card says so, whatever else is going on', /reconnect|interrupted/i.test(a) && /reconnect|interrupted/i.test(b), [a, b]); await page.context().setOffline(false); await net(page, 'connected'); await lab.wait(500); await quiet(lab, page);
    lab.ok(release + ': ten seconds without Wi-Fi does not end the lesson', await page.evaluate(() => liveTutor.phase === 'live'), await status(page)); lab.note(release + ': heard meanwhile', h); const back = await ask(lab, page, ' Is question 2 right'); lab.ok(release + ': …and the next question is answered', back === LINE, back);
    await page.context().setOffline(true); await net(page, 'disconnected'); await idle(lab, page, 13000); const gone = await status(page); lab.ok(release + ': two minutes without ends it and says why', /idle/.test(gone) && /connection/i.test(gone), gone); await page.click('#liveStartBtn'); await lab.wait(500); lab.note(release + ': Start while still off', await status(page));
    await page.context().setOffline(false); await lab.wait(2500); lab.ok(release + ': and it starts again', await go(lab, page), await status(page)); lab.ok(release + ': one paid call', openCalls(lab) === 1, openCalls(lab)); await page.click('#liveEndBtn'); await idle(lab, page); await settled(lab, release, page); noErrors(lab, page); await page.context().close(); });
}
theWifi.limit = 240000;
/* Every help level: the pencil, the box, and what the tutor is told it may say. */
export async function theFourLevels(lab) {
  for (const [guidance, pencil] of [['nudge', false], ['concepts', false], ['method', true], ['answer', true]]) {
    const kid = await lab.student(), id = await lab.worksheet(kid, { guidance }); const { page } = await begin(lab, { user: kid, id }); reply(lab, '[[work p1 200,120 | 3 groups = 72 | 1 group = 24]] ' + LINE); await ask(lab, page, ' Tell me the answer to question 1');
    lab.ok(guidance + ': working that runs to the answer is written only at the top level', await page.evaluate(() => !!document.querySelector('g[data-work]')) === (guidance === 'answer')); reply(lab, '[[work p1 200,120 | 3 groups = 72 | 1 group = ?]] ' + LINE); await ask(lab, page, ' How do I do question 1');
    lab.ok(guidance + ': working that stops short', await page.evaluate(() => !!document.querySelector('g[data-work]')) === pencil); const s = JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body); lab.note(guidance, 'may give', /You may give a worked answer/.test(s), 'and never', /Never give the final answer/.test(s), 'stops at', /STOPS AT[^.]{0,40}/.exec(s)?.[0]);
    noErrors(lab, page); await page.context().close();
  }
}
/* A page with one question ready beforehand, and a child on another. */
export async function anotherHintForTheSameQuestion(lab) {
  const old = lab.ai.responses; lab.ai.responses = body => body.text?.format?.name === 'teaching_pack' ? JSON.stringify({ questions: [{ label: '1', summary: 'Beads in three groups.', responses: [{ level: 'nudge', kind: 'hint', text: 'In question one, find the 72 beads first.', when: 'Starting' }] }] }) : old(body);
  await boths(lab, async release => { const { page } = await begin(lab, { release }); await lab.until(page, () => /ready/i.test(document.getElementById('livePreparation').textContent), null, 12000); await ask(lab, page, ' Question 3'); await lab.voice.say('Look at the beads.'); const out = await ask(lab, page, ' Give me another hint'); lab.note(release, 'pack', await page.evaluate(() => ({ st: document.getElementById('livePreparation').textContent, route: fastTutorState.timing && fastTutorState.timing.route })), 'asked an AI', lab.ai.log.slice(-2).map(x => x.kind + ':' + (x.body.text?.format?.name || ''))); lab.ok(release + ': another hint is about question 3, not the only one that was ready', !/question one/i.test(out), out); noErrors(lab, page); await page.context().close(); });
}
/* A line that is too long for the note is not cut through a number. */
export async function aLongLine(lab) {
  const { page } = await begin(lab); reply(lab, '[[work p1 200,120 | Total = 125 + 125 + 125 + 125 + 1250 | 1 part = ?]] ' + LINE); await ask(lab, page, ' How do I do question 1'); const t = await page.evaluate(() => document.querySelector('g[data-work] text')?.textContent); await lab.shot(page, 'longline'); lab.ok('no number is cut in half', !t || /1250$|…$/.test(t), t); noErrors(lab, page);
}
/* The page they are on is the page that is looked at. */
export async function changesPage(lab) {
  await boths(lab, async release => { const { page } = await begin(lab, { release }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1'); await lab.voice.say('Look at the beads.');
    await page.evaluate(() => { const a = document.getElementById('viewerArea'); a.scrollTop += pages[1].wrap.getBoundingClientRect().top - a.getBoundingClientRect().top; }); await lab.wait(400); await ask(lab, page, ' What about this one'); lab.ok(release + ': the tutor is shown page 2', /"attachedPages":\[2\]/.test(last(lab)), /"attachedPages":[^,]*/.exec(last(lab))?.[0]);
    const work = '[[work p2 200,120 | 7 groups = 168 | 1 group = ?]] '; reply(lab, work + LINE); await ask(lab, page, ' And how do I write it'); await lab.voice.say('Look at the beads.'); await ask(lab, page, ' Say that again'); lab.ok(release + ': "say that again" writes it again too', await page.evaluate(() => tutorWork && tutorWork.page === 2 && !!document.querySelector('g[data-work]'))); noErrors(lab, page); await page.context().close(); });
}
/* The owner's Mark as I go, with a lesson running over it. */
export async function markAsIGoInALesson(lab) {
  lab.release = 'owner'; const boss = await lab.teacher(), id = await lab.worksheet(boss, { pageCount: 3 }); const page = await lab.page({ user: boss, size: 'ipadWide' }); await lab.openWs(page, id); lab.ok('the owner has the new look', await page.evaluate(() => studyUpdated()));
  await page.evaluate(() => openBuddy('marking')); await page.locator('#cmToggle').check({ force: true }); await lab.write(page, 1, [[60, 150], [200, 160], [320, 155]]); await page.evaluate(() => openBuddy('live')); lab.ok('the lesson starts', await go(lab, page), await status(page)); reply(lab, LINE);
  const t = Date.now(); await fresh(lab); await lab.voice.ask(' Is question 1 right'); await page.evaluate(() => { const a = document.getElementById('viewerArea'); a.scrollTop += pages[1].wrap.getBoundingClientRect().top - a.getBoundingClientRect().top; });
  await saidBy(lab, t); lab.ok('the tutor answers while page 1 is checked', words(said(lab, t)).length > 0); await quiet(lab, page); lab.ok('page 1 is checked', await lab.until(page, () => document.querySelectorAll('.cmPin').length > 0, null, 20000), await page.evaluate(() => document.getElementById('cmStatus').textContent)); await lab.shot(page, 'cm-page2');
  lab.ok('the lesson is still on', await page.evaluate(() => liveTutor.phase === 'live')); await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); await lab.wait(500); await lab.shot(page, 'cm-page1');
  reply(lab, '[[work p1 160,500 | 3 groups = 72 | 1 group = ?]] ' + LINE); await ask(lab, page, ' Why is it wrong'); await lab.shot(page, 'cm-note'); await lab.write(page, 1, [[60, 200], [200, 210]]); await lab.wait(600); lab.ok('writing again takes the old ticks away', await page.evaluate(() => !document.querySelectorAll('.cmPin').length)); lab.note(await page.evaluate(() => document.getElementById('cmStatus').textContent));
  await page.click('#liveEndBtn'); await idle(lab, page); lab.ok('nothing left open', openCalls(lab) === 0); noErrors(lab, page);
}
markAsIGoInALesson.limit = 200000;
/* The iPad is locked: while it thinks, and while it connects. */
export async function locked(lab) {
  const hide = page => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
  await boths(lab, async release => { const { page } = await begin(lab, { release }); lab.ai.times.respFirst = 4000; await fresh(lab); await lab.voice.ask(' Is question 1 right'); await lab.wait(500); await hide(page); await idle(lab, page); lab.ok(release + ': locked while it thinks: it says why', /put away/.test(await status(page)), await status(page)); await settled(lab, release, page);
    lab.ai.times.respFirst = 300; await page.locator('#liveStartBtn').click(); await lab.wait(120); await hide(page); await idle(lab, page); await settled(lab, release + ' locked while it connects', page); lab.ok(release + ': and it starts again', await go(lab, page), await status(page)); lab.ok(release + ': one paid call', openCalls(lab) === 1); await page.click('#liveEndBtn'); await idle(lab, page); await settled(lab, release + ' at the end', page); noErrors(lab, page); await page.context().close(); });
}
closingThePanel.limit = 200000; theFourLevels.limit = 200000; locked.limit = 200000;
