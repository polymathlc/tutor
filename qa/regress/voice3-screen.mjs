/* The live lesson, round 3: the tutor knows what is on the child's screen, and what it writes there can be read. */
import { begin, ask as askOnly, reply, noErrors } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
// As the service does it: the tutor's words come back as its own transcript.
async function ask(lab, page, text, during) { const out = await askOnly(lab, page, text, during); if (out) { await lab.voice.say(out); await lab.wait(150); } return out; }
const WORK = '[[focus p1 | 1 | 3 equal groups contain 72 beads]] [[work p1 400,500 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] ';
const work = page => page.evaluate(() => !!document.querySelector('g[data-work]'));
// What the teaching AI was told about the child's work for the last spoken question, on the quick road.
const told = (lab, from) => { const b = lab.ai.log.slice(from).filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1)?.body; return b ? JSON.parse(b.input[0].content[0].text) : {}; };
const judge = (lab, prompts = []) => { const old = lab.ai.chat; lab.ai.chat = (b, e) => { if (!/typed ONE line of their own working/.test(String(b.messages[0].content))) return old(b, e); prompts.push(JSON.stringify(b.messages[1].content)); return '{"verdict":"right","note":"Good, that step works.","next":"What is 72 divided by 3?","done":false}'; }; return prompts; };
const step = async (lab, page, text) => { await page.fill('#mthPad .mthLine', text); await page.click('#mthPad .mthFoot .btnPrimary'); await lab.until(page, () => mthPad.steps.length && !mthPad.busy, null, 9000); };

export async function theMathsBox(lab) {
  const prompts = judge(lab);
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1'); lab.ok(release + ': the box opens', await lab.until(page, () => mthPad.open, null, 4000));
    await step(lab, page, '72 ÷ 3'); await page.fill('#mthPad .mthLine', '72 ÷ 3 = 23'); const n = lab.ai.log.length; await ask(lab, page, ' Is what I typed in the box right'); const w = told(lab, n).currentStudentWork || '';
    lab.ok(release + ': the tutor is given the steps and the line being typed', /"72 ÷ 3" \(/.test(w) && /"72 ÷ 3 = 23"/.test(w), w.slice(-700));
    lab.ok(release + ': …and its own reply does not make the page a new one', await page.evaluate(() => fastTutorState.lastSnapshot.binding === fastTutorBinding(worksheetContextPages({ max: LIVE_CONTEXT_MAX, dominant: LIVE_CONTEXT_DOMINANT }))));
    await page.fill('#mthPad .mthLine', ''); reply(lab, 'Question two has four equal groups. What would you do with the 96 beads there?'); await ask(lab, page, ' Now help me with question 2');
    lab.ok(release + ': the box for question 2 starts clean, at once', await lab.until(page, () => mthPad.open && /four equal/.test(mthPad.ask) && !mthPad.steps.length, null, 3000), await page.evaluate(() => [mthPad.ask, mthPad.steps]));
    prompts.length = 0; await step(lab, page, '96 ÷ 4'); lab.ok(release + ': …and is judged alone', prompts.length === 1 && !/72 ÷ 3/.test(prompts[0].split('WORKING SO FAR')[1] || ''), prompts); noErrors(lab, page); await page.context().close();
  }
}
export async function theKeywordBox(lab) {
  const old = lab.ai.chat; lab.ai.chat = (b, e) => /ONE short fill-in-the-blank reminder/.test(String(b.messages[0].content)) ? JSON.stringify({ concept: 'Water changes state.', sentence: 'The puddle dries because water [1] into water vapour.', blanks: [{ n: 1, answer: 'evaporates', alt: [], clue: 'It gains heat.' }], praise: 'Well done!' }) : old(b, e);
  const kid = await lab.student(), id = await lab.worksheet(kid, { subject: 'science', name: 'Water cycle', guidance: 'method' }), { page } = await begin(lab, { user: kid, id }); reply(lab, 'Think about where the water in the puddle goes. What happens to it in the hot sun?');
  await ask(lab, page, ' Why does the puddle dry up'); lab.ok('the keyword box opens', await lab.until(page, () => kwQuiz.open, null, 6000)); await page.fill('#kwQuiz .kwqBlank', 'melts');
  const n = lab.ai.log.length; await ask(lab, page, ' I do not know the word for the blank'); const w = told(lab, n).currentStudentWork || ''; lab.ok('the tutor is given the sentence and what was typed', /The puddle dries because water ____ \(blank 1\)/.test(w) && /"melts"/.test(w), w.slice(-600)); lab.ok('…and never the missing word', !/evaporat/i.test(w), w.slice(-600));
  // The older road, when the quick one is down.
  lab.offlineFns.add('studyBuddyTeach'); await ask(lab, page, ' what goes in the blank then'); const p = lab.ai.log.filter(x => x.kind === 'chat' && /live voice tutor/.test(String(x.body.messages[0].content))).at(-1); lab.ok('the older road is told the same', p && /The puddle dries because water ____/.test(JSON.stringify(p.body.messages[1])) && !/evaporat/i.test(JSON.stringify(p.body.messages[1]))); noErrors(lab, page);
}
export async function itsOwnWorking(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release }); reply(lab, WORK + LINE); await ask(lab, page, ' How do I start question 1'); lab.ok(release + ': the working is up', await lab.until(page, () => !!document.querySelector('g[data-work]'), null, 4000)); await page.locator('#workStep .btn').first().click();
    const n = lab.ai.log.length; reply(lab, LINE); let there; await ask(lab, page, ' I do not understand the second line you wrote', async () => { await lab.wait(250); there = await work(page); }); const w = told(lab, n).currentStudentWork || '';
    lab.ok(release + ': the tutor is told what it wrote, and how much of it shows', /2 of 3 lines showing/.test(w) && /line 2 "1 group = 72 ÷ 3"/.test(w), w.slice(-600)); lab.ok(release + ': the note stays while it is being asked about', there && await work(page));
    await ask(lab, page, ' What about question 3', async () => { await lab.wait(250); there = await work(page); }); lab.ok(release + ': …and goes at once for another question', !there); noErrors(lab, page); await page.context().close();
  }
}
/* The page the tutor names, the print under the note, a long line, and putting the note away. */
export async function theNoteItWrites(lab) {
  const { page } = await begin(lab, { size: 'ipad' });
  const cover = () => page.evaluate(async () => { const w = tutorWork, p = pages.find(x => x.num === w.page), g = p.svg.querySelector('g[data-work] rect').getBoundingClientRect(), i = await tutorFocusIndex(p), r0 = p.svg.getBoundingClientRect(), k = r0.width / i.width, box = r => ({ l: r0.left + r.x * k, t: r0.top + r.y * k, r: r0.left + r.x2 * k, b: r0.top + r.y2 * k });
    return i.runs.filter(r => r.geometry).map(r => { const q = r.geometry.rect; return box({ x: q.left, y: q.top, x2: q.left + q.width, y2: q.top + q.height }); }).concat(annotations.filter(a => a.page === p.num).map(a => box(annBounds(a)))).filter(b => Math.min(b.r, g.right) - Math.max(b.l, g.left) > 2 && Math.min(b.b, g.bottom) - Math.max(b.t, g.top) > 2).length; });
  await lab.write(page, 1, [[60, 150], [200, 160], [320, 155]]);
  for (const [name, at] of [['on question 2', '250,300'], ['a little high', '290,100'], ['the foot of the page', '985,100'], ['on the child’s own line', '170,100']]) {
    reply(lab, '[[work p1 ' + at + ' | 3 groups = 72 beads altogether | 1 group = 72 ÷ 3 | 1 group = ? beads]] ' + LINE); await ask(lab, page, ' How do I start question 1'); await lab.until(page, () => !!document.querySelector('g[data-work]'), null, 4000); for (let i = 0; i < 2; i++) await page.locator('#workStep .btnPrimary').first().click(); await lab.wait(100); lab.ok('asked for ' + name + ', it stands clear of the words and the ink', await cover() === 0, await cover());
  }
  await page.click('#workStep .wkClose'); lab.ok('✕ puts it away', !await work(page) && await page.evaluate(() => document.getElementById('workStep').hidden));
  for (const p of [3, 9]) { reply(lab, WORK.replace('work p1', 'work p' + p).replace('focus p1', 'focus p' + p) + LINE); await ask(lab, page, ' How do I start question 1'); lab.ok('a page it was not shown (p' + p + ') is the page it was', await page.evaluate(() => tutorWork && tutorWork.page === 1 && !!pages[0].svg.querySelector('g[data-work]') && tutorFocusState.items[0]?.page === 1)); }
  lab.ok('a page that is not there gets no chip', await page.evaluate(() => { tutorMarksClear(); return tutorWorkShow({ page: 9, at: { x: 100, y: 100 }, lines: ['a', 'b ?'] }) === false && document.getElementById('workStep').hidden; }));
  reply(lab, '[[work p1 200,120 | Total = 125 + 125 + 125 + 125 + 1250 | 1 part = ?]] ' + LINE); await ask(lab, page, ' How do I do question 1'); const t = await page.evaluate(() => { const g = document.querySelector('g[data-work]'), r = g.querySelector('rect').getBoundingClientRect(), x = g.querySelector('text'); return { text: x.textContent, fits: x.getBoundingClientRect().right <= r.right + 1 }; }); lab.ok('a long line is whole, and inside its box', /1250$/.test(t.text) && t.fits, t); noErrors(lab, page);
}
/* Live leaves the last step to the child at every help level, "Full answers" too. */
export async function theTopHelpLevel(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { guidance: 'answer' }), { page } = await begin(lab, { user: kid, id }); reply(lab, LINE); await ask(lab, page, ' Tell me the answer to question 1'); const s = JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body); lab.ok('both halves say so', /Never give the final answer/.test(s) && /the student must do the arithmetic/.test(s)); noErrors(lab, page);
}
theMathsBox.limit = itsOwnWorking.limit = theNoteItWrites.limit = 150000;
