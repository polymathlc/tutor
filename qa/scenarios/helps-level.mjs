/* The class's help level changes while help is on the screen; the working box put away and opened again; the marks and the questions about them. */
import { evening, startLive, air } from '../mixed-help.mjs';
import { clean, ask } from '../class-help.mjs';
import { askHint, hintDone, tab } from '../help-lab.mjs';
import { reply, ask as say } from '../live-help.mjs';
import { said, tap } from '../help-teacher.mjs';
import { tool } from '../view2-kit.mjs';
const hintWith = (lab, lines) => { const old = lab.ai.chat; lab.ai.chat = async (b, e) => { const out = await old(b, e), s = String(b.messages[0].content); if (s.includes('who is stuck on ONE')) return JSON.stringify({ ...JSON.parse(out), work: { at: [200, 120], lines } }); if (s.includes('Draw the BAR MODEL')) return JSON.stringify({ why: 'Three equal parts', bars: [{ label: 'Beads', segments: [{ text: '24', units: 1, ask: true }, { text: '?', units: 1, unknown: true }] }], total: '72', note: 'Find one part.' }); if (s.includes('typed ONE line of their own working')) return JSON.stringify({ verdict: 'right', note: 'Good step.', next: 'What next?', done: false }); return out; }; };
export async function loweredWithTheWorkingUp(lab) {
  const { P, id } = await evening(lab, { size: 'ipadWide', guidance: 'answer' }); hintWith(lab, ['3 groups = 72 beads', '1 group = 72 ÷ 3', '1 group = 24 beads']); await askHint(lab, P); await hintDone(lab, P); await lab.until(P, () => tutorWork && !document.getElementById('workStep').hidden); await lab.shot(P, 'hint-landed'); lab.ok('(the first line is up)', await P.evaluate(() => tutorWorkSteps(tutorWork) === 1 && tutorWork.lines.length === 3));
  await lab.db.collection('tutorAssignments').doc(id).update({ guidance: 'nudge', guidanceLocked: true }); lab.ok('(Mr Chung lowers the class to nudges)', await lab.until(P, () => wsMeta.guidance === 'nudge')); await lab.wait(400); await lab.shot(P, 'lowered');
  for (let i = 0; i < 2; i++) { const b = P.locator('#workStep .btnPrimary').first(); if (await b.isVisible()) await b.click(); await lab.wait(200); }
  const t = await P.evaluate(() => [...document.querySelectorAll('g[data-work] text')].map(x => x.textContent)); await lab.shot(P, 'lowered-next-pressed'); lab.ok('the rest of the working, and the answer, are not given', !t.some(x => /÷ 3|24/.test(x)), t);
  const pad = await lab.text(P, '#mthPad'); lab.note('the box', pad); lab.ok('the box no longer offers a model', !/Draw a model/.test(pad || ''), pad); clean(lab, P);
}
/* The model box: its labels can be shown at the top level. Lowered, they cannot. */
export async function loweredWithTheModelUp(lab) {
  const { P, id } = await evening(lab, { size: 'ipadWide', guidance: 'answer' }); hintWith(lab, ['3 groups = 72 beads', '1 group = ?']); await askHint(lab, P); await hintDone(lab, P); await P.locator('#mthPad button', { hasText: 'Draw a model' }).click(); await lab.until(P, () => mthPad.mode === 'model'); await lab.shot(P, 'model'); lab.note('model box before', await lab.text(P, '#mthPad'));
  await lab.db.collection('tutorAssignments').doc(id).update({ guidance: 'nudge', guidanceLocked: true }); await lab.until(P, () => wsMeta.guidance === 'nudge'); await lab.wait(300); const btns = await P.evaluate(() => [...document.querySelectorAll('#mthPad button')].map(b => b.textContent)); lab.note('buttons after', btns);
  const show = P.locator('#mthPad button', { hasText: /show|reveal/i }).first(); if (await show.count()) { await show.click(); await lab.wait(300); lab.note('after show', await lab.text(P, '#mthPad'), await P.evaluate(() => [mthPad.reveal, document.getElementById('mthPad').innerHTML.includes('24')])); await lab.shot(P, 'model-lowered-shown'); } clean(lab, P);
}
/* She puts the box away to look at the page, and opens it again. */
export async function theBoxPutAwayAndBack(lab) {
  const { P } = await evening(lab, { size: 'ipad' }); hintWith(lab, ['3 groups = 72', '1 group = ?']); await askHint(lab, P); await hintDone(lab, P); await lab.until(P, () => mthPad.open);
  for (const s of ['3 groups = 72', '1 group = 72 ÷ 3']) { await P.fill('#mthPad .mthLine', s); await P.press('#mthPad .mthLine', 'Enter'); await lab.until(P, n => !mthPad.busy && mthPad.steps.some(x => x.text === n), s); } await lab.shot(P, 'two-steps');
  await P.click('#mthPad .mthClose'); await P.locator('.hintCard').first().getByText('Work it out step by step').click(); await lab.wait(300); const n = await P.evaluate(() => mthPad.steps.map(s => s.text)); await lab.shot(P, 'box-again'); lab.ok('her two checked lines are still there', n.length === 2, n);
  clean(lab, P);
}
/* Marked, and then: why was that wrong? In Ask, and out loud. */
export async function askingAboutAMark(lab) {
  const { P } = await evening(lab, { size: 'ipadWide' }); lab.ai.gemini = (g => req => g(req))(lab.ai.gemini); await lab.write(P, 1); await lab.write(P, 1, [[60, 300], [200, 310], [300, 305]]); await P.evaluate(() => openBuddy('marking')); await P.click('#buddyFoot .btnPrimary'); lab.ok('(it is marked)', await lab.until(P, () => !marking.running && marking.items.length > 3 && marking.runAt, null, 60000)); await lab.shot(P, 'marked'); lab.note('marks', await P.evaluate(() => marking.items.slice(0, 4).map(i => [i.number, i.verdict, i.marks, i.feedback, i.page]))); lab.note('card', (await P.evaluate(() => document.getElementById('buddyBody').innerText)).slice(0, 900));
  await lab.until(P, () => !aiBusy); await tab(P, 'chat'); await P.fill('#chatInput', 'Why did I get question 3 wrong?'); const n = lab.ai.log.length; await P.press('#chatInput', 'Enter'); await lab.until(P, () => chat.length && !chat.at(-1).pending && chat.at(-1).who === 'buddy', null, 20000); const q = lab.ai.log.slice(n).filter(x => x.kind === 'chat' && /friendly Singapore/.test(String(x.body.messages[0].content))).at(-1); const words = q ? JSON.stringify(q.body.messages.map(m => typeof m.content === 'string' ? m.content : m.content.filter(c => c.type === 'text'))) : ''; await lab.shot(P, 'why-wrong'); lab.ok('Ask is told how question 3 was marked', /Look again at the last line|verdict|wrong"|1\/2/.test(words), words.slice(-1500));
  lab.ok('(live)', await startLive(lab, P)); const m = lab.ai.log.length; await say(lab, P, ' Why did I get question 3 wrong'); const w = JSON.stringify(lab.ai.log.slice(m).filter(x => x.kind === 'responses' && !x.body.text?.format).map(x => x.body)); lab.ok('the live tutor is told how question 3 was marked', /Look again at the last line|1\/2/.test(w), w.slice(0, 200) + ' … ' + w.length); const c = lab.ai.log.slice(m).filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1)?.body; try { lab.note('live was told', String(JSON.parse(c.input[0].content[0].text).currentStudentWork).slice(0, 900)); } catch { lab.note('live body', w.slice(0, 1500)); } clean(lab, P);
}
for (const f of [loweredWithTheWorkingUp, loweredWithTheModelUp, theBoxPutAwayAndBack, askingAboutAMark]) f.limit = 120000;
