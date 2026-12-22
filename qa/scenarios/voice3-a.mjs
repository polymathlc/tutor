/* Round 3, the live voice tutor: what the tutor knows about what it put on the screen. */
import { begin, ask as askOnly, reply, noErrors } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
// As the service does it: the tutor's words are heard, and come back as its own transcript.
async function ask(lab, page, text, during) { const out = await askOnly(lab, page, text, during); if (out) { await lab.voice.say(out); await lab.wait(250); } return out; }
const WORK = '[[focus p1 | 1 | 3 equal groups contain 72 beads]] [[work p1 400,500 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] ';
// everything the teaching AI was sent for the last spoken question
const sent = (lab, from) => JSON.stringify(lab.ai.log.slice(from).filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1)?.body.input || '').replace(/data:image[^"\\]+/g, '(picture)').replace(/\\+"/g, '"');
const judge = lab => { const old = lab.ai.chat; lab.ai.chat = (b, e) => /typed ONE line of their own working/.test(String(b.messages[0].content)) ? '{"verdict":"right","note":"Good, that step works.","next":"What is 72 divided by 3?","done":false}' : old(b, e); };
const boths = async (lab, f) => { for (const r of ['classic', 'published']) await f(r); };

export async function whatIsTypedInTheBox(lab) {
  judge(lab);
  await boths(lab, async release => {
    const { page } = await begin(lab, { release }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1');
    lab.ok(release + ': the working line opens', await lab.until(page, () => mthPad.open, null, 4000));
    await lab.shot(page, 'box-' + release);
    await page.fill('#mthPad .mthLine', '72 ÷ 3 = 23'); await page.click('#mthPad .mthFoot .btnPrimary'); await lab.until(page, () => mthPad.steps.length === 1 && !mthPad.busy, null, 9000); await lab.shot(page, 'box2-' + release);
    const n = lab.ai.log.length; await ask(lab, page, ' Is what I typed in the box right'); const s = sent(lab, n);
    lab.ok(release + ': the tutor is given what the child typed in the box it opened', /72 ÷ 3 = 23/.test(s), s.slice(-900));
    await page.fill('#mthPad .mthLine', '3 × 24').catch(() => {}); noErrors(lab, page); await page.context().close();
  });
}
export async function itsOwnWorking(lab) {
  await boths(lab, async release => {
    const { page } = await begin(lab, { release }); reply(lab, WORK + LINE); await ask(lab, page, ' How do I start question 1');
    lab.ok(release + ': the working is up', await lab.until(page, () => !!document.querySelector('g[data-work]'), null, 4000)); await page.locator('#workStep .btn').first().click(); await lab.wait(200); await lab.shot(page, 'note-' + release);
    const n = lab.ai.log.length; reply(lab, LINE); let gone; await ask(lab, page, ' I do not understand the second line you wrote', async () => { await lab.wait(250); gone = await page.evaluate(() => !document.querySelector('g[data-work]')); await lab.shot(page, 'asked-' + release); });
    const s = sent(lab, n); lab.ok(release + ': the tutor is told what it wrote on the page', /72 ÷ 3/.test(s.replace(/references[\s\S]*?"page"/, '')), s.slice(-1200)); lab.note(release + ': the note was taken off the page while the child waits', gone, 'and after', await page.evaluate(() => !!document.querySelector('g[data-work]')));
    noErrors(lab, page); await page.context().close();
  });
}
export async function anotherQuestionsSteps(lab) {
  const prompts = []; const old = lab.ai.chat; lab.ai.chat = (b, e) => { if (/typed ONE line of their own working/.test(String(b.messages[0].content))) { prompts.push(JSON.stringify(b.messages[1].content)); return '{"verdict":"right","note":"Good, that step works.","next":"What is 72 divided by 3?","done":false}'; } return old(b, e); };
  await boths(lab, async release => {
    const { page } = await begin(lab, { release }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1'); await lab.until(page, () => mthPad.open, null, 4000);
    await page.fill('#mthPad .mthLine', '72 ÷ 3'); await page.click('#mthPad .mthFoot .btnPrimary'); await lab.until(page, () => mthPad.steps.length === 1 && !mthPad.busy, null, 9000);
    await page.evaluate(() => { mthPad.lastLiveAt = 0; }); reply(lab, 'Question two has four equal groups. What would you do with the 96 beads there?'); await ask(lab, page, ' Now help me with question 2'); await lab.wait(400);
    const pad = await page.evaluate(() => ({ open: mthPad.open, q: mthPad.question, ask: mthPad.ask, steps: mthPad.steps.map(s => s.text) })); await lab.shot(page, 'other-' + release);
    lab.ok(release + ': the box for question 2 does not hold the steps of question 1', !(pad.open && /four equal/.test(pad.ask) && pad.steps.length), pad);
    prompts.length = 0; await page.fill('#mthPad .mthLine', '96 ÷ 4'); await page.click('#mthPad .mthFoot .btnPrimary'); await lab.until(page, () => !mthPad.busy, null, 9000); await lab.wait(300);
    lab.ok(release + ': nor is question 2 judged with them', prompts.length && !/WORKING SO FAR[\s\S]*72 ÷ 3/.test(prompts[0]), prompts[0]); noErrors(lab, page); await page.context().close();
  });
}
export async function theWrongPage(lab) {
  await boths(lab, async release => {
    const { page } = await begin(lab, { release });
    for (const p of [3, 9]) {
      reply(lab, WORK.replace('work p1', 'work p' + p) + LINE); await ask(lab, page, ' How do I start question 1'); await lab.wait(300);
      const at = await page.evaluate(() => { const g = document.querySelector('g[data-work]'), a = document.getElementById('viewerArea').getBoundingClientRect(), r = g && g.getBoundingClientRect(); return { onPage: tutorWork && tutorWork.page, drawn: !!g, seen: !!g && r.bottom > a.top && r.top < a.bottom, chip: document.getElementById('workStep').innerText.replace(/\n/g, ' '), chipShown: !document.getElementById('workStep').hidden }; });
      lab.ok(release + ': working for a page the tutor was not shown (p' + p + ') lands where the child is, or not at all', at.seen || !at.chipShown, at); if (p === 9) await lab.shot(page, 'wrongpage-' + release);
    }
    noErrors(lab, page); await page.context().close();
  });
}
/* How much of the printed words, and of the child's own writing, the note stands over. */
const cover = page => page.evaluate(async () => { const w = tutorWork, p = pages.find(x => x.num === w.page), g = p.svg.querySelector('g[data-work] rect').getBoundingClientRect(), i = await tutorFocusIndex(p), r0 = p.svg.getBoundingClientRect(), k = r0.width / i.width, hit = [];
  i.runs.forEach(r => { if (!r.geometry) return; const q = r.geometry.rect, L = r0.left + q.left * k, T = r0.top + q.top * k, R = L + q.width * k, B = T + q.height * k; const x = Math.min(R, g.right) - Math.max(L, g.left), y = Math.min(B, g.bottom) - Math.max(T, g.top); if (x > 2 && y > (B - T) * .3) hit.push(i.text.slice(r.start, r.end)); }); return hit; });
export async function overThePrint(lab) {
  const { page } = await begin(lab, { size: 'ipad' });
  // spots a person would call "beside" or "just under" a question, a little off, as a model reading a grid is; and the foot of the page
  for (const [name, at] of [['on question 2', '250,300'], ['a little high', '290,100'], ['the foot of the page', '985,100'], ['under question 1, right', '160,500']]) {
    reply(lab, '[[work p1 ' + at + ' | 3 groups = 72 beads altogether | 1 group = 72 ÷ 3 | 1 group = ? beads]] ' + LINE); await ask(lab, page, ' How do I start question 1'); await lab.until(page, () => !!document.querySelector('g[data-work]'), null, 4000);
    for (let i = 0; i < 2; i++) await page.locator('#workStep .btnPrimary').first().click(); await lab.wait(250); const hit = await cover(page); await lab.shot(page, 'print-' + name); lab.ok('the note asked for ' + name + ' leaves the printed words to be read', !hit.length, hit);
  }
  lab.note('can the note be put away?', await page.evaluate(() => [...document.querySelectorAll('#workStep button')].map(b => b.textContent)));
  noErrors(lab, page);
}
overThePrint.limit = whatIsTypedInTheBox.limit = itsOwnWorking.limit = anotherQuestionsSteps.limit = theWrongPage.limit = 240000;
