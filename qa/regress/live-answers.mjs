/* Live lessons: every question that is asked is answered out loud, whatever the child's hands are doing. */
import { begin, go, status, said, saidBy, words, ask, reply, fresh, quiet, noErrors } from '../live-help.mjs';
const LINE = 'Look at how many beads there are altogether. Then think about sharing them equally. What would you write first?', Q = ' Is my working for question 1 right';

async function busyHands(lab, release) {
  const { page } = await begin(lab, { release });
  reply(lab, LINE); lab.ai.times.respFirst = 1200; lab.ai.times.respToken = 40;
  const is = (what, out) => lab.ok(release + ', ' + what + ': the whole answer is said', out === LINE, out);
  is('a pen stroke while the tutor thinks', await ask(lab, page, Q, async () => { await lab.wait(300); await lab.write(page, 1, [[80, 180], [160, 190], [220, 185]]); }));
  is('a pen stroke after the first sentence', await ask(lab, page, Q, async since => { await saidBy(lab, since); await lab.write(page, 1, [[80, 220], [160, 230], [220, 225]]); }));
  is('scrolling to another page', await ask(lab, page, Q, async () => { await lab.wait(300); await page.evaluate(() => { document.getElementById('viewerArea').scrollTop += 1100; }); }));
  await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; });
  is('undo', await ask(lab, page, Q, async () => { await lab.wait(300); await page.click('#undoBtn'); }));
  // Said again only for the very same page: the ink has changed since, so this is a new check and not a replay.
  const before = lab.ai.log.length; await lab.write(page, 1, [[80, 260], [160, 270]]); is('"say that again" after new ink', await ask(lab, page, ' say that again'));
  lab.ok(release + ': …and it was looked at afresh', lab.ai.log.slice(before).some(x => x.kind === 'responses'));
  noErrors(lab, page);
}
export const busyHandsClassic = lab => busyHands(lab, 'classic');
export const busyHandsPublished = lab => busyHands(lab, 'published');

/* The tutor's own card takes room from the page, which changes which pages are in view. */
export async function itsOwnCardDoesNotSilenceIt(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release, size: 'phone', extra: { touch: true } });
    reply(lab, '[[focus p1 | Q1 | 3 equal groups contain 72 beads]] ' + LINE); lab.ai.times.respToken = 25; let out = LINE;
    for (const want of [0.68, 0.62]) {
      await page.evaluate(w => { tutorMarksClear(); const s = document.getElementById('viewerArea'); for (let y = 0; y < 3000; y += 6) { s.scrollTop = y; const a = s.getBoundingClientRect(), v = pages.map(p => { const r = p.wrap.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, a.bottom) - Math.max(r.top, a.top)); }), t = v.reduce((x, z) => x + z, 0); if (v[0] / t <= w) break; } }, want);
      const got = await ask(lab, page, Q); if (got !== LINE) out = got;
    }
    lab.ok(release + ': heard with the "Look here" card up', out === LINE, out); noErrors(lab, page); await page.context().close();
  }
}

export async function anOkayIsNotTheQuestion(lab) {
  const { page } = await begin(lab); reply(lab, LINE);
  await ask(lab, page, Q); await fresh(lab);
  // Timed as the service times them: the tutor's last words, then an "okay", both just after the question was handed over.
  const n = lab.ai.log.length, ms = Date.now() - lab.voice.calls.at(-1).at, at = (type, delta, a) => lab.voice.send({ type, delta, start_ms: ms + a, end_ms: ms + a + 200 });
  await at('session.input_transcript.delta', ' Why do we divide in question 3', 0); await lab.voice.send({ type: 'session.delegation.created', delegation: { id: 'dlg_okay', target: 'client' } });
  await at('session.output_transcript.delta', ' share them equally?', 1200); await at('session.input_transcript.delta', ' okay', 1500); await quiet(lab, page);
  const asked = /studentRequest\\":\\"([^\\]*)/.exec(JSON.stringify(lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1)?.body.input || ''))?.[1];
  lab.ok('the tutor is asked the question, not the "okay"', /divide in question 3/.test(asked || ''), asked); noErrors(lab, page);
}

/* A tutor that cannot answer says so, soon. A teacher who changes the notes meanwhile costs a repeat, never silence. */
export async function neverSilent(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release }); await page.evaluate(() => { LIVE_FIRST_REPLY_MS = 1500; });
    lab.ai.times.respFirst = 60000; const t = Date.now(); await lab.voice.ask(Q); const out = await saidBy(lab, t, 1, 6000);
    lab.ok(release + ': a tutor that hangs is said in words', /too long/i.test(words(out)), out); lab.ok(release + ': …and the lesson goes on', await lab.until(page, () => !liveTutor.working && liveTutor.phase === 'live', null, 3000), await status(page));
    await page.evaluate(() => { LIVE_FIRST_REPLY_MS = 15000; }); lab.ai.times.respFirst = 900; reply(lab, LINE);
    const again = await ask(lab, page, Q, async () => { await lab.wait(400); await page.evaluate(() => { teachingNotes = teachingNotes.concat({ id: 'n1', guidance: 'Draw a model first.' }); }); });
    lab.ok(release + ': notes changed while thinking: asked to say it again', /ask me that again/i.test(again), again); noErrors(lab, page); await page.context().close(); lab.ai.times.respFirst = 300;
  }
}

/* The question can finish after the voice has already handed it over. */
export async function theRestOfTheSentence(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release }); reply(lab, LINE); await page.evaluate(() => { LIVE_RESCUE_MS = 1200; });
    await fresh(lab); const since = Date.now(); await lab.voice.ask(' Is my working for'); await lab.wait(120); await lab.voice.ask(' the last part right', { delegate: false });
    lab.ok(release + ': a question finished late is still answered', words(await saidBy(lab, since, 2, 7000)) === LINE, said(lab, since)); noErrors(lab, page); await page.context().close();
  }
}

export async function troubleThatPasses(lab) {
  const { page } = await begin(lab, { start: false, size: 'ipad', extra: { touch: true } });
  const b = await page.locator('#liveStartBtn').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.touchscreen.tap(x, y); await lab.wait(150); await page.touchscreen.tap(x, y);
  lab.ok('two quick taps on Start are one lesson', await lab.until(page, () => liveTutor.phase === 'live', null, 9000) && lab.voice.calls.length === 1, await status(page));
  await page.evaluate(() => { const pc = liveTutor.pc; window.__s = 'disconnected'; Object.defineProperty(pc, 'connectionState', { configurable: true, get: () => window.__s }); pc.onconnectionstatechange(); window.__s = 'connected'; pc.onconnectionstatechange(); });
  lab.ok('"reconnecting" goes once it is back', !/reconnecting/i.test(await status(page)), await status(page));
  await page.evaluate(async () => { const a = liveTutor.audio, real = a.play; a.play = () => Promise.reject(new DOMException('no', 'NotAllowedError')); playLiveAudio(); await new Promise(r => setTimeout(r, 50)); a.play = real; });
  lab.ok('sound that is blocked is said', /Enable sound/.test(await status(page)), await status(page)); await page.locator('#livePlaybackBtn').click();
  lab.ok('…and goes once it is on', await lab.until(page, () => !/Enable sound/.test(document.getElementById('liveStatus').textContent), null, 3000), await status(page));
  await page.click('#liveEndBtn'); await lab.until(page, () => liveTutor.phase === 'idle');
  for (const [name, plan] of [['a microphone in use elsewhere', { fail: 'NotReadableError', text: 'Could not start audio source' }], ['a device that cannot be verified', null]]) {
    await page.evaluate(p => { window.__micPlan = p || {}; window.__noAppCheck = !p; }, plan); await go(lab, page, 6000);
    lab.ok(name + ' is said in plain words', !/audio source|ReCAPTCHA|appCheck\//i.test(await status(page)) && /try again/i.test(await status(page)), await status(page));
  }
  noErrors(lab, page);
}

/* Two published taps: the End button comes up under the same finger. */
export async function doubleTapPublished(lab) {
  const { page } = await begin(lab, { release: 'published', start: false, size: 'ipad', extra: { touch: true } });
  const b = await page.locator('#liveStartBtn').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.touchscreen.tap(x, y); await lab.wait(180); await page.touchscreen.tap(x, y);
  lab.ok('published: two quick taps on Start start a lesson', await lab.until(page, () => liveTutor.phase === 'live', null, 9000), await status(page)); noErrors(lab, page);
}
