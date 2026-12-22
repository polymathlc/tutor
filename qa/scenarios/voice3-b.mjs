/* Round 3: whole lessons. A shy child, a noisy room, a child who wanders. */
import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, noErrors, openCalls, held } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
const card = page => page.evaluate(() => document.getElementById('liveStatus').textContent);
const boths = async (lab, f) => { for (const r of ['classic', 'published']) await f(r); };
// A microphone whose sound the check decides: silent until window.__noise(true)
const quietMic = () => { const md = navigator.mediaDevices; md.getUserMedia = async () => { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(), d = c.createMediaStreamDestination(); g.gain.value = 0; o.connect(g).connect(d); o.start(); window.__noise = on => { g.gain.value = on ? 0.5 : 0; }; return d.stream; }; };

export async function aShyChild(lab) {
  await boths(lab, async release => {
    const { page } = await begin(lab, { release, extra: { init: quietMic } }); reply(lab, LINE); await lab.wait(800);
    lab.note(release, 'before a word', await card(page)); await ask(lab, page, ' help'); await lab.voice.say('Look at how many beads there are.'); await lab.wait(1200);
    // the child nods along. Nothing is asked, so nothing is coming.
    await lab.voice.ask(' okay', { delegate: false }); await lab.wait(7000); const a = await card(page); await lab.wait(9000); const b = await card(page); await lab.shot(page, 'shy-okay-' + release);
    lab.ok(release + ': after "okay" the card does not go on waiting for a reply nobody asked for', !/waiting for a reply/i.test(a + b), [a, b]);
    // one cough in a quiet room, then the child works in silence
    await ask(lab, page, ' help'); await lab.wait(3500); await page.evaluate(() => __noise(true)); await lab.wait(400); await page.evaluate(() => __noise(false)); await lab.wait(8000); const c = await card(page); await lab.wait(15000); const d = await card(page); await lab.shot(page, 'shy-cough-' + release);
    lab.ok(release + ': one cough is not still being complained of 23 seconds later', !/picked up sound/i.test(d), [c, d]);
    noErrors(lab, page); await page.context().close();
  });
}
export async function aNoisyRoom(lab) {
  await boths(lab, async release => {
    const { page } = await begin(lab, { release, extra: { init: quietMic } }); reply(lab, LINE); await fresh(lab); lab.ai.times.respFirst = 1500; const n = lab.ai.log.length, t = Date.now(), seen = [];
    await lab.voice.ask(' How do I start question 1'); let i = 0;
    const tv = [' and now the weather', ' it will rain tomorrow', ' in the east', ' dinner is nearly ready', ' where are your shoes', ' come here please', ' the bus is late', ' and the score is two one'];
    while (Date.now() - t < 20000) { await lab.wait(1300); await lab.voice.ask(tv[i++ % tv.length], { delegate: false }); const c = await card(page); if (seen.at(-1) !== c) seen.push(c); }
    const out = said(lab, t), paid = lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).length;
    lab.ok(release + ': with the television on for 20 seconds the child hears or reads something', out.length > 0 || seen.some(c => /too long|switch to text|trouble|noisy/i.test(c)), { heard: out, card: seen, paid }); await lab.shot(page, 'noisy-' + release);
    const t2 = Date.now(); await quiet(lab, page); await saidBy(lab, t2, 1, 8000); lab.note(release + ': when it stops', said(lab, t2)); const last = JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body.input).replace(/data:image[^"\\]+/g, ''); lab.note(release + ': asked', /studentRequest[^}]{0,200}/.exec(last)?.[0]);
    noErrors(lab, page); await page.context().close(); lab.ai.times.respFirst = 300;
  });
}
aShyChild.limit = aNoisyRoom.limit = 260000;

/* Words arrive one at a time and the service hands over wherever it likes: every question is answered. */
async function everySplit(lab, release) {
  const { page } = await begin(lab, { release }); reply(lab, LINE); lab.ai.times.respFirst = 250; lab.ai.times.respToken = 1; await page.evaluate(() => { LIVE_RESCUE_MS = 600; }); const lost = [], wrong = [];
  for (const q of ['Question two', 'Can you help me with question twelve please', 'Right so is it twenty four', 'No I mean number three', 'Yes', 'I do not know', '为什么 要 除 以 三']) {
    const w = q.split(' '); for (const cut of [...new Set([1, Math.ceil(w.length / 2), w.length])]) {
      await fresh(lab); const t = Date.now(), n = lab.ai.log.length; const ms = () => Date.now() - lab.voice.calls.at(-1).at;
      for (let i = 0; i < w.length; i++) { const s = ms(); await lab.voice.send({ type: 'session.input_transcript.delta', delta: ' ' + w[i], start_ms: s, end_ms: s + 120 }); if (i + 1 === cut) await lab.voice.send({ type: 'session.delegation.created', delegation: { id: 'd' + t + '_' + cut, target: 'client' } }); await lab.wait(130); }
      if (!(await saidBy(lab, t, 1, 7000)).length) lost.push([q, cut]); await quiet(lab, page);
      const reqs = lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).map(x => /studentRequest\\":\\"([^\\]*)/.exec(JSON.stringify(x.body.input))?.[1]); if (reqs.length && !q.endsWith(reqs.at(-1).trim().split(' ').at(-1))) wrong.push([q, cut, reqs]);
      await lab.voice.say('Look at how many beads.'); await lab.wait(120);
    }
  }
  lab.ok(release + ': every question is answered wherever it was cut', !lost.length, lost); lab.ok(release + ': …and it was the whole question', !wrong.length, wrong); noErrors(lab, page);
}
export const everySplitClassic = lab => everySplit(lab, 'classic');
export const everySplitPublished = lab => everySplit(lab, 'published');
everySplitClassic.limit = everySplitPublished.limit = 260000;

/* Science, the keyword box, and the four help levels. */
export async function theKeywordBox(lab) {
  const old = lab.ai.chat, asked = []; lab.ai.chat = (b, e) => /ONE short fill-in-the-blank reminder/.test(String(b.messages[0].content)) ? (asked.push(1), JSON.stringify({ concept: 'Water changes state.', sentence: 'The puddle dries because water [1] into water vapour.', blanks: [{ n: 1, answer: 'evaporates', alt: [], clue: 'It gains heat.' }], praise: 'Well done!' })) : old(b, e);
  await boths(lab, async release => {
    const kid = await lab.student(), id = await lab.worksheet(kid, { subject: 'science', name: 'Water cycle', guidance: 'method' }); const { page } = await begin(lab, { release, user: kid, id }); reply(lab, 'Think about where the water in the puddle goes. What happens to it in the hot sun?');
    await ask(lab, page, ' Why does the puddle dry up'); lab.ok(release + ': the keyword box opens', await lab.until(page, () => kwQuiz.open, null, 6000)); await lab.shot(page, 'kw-' + release);
    const n = lab.ai.log.length; await ask(lab, page, ' I do not know the word for the blank'); const s = JSON.stringify(lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1)?.body.input || '').replace(/data:image[^"\\]+/g, '');
    lab.ok(release + ': the tutor is given the sentence with the blank it put on the screen', /The puddle dries because/.test(s), s.slice(-700)); noErrors(lab, page); await page.context().close();
  });
}
theKeywordBox.limit = 200000;
