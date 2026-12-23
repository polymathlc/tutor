/* Help of every kind beside each other: the level that moves, the box put away, the marks, the card that waits, whose answer it is. */
import { evening, startLive, answered } from '../mixed-help.mjs';
import { clean, ask, pb } from '../class-help.mjs';
import { askHint, hintDone, tab, HINT, MODEL, WORK } from '../help-lab.mjs';
import { reply, ask as say } from '../live-help.mjs';
import { free, paper } from '../look-kit.mjs';
import { said, open } from '../help-teacher.mjs';
import { KEYED } from '../saving-help.mjs';
const ai = lab => { const old = lab.ai.chat; lab.ai.chat = async (b, e) => { const out = await old(b, e), s = String(b.messages[0].content); if (HINT(s)) return JSON.stringify({ ...JSON.parse(out), work: { at: [200, 120], lines: ['3 groups = 72 beads', '1 group = 72 ÷ 3', '1 group = 24 beads'] } }); if (MODEL(s)) return JSON.stringify({ why: 'Three equal parts', bars: [{ label: 'Beads', segments: [{ text: '24', units: 1, ask: true }, { text: '?', units: 1, unknown: true }] }], total: '72', note: 'Find one part.' }); if (WORK(s)) return JSON.stringify({ verdict: 'right', note: 'Good step.', next: 'What next?', done: false }); return out; }; };
/* Mr Chung lowers the class to Nudges with the working and the bar model on the screen. And: the box closed and opened again. */
export async function loweredWithTheWorkingUp(lab) {
  const { P, id } = await evening(lab, { size: 'ipadWide', guidance: 'answer' }); ai(lab); await askHint(lab, P); await hintDone(lab, P); lab.ok('(the first line is up)', await lab.until(P, () => tutorWork && tutorWorkSteps(tutorWork) === 1 && mthPad.open));
  for (const s of ['3 groups = 72', '1 group = 72 ÷ 3']) { await P.fill('#mthPad .mthLine', s); await P.press('#mthPad .mthLine', 'Enter'); await lab.until(P, n => !mthPad.busy && mthPad.steps.some(x => x.text === n), s); }
  await P.click('#mthPad .mthClose'); await P.locator('.hintCard').first().getByText('Work it out step by step').click(); lab.ok('the box put away and opened again: her checked lines are in it', await lab.until(P, () => document.querySelectorAll('#mthPad .mthStep').length === 2), await lab.text(P, '#mthPad'));
  await P.locator('#mthPad button', { hasText: 'Draw a model' }).click(); await lab.until(P, () => mthPad.mode === 'model');
  await lab.db.collection('tutorAssignments').doc(id).update({ guidance: 'nudge', guidanceLocked: true }); lab.ok('(the class is lowered)', await lab.until(P, () => wsMeta.guidance === 'nudge'));
  const lines = () => P.evaluate(() => [...document.querySelectorAll('g[data-work] text')].map(x => x.textContent).join(' | ')); lab.ok('no next step to press', !await P.locator('#workStep .btnPrimary').count(), await lab.text(P, '#workStep')); await P.evaluate(() => tutorWorkNext()); lab.ok('nor any way to it', !/÷ 3|24/.test(await lines()), await lines());
  lab.ok('the model is gone with the level, her lines are not', await P.evaluate(() => mthPad.mode === 'work' && document.querySelectorAll('#mthPad .mthStep').length === 2 && !/Draw a model|Back to the model/.test(document.getElementById('mthPad').innerText)), await lab.text(P, '#mthPad')); clean(lab, P);
}
/* Marked, and then: why was that wrong? In Ask and out loud. */
export async function askingAboutAMark(lab) {
  const { P } = await evening(lab, { size: 'ipadWide' }); await P.evaluate(() => { marking.items = [{ number: '3', page: 1, atPage: 1, marked: true, verdict: 'wrong', marks: '0/2', question: '5 equal groups contain 120 beads.', studentAnswer: '25', answer: '24', explanation: 'SECRETWHY', feedback: 'Look again at your division.' }, { number: '9', page: 3, atPage: 3, marked: true, verdict: 'wrong', marks: '0/1', studentAnswer: 'ELSEWHERE', feedback: '' }]; marking.runAt = Date.now(); });
  const words = b => JSON.stringify(b.messages || b.input), good = (w, n) => { lab.ok(n + ' is told how question 3 was marked', /Look again at your division/.test(w) && /0\/2/.test(w) && /readAs/.test(w), w.slice(-900)); lab.ok('…and not its answer, nor a page nobody is on', !/SECRETWHY|ELSEWHERE/.test(w)); };
  await tab(P, 'chat'); await P.fill('#chatInput', 'Why did I get question 3 wrong?'); let n = lab.ai.log.length; await P.press('#chatInput', 'Enter'); await lab.until(P, () => chat.length && !chat.at(-1).pending && chat.at(-1).who === 'buddy', null, 20000); good(words(lab.ai.log.slice(n).filter(x => x.kind === 'chat' && /friendly Singapore/.test(String(x.body.messages[0].content))).at(-1).body), 'Ask');
  lab.ok('(live)', await startLive(lab, P)); n = lab.ai.log.length; await say(lab, P, ' Why did I get question 3 wrong'); good(lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).map(x => words(x.body)).join(), 'the live tutor'); clean(lab, P);
}
/* "Keep working", says the card that waits for Mr Chung. */
export async function theCardThatWaits(lab) {
  for (const size of ['ipad', 'phone', 'laptop']) {
    await lab.teacher(); const { page: P, kid } = await paper(lab, { size }); await answered(lab, kid); await ask(lab, P); await P.locator('.consultReplies').waitFor(); const off = [];
    for (const [pane, ...sels] of [['chat', '#buddyFoot .chatRow .iconBtn:last-child', '#chatMicBtn', '#chatInput'], ['hints', '#buddyFoot .btnPrimary'], ['marking', '#buddyFoot .btnPrimary']]) { await P.evaluate(p => openBuddy(p), pane); await lab.wait(250); for (const s of sels) { const f = await free(P, s); if (!f.free) off.push([pane, s, f]); } }
    lab.ok(size + ': nothing she works with is under it, or under the answers to watch', !off.length, off); await P.mouse.click(...await P.evaluate(() => { const r = document.getElementById('viewerArea').getBoundingClientRect(); return [r.left + 6, r.top + 6]; }));
    lab.ok(size + ': one line that still says it waits', await P.evaluate(() => { const n = document.getElementById('consultPanel'); return n.classList.contains('consultPill') && n.offsetHeight < 70 && /Waiting for/.test(n.innerText); }), await lab.text(P, '#consultPanel')); await lab.shot(P, 'waits-' + size);
    await P.locator('#consultPanel .consultMinBtn').click(); await pb(P, 'Cancel').click(); lab.ok(size + ': and opens again to cancel', await lab.until(P, () => !document.getElementById('consultPanel'))); clean(lab, P); await P.context().close(); await lab.reset();
  }
}
/* Mr Chung answered Ann. Her brother has the iPad. Then she is on that very paper, in a lesson, and opens it from the card. */
export async function anAnswerForAnn(lab) {
  await lab.teacher(); const two = [{ name: 'Ann Goh', level: 'P5', subject: 'math' }, { name: 'Ben Goh', level: 'P6', subject: 'math' }], fam = await lab.student({ name: 'Ann Goh', students: two }), a = await lab.worksheet(fam, { name: 'Ratio paper', pageCount: 1, body: KEYED, extra: { child: 'Ann Goh' } });
  await answered(lab, fam); await lab.db.collection('tutorConsults').doc('answered1aaaaaaaaaaa').update({ studentName: 'Ann Goh', question: { text: 'Why is it 3?', page: 1, ws: a, box: null, at: Date.now() } });
  const P = await open(lab, fam, { size: 'ipadWide' }), be = async i => { await P.evaluate(k => { setActiveIdx(k); renderAuth(); }, i); await lab.wait(300); }; await P.locator('.consultReply').waitFor(); await be(1); lab.ok('it does not come up for Ben', !await P.locator('.consultReply').count() && !/new/.test(await lab.text(P, '#consultLogBtn')));
  await P.locator('#consultLogBtn').click(); await P.locator('.caLib .caLogRow').waitFor(); lab.ok('in My answers it says whose it is', /Ann Goh asked/.test(await lab.text(P, '.caLib')), await lab.text(P, '.caLib')); await P.locator('.caLib button', { hasText: 'Watch' }).click(); await lab.until(P, () => { const v = document.querySelector('.caPlayMedia'); return v && v.currentTime > 0; }); await lab.wait(500); lab.ok('watched by Ben, it is still new for Ann', !(await lab.db.collection('tutorConsults').doc('answered1aaaaaaaaaaa').get()).data().replySeen);
  await P.evaluate(() => ConsultAnswer.closeLibrary()); await be(0); lab.ok('Ann is told', await P.locator('.consultReply').count() === 1);
  await lab.openWs(P, a); lab.ok('(a lesson on it)', await startLive(lab, P)); const e = await P.evaluate(() => wsEpoch); await P.locator('.consultReply button', { hasText: 'Open the worksheet' }).click(); await lab.wait(800); lab.ok('the paper already open is not opened again', await P.evaluate(x => wsEpoch === x && liveTutor.phase === 'live', e) && /you have open/.test(await said(P)), await said(P)); clean(lab, P);
}
/* On a phone the subtitles stood on the note they were about. */
export async function subtitlesAndTheNote(lab) {
  const { P } = await evening(lab, { size: 'phone' }); await startLive(lab, P); reply(lab, '[[work p1 200,120 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] Look at the note I wrote. What would you do next?'); await say(lab, P, ' How do I start question 1'); await lab.voice.say('Look at the note I wrote. What would you do next?'); await lab.until(P, () => document.getElementById('liveSubs').classList.contains('on')); await lab.wait(400);
  const r = await P.evaluate(() => { const a = document.querySelector('g[data-work] rect').getBoundingClientRect(), s = document.getElementById('liveSubs'), b = s.getBoundingClientRect(); return { shown: s.checkVisibility(), over: Math.min(a.right, b.right) > Math.max(a.left, b.left) + 2 && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 2, a: [a.top, a.bottom], b: [b.top, b.bottom] }; }); await lab.shot(P, 'subs-note'); lab.ok('the words are shown, and not on the note', r.shown && !r.over, r); clean(lab, P);
}
/* A photo pasted onto one paper, and the next paper opened before it is ready. */
export async function aPhotoForTheLastPaper(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }), b = await lab.worksheet(kid, { name: 'Banana', pageCount: 1, body: KEYED }), { page: P } = await paper(lab, { name: 'Apple', kid });
  await P.evaluate(async () => { const real = shrinkImageDataUrl, c = document.createElement('canvas'); c.width = c.height = 40; let go; window.__hold = new Promise(r => { go = r; }); window.__go = go; shrinkImageDataUrl = async (...a) => { window.__held = true; await window.__hold; return real(...a); }; const f = await new Promise(r => c.toBlob(x => r(new File([x], 'p.png', { type: 'image/png' })))), d = new DataTransfer(); d.items.add(f); d.items.add(new File([f], 'q.png', { type: 'image/png' })); window.__done = pasteImagesFromClipboard(d); });
  await lab.until(P, () => window.__held); await lab.openWs(P, b); await P.evaluate(() => { __go(); return __done; }); lab.ok('(Banana is open)', await P.evaluate(i => currentDocId === i, b)); lab.ok('it is not put on this one', await P.evaluate(() => annotations.length) === 0, await P.evaluate(() => annotations.length)); clean(lab, P);
}
for (const f of [loweredWithTheWorkingUp, askingAboutAMark, theCardThatWaits, anAnswerForAnn, subtitlesAndTheNote, aPhotoForTheLastPaper]) f.limit = 110000;
