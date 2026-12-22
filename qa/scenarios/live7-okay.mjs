import { begin, ask, reply, said, quiet, fresh, noErrors, go, status } from '../live-help.mjs';
/* LIVE: "okay" said over the end of the tutor's sentence replaces the question (classic only, since v1.106.0). Twice, first question of a lesson, no prepared hints. */
export async function okayBecomesTheQuestion(lab) {
  for (const release of ['classic', 'published']) { const { page } = await begin(lab, { release }); reply(lab, 'There are 72 beads altogether. What would you do to share them equally?'); let bad = 0; const asked = [];
    for (let i = 0; i < 2; i++) { await fresh(lab); await ask(lab, page, ' Is my working for question 1 right'); const ms = Date.now() - lab.voice.calls.at(-1).at, at = (type, delta, a) => lab.voice.send({ type, delta, start_ms: ms + a, end_ms: ms + a + 200 }), n = lab.ai.log.length;
      await at('session.input_transcript.delta', ' Why do we divide in question 3', 0); await lab.voice.send({ type: 'session.delegation.created', delegation: { id: 'dlg_x' + i + Date.now(), target: 'client' } }); await at('session.output_transcript.delta', ' share them equally?', 1200); await at('session.input_transcript.delta', ' okay', 1500); await quiet(lab, page);
      const req = lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1), q = req && /studentRequest\\":\\"([^\\]*)/.exec(JSON.stringify(req.body.input))?.[1]; asked.push(q); if (!/divide in question 3/.test(q || '')) bad++; }
    lab.ok(release + ': the tutor is asked the pupil\'s question, not "okay"', !bad, asked); noErrors(lab, page); await page.evaluate(() => stopLiveTutor('')); await lab.wait(2000); }
}
