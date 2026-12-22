import { begin, go, status, said, saidBy, quiet, ask, reply, noErrors, fresh } from '../live-help.mjs';
const norm = a => a.join(' ').replace(/\s+/g, ' ').trim();

/* LIVE-1: the "let me check" scrubber eats the front of ordinary words and whole teaching sentences. */
async function words(lab, release) {
  const { page } = await begin(lab, { release });
  const lines = [
    'Ahmad has 72 beads and shares them into 3 equal groups. What would you do first?',
    'One more step is left. What is 72 divided by 3?',
    'One minute has 60 seconds. How many seconds are there in 3 minutes?',
    'Erosion wears the rock away slowly. What carries the pieces off?',
    'Umbrellas cost $12 each. How much would 3 of them cost?',
    'Error in the last line: 23 times 3 is 69, not 72. Try it again.',
    'Looking at the table, which month sold the most?',
    "Let's look at 2.5 kg first. What is that in grams?",
    "Let's check your answer: 23 times 3 is 69, not 72."];
  for (const [i, line] of lines.entries()) {
    reply(lab, line); const out = await ask(lab, page, ' Is my working right for part ' + (i + 1));
    lab.ok(release + ' spoken as written: ' + line, norm(out) === line, out);
    await lab.wait(1300);
  }
  if (release === 'classic') await lab.shot(page, 'after-replies');
  noErrors(lab, page);
}
export async function scrubberClassic(lab) { await words(lab, 'classic'); }
export async function scrubberPublished(lab) { await words(lab, 'published'); }
scrubberClassic.limit = scrubberPublished.limit = 200000;

/* LIVE-2: writing, typing, tapping or scrolling between asking and the reply. */
async function busy(lab, release) {
  const { page } = await begin(lab, { release });
  const line = 'Look at how many beads there are altogether. Then think about sharing them equally. What would you write first?';
  reply(lab, line); lab.ai.times.respFirst = 2500; lab.ai.times.respToken = 60;
  const q = ' Is my working for question 1 right';
  let out = await ask(lab, page, q); lab.ok(release + ' control: nothing touched, the whole reply is said', norm(out) === line, out);
  await fresh(lab); let since = Date.now(); await lab.voice.ask(q); await lab.wait(500); await lab.write(page, 1, [[80, 180], [160, 190], [220, 185]]);
  await quiet(lab, page); lab.ok(release + ' a pen stroke while the tutor thinks: the reply is still said', norm(said(lab, since)) === line, { said: said(lab, since), status: await status(page) });
  await lab.shot(page, release + '-silent-after-writing');
  since = Date.now(); await lab.voice.ask(q); await saidBy(lab, since, 1); await lab.write(page, 1, [[80, 220], [160, 230], [220, 225]]);
  await quiet(lab, page); lab.ok(release + ' a pen stroke after the first sentence: the rest is still said', norm(said(lab, since)) === line, { said: said(lab, since), status: await status(page) });
  await fresh(lab); since = Date.now(); await lab.voice.ask(q); await lab.wait(500); const box = await page.locator('#viewerArea').boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, 900);
  await quiet(lab, page); lab.ok(release + ' scrolled down while the tutor thinks: the reply is still said', norm(said(lab, since)) === line, { said: said(lab, since), status: await status(page), pages: await page.evaluate(() => worksheetContextPages({ max: 2, dominant: .7 }).map(p => p.num)) });
  await page.mouse.wheel(0, -2000); await lab.wait(300);
  since = Date.now(); await lab.voice.ask(q); await lab.wait(500); await page.evaluate(() => { const b = document.getElementById('zoomInBtn') || document.querySelector('[id*=zoomIn]'); b && b.click(); });
  await quiet(lab, page); lab.ok(release + ' zoomed while the tutor thinks: the reply is still said', norm(said(lab, since)) === line, { said: said(lab, since), status: await status(page) });
  noErrors(lab, page);
}
export async function touchWhileThinkingClassic(lab) { await busy(lab, 'classic'); }
export async function touchWhileThinkingPublished(lab) { await busy(lab, 'published'); }
touchWhileThinkingClassic.limit = touchWhileThinkingPublished.limit = 200000;

/* "um" / "okay" / "no" / "24" while the tutor is thinking, and corrections. */
async function noises(lab, release) {
  const { page } = await begin(lab, { release }); const line = 'Look at how many beads there are altogether. What would you do to share them equally?';
  reply(lab, line); lab.ai.times.respFirst = 1800;
  for (const w of [' okay', ' um', ' yes', ' thanks']) { await fresh(lab); const since = Date.now(); await lab.voice.ask(' Is my working for question 1 right'); await lab.wait(700); await lab.voice.ask(w, { delegate: false }); await quiet(lab, page); lab.ok(release + ' "' + w.trim() + '" does not lose the answer', norm(said(lab, since)) === line, said(lab, since)); await lab.wait(1300); }
  // The tutor's last words are still arriving when the pupil says okay: the question must stay the question.
  await fresh(lab); lab.ai.log.length = 0; let since = Date.now(); await lab.voice.ask(' Why is my working for question 3 wrong'); await lab.voice.say(' equally?'); await lab.voice.ask(' okay', { delegate: false }); await quiet(lab, page);
  const last = lab.ai.log.filter(x => x.kind === 'responses').at(-1); const sent = JSON.stringify(last?.body || '');
  lab.ok(release + ' an "okay" after the question is not sent as the question', norm(said(lab, since)) === line && !/latest[^"]{0,60}okay|message[^"]{0,20}okay|QUESTION[^"]{0,30}okay/i.test(sent), { said: said(lab, since), tail: sent.replace(/data:image[^"]+/g, 'IMG').slice(-900) });
  await lab.wait(1300);
  for (const w of [' no', ' 24', ' no, question 5']) { await fresh(lab); since = Date.now(); await lab.voice.ask(' Is my working for question 1 right'); await lab.wait(700); const t2 = Date.now(); await lab.voice.ask(w); await quiet(lab, page); const out = said(lab, since); lab.ok(release + ' "' + w.trim() + '" is answered, once', norm(out) === line, out); lab.note('to the model', JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses').at(-1)?.body.input || '').replace(/data:image[^"]+/g, 'IMG').slice(-260)); await lab.wait(1300); }
  // Three questions one after the other: only the last is answered.
  await fresh(lab); let n = 0; reply(lab, () => 'Reply number ' + (++n) + ' is about sharing. What would you write first?'); since = Date.now();
  for (const k of [1, 2, 3]) { await lab.voice.ask(' Is my answer to question ' + k + ' right'); await lab.wait(400); } await quiet(lab, page);
  lab.ok(release + ' three questions quickly: one answer, the last', norm(said(lab, since)) === 'Reply number ' + n + ' is about sharing. What would you write first?', { said: said(lab, since), asked: n });
  // The question arrives in pieces, and the service delegates in the middle of it.
  await fresh(lab); await lab.wait(1300); reply(lab, line); since = Date.now(); await lab.voice.ask(' Is my working for', {}); await lab.wait(120); await lab.voice.ask(' question 2 right', { delegate: false }); await quiet(lab, page); await lab.wait(500);
  lab.note(release, 'question finished after the delegation, said:', said(lab, since), await status(page));
  noErrors(lab, page);
}
export async function noisesClassic(lab) { await noises(lab, 'classic'); }
export async function noisesPublished(lab) { await noises(lab, 'published'); }
noisesClassic.limit = noisesPublished.limit = 200000;
