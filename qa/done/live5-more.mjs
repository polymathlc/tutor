import { begin, go, status, said, saidBy, quiet, ask, reply, noErrors, clean, fresh, micsOpen, leases, locks } from '../live-help.mjs';
const Q = '3 equal groups contain 72 beads', line = 'Three equal groups hold 72 beads altogether. What would you do to find one group?';
const seen = page => page.evaluate(() => worksheetContextPages({ max: 2, dominant: .7 }).map(p => p.num));

/* The tutor's own "Look here" card shrinks the page area; the pages in view change and its answer is thrown away. */
async function card(lab, release, size) {
  const { page } = await begin(lab, { release, size, extra: { touch: true } });
  reply(lab, '[[focus p1 | Q1 | ' + Q + ']] ' + line); lab.ai.times.respToken = 40;
  const share = () => page.evaluate(() => { const a = document.getElementById('viewerArea').getBoundingClientRect(); const v = pages.map(p => { const r = p.wrap.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, a.bottom) - Math.max(r.top, a.top)); }), t = v.reduce((x, y) => x + y, 0); return v[0] / t; });
  let lost = 0; const tried = [];
  for (const want of [.68, .62]) {
    await page.evaluate(w => { tutorMarksClear(); const s = document.getElementById('viewerArea'); for (let y = 0; y < 3000; y += 6) { s.scrollTop = y; const a = s.getBoundingClientRect(), v = pages.map(p => { const r = p.wrap.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, a.bottom) - Math.max(r.top, a.top)); }), t = v.reduce((x, z) => x + z, 0); if (v[0] / t <= w) break; } }, want); await lab.wait(500);
    const before = await seen(page), s = await share(), out = await ask(lab, page, ' Is my working for question 1 right'); const after = await seen(page);
    tried.push({ share: +s.toFixed(2), before, after, said: out }); if (out.join(' ') !== line) lost++;
  }
  lab.ok(release + ' ' + size + ': the tutor is heard when it lights words up between two pages', !lost, tried); await lab.shot(page, 'card-' + release + '-' + size); noErrors(lab, page);
}
export async function cardIpad(lab) { await card(lab, 'classic', 'ipad'); }
export async function cardWide(lab) { await card(lab, 'classic', 'ipadWide'); }
export async function cardPhone(lab) { await card(lab, 'classic', 'phone'); }
export async function cardPhonePublished(lab) { await card(lab, 'published', 'phone'); }

/* More things a pupil does while waiting. */
export async function whileWaiting(lab) {
  const { page } = await begin(lab, { size: 'ipad', extra: { touch: true } }); reply(lab, line); lab.ai.times.respFirst = 2200;
  const during = async (name, fn) => { await fresh(lab); const since = Date.now(); await lab.voice.ask(' Is my working for question 1 right'); await lab.wait(500); await fn(); await quiet(lab, page); lab.ok(name + ': the reply is said', said(lab, since).join(' ') === line, { said: said(lab, since), status: await status(page) }); };
  await during('typing an answer in a text box', async () => { await page.evaluate(() => setTool('text')); await lab.wait(100); const b = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + r.width * .3, r.top + r.height * .25]; }); await page.touchscreen.tap(...b); await lab.wait(200); await page.keyboard.type('72 / 3'); lab.note('typed', await page.evaluate(() => [editingId, annotations.filter(a => a.type === 'text').length])); });
  await page.keyboard.press('Escape'); await page.evaluate(() => { commitActiveTextEdit(); setTool('pen'); }); await lab.wait(300);
  await during('turning the iPad', async () => { await page.setViewportSize({ width: 1180, height: 820 }); });
  await page.setViewportSize({ width: 820, height: 1180 }); await lab.wait(600);
  await during('rubbing out / undo', async () => { await page.click('#undoBtn').catch(e => lab.note(e.message.split('\n')[0])); });
  await during('closing the Look here card or the box', async () => { await page.locator('#mthPad button[aria-label*=lose]').first().click({ timeout: 1500 }).catch(() => lab.note('no box')); });
  await during('nothing', async () => {});
  // short answers with nothing running
  for (const w of [' yes', ' 24', ' no']) { const out = await ask(lab, page, w); lab.ok('"' + w.trim() + '" on its own is answered', out.join(' ') === line, out); }
  noErrors(lab, page);
}
whileWaiting.limit = 200000;

/* An AI that never answers. */
async function hangs(lab, release) {
  const { page } = await begin(lab, { release }); const old = lab.ai.responses; lab.ai.times.respFirst = 60000; lab.ai.times.chatFirst = 60000; lab.ai.times.gemini = 60000;
  const t = Date.now(); await lab.voice.ask(' Is my working for question 1 right'); const seen = []; let last = '';
  while (Date.now() - t < 42000) { const s = await status(page); if (s !== last) { seen.push(Math.round((Date.now() - t) / 100) / 10 + 's ' + s); last = s; } if (said(lab, t).length) break; await lab.wait(250); }
  lab.note(release + ' seen', seen); lab.ok(release + ' something is said within 20 s', said(lab, t).length && Date.now() - t < 20000, { ms: Date.now() - t, said: said(lab, t) });
}
export async function hangsClassic(lab) { await hangs(lab, 'classic'); }
export async function hangsPublished(lab) { await hangs(lab, 'published'); }

/* With the teacher's notes readable, a prepared hint really does race the check. */
async function race(lab, release) {
  await lab.teacher(); const pack = { questions: [{ label: '1', summary: 'Beads in equal groups.', responses: [{ level: 'nudge', kind: 'hint', text: 'Prepared one: find the total number of beads first.', when: 'Starting' }, { level: 'nudge', kind: 'simpler', text: 'Prepared simple: count all of the beads together first.', when: 'x' }, { level: 'concepts', kind: 'hint', text: 'Prepared two: sharing equally means that you divide.', when: 'y' }] }] };
  const F = 'Fresh answer: seventy two beads are shared by three groups. What would you write?'; reply(lab, F, pack);
  const { page } = await begin(lab, { release }); await lab.until(page, () => /ready for a quicker/.test(document.getElementById('livePreparation').textContent), null, 15000);
  lab.note('notes ready', await page.evaluate(() => fastTutorReferencesReady())); lab.note('first', await ask(lab, page, ' question 1'));
  for (const [name, decide, first, hit] of [['prepared quick', 80, 300], ['prepared slow, check quick', 1000, 60], ['together', 850, 60], ['together 2', 820, 60], ['together 3', 790, 60], ['together 4', 760, 60], ['together 5', 730, 60], ['not prepared', 80, 300, 'no'], ['selector fails', 80, 300, 'err']]) {
    lab.ai.times.decide = decide; lab.ai.times.respFirst = first; lab.ai.decide = hit === 'err' ? () => { throw lab.ai.fail(500, {}); } : q => hit === 'no' ? q.choices[0].value : q.choices.at(-1).value;
    const since = Date.now(), n = lab.ai.log.length, out = await ask(lab, page, ' Could you explain why equal groups matter'); await lab.wait(1300); const all = said(lab, since).join(' '); const events = lab.voice.heard('session.commentary.append', since);
    lab.ok(release + ' ' + name + ': exactly one answer', all === F || pack.questions[0].responses.some(r => r.text === all), all); lab.note(name, all.slice(0, 26), (events[0]?.at || 0) - since + ' ms', lab.ai.log.slice(n).map(x => x.kind).join(',')); }
  await fresh(lab); lab.ai.decide = q => q.choices[0].value; lab.ai.times.decide = 1500; lab.ai.times.respFirst = 1500; const n = lab.ai.log.length, since = Date.now(); await lab.voice.ask(' Could you explain why equal groups matter'); const ms = Date.now() - lab.voice.calls.at(-1).at; await lab.voice.send({ type: 'session.output_transcript.delta', delta: ' would you write?', start_ms: ms + 3000, end_ms: ms + 3200 }); await lab.voice.send({ type: 'session.input_transcript.delta', delta: ' okay', start_ms: ms + 3300, end_ms: ms + 3400 }); await quiet(lab, page);
  const req = lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1), asked = req ? /studentRequest\\":\\"([^\\]*)/.exec(JSON.stringify(req.body.input))?.[1] : '(prepared)'; lab.note('asked', asked, said(lab, since));
  lab.ok(release + ' "okay" said over the tutor does not become the question', /equal groups matter|prepared/.test(asked), { asked, said: said(lab, since) });
  const again = await ask(lab, page, ' say that again'); lab.note('say that again', again); noErrors(lab, page);
}
export async function raceClassic(lab) { await race(lab, 'classic'); }
export async function racePublished(lab) { await race(lab, 'published'); }

/* On a phone: what can be pressed once the tutor has answered. */
export async function phoneButtons(lab) {
  const { page } = await begin(lab, { size: 'phone', extra: { touch: true } }); reply(lab, '[[focus p1 | Q1 | ' + Q + ']] [[work p1 200,250 | 3 groups = 72 | 1 group = ?]] ' + line); const out = await ask(lab, page, ' Is my working for question 1 right'); await lab.voice.say(out.join(' ')); await lab.wait(500);
  const top = sel => page.evaluate(s => { const n = document.querySelector(s); if (!n || !n.checkVisibility()) return 'hidden'; const r = n.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return n === e || n.contains(e) ? 'reachable' : 'under ' + (e ? (e.closest('[id]')?.id || e.className) : 'nothing (off screen)'); }, sel);
  const at = {}; for (const s of ['#liveEndBtn', '#liveMuteBtn', '.focusShow', '#workStep button']) at[s] = await top(s); lab.ok('phone: End, Mute, Show page and Next step can be pressed', Object.values(at).every(x => x === 'reachable'), at);
  const over = await page.evaluate(() => { const a = document.getElementById('liveSubs').getBoundingClientRect(), b = document.getElementById('workStep').getBoundingClientRect(); return { subs: [a.left, a.top, a.right, a.bottom].map(Math.round), step: [b.left, b.top, b.right, b.bottom].map(Math.round), hit: a.right > b.left && a.bottom > b.top && b.bottom > a.top }; }); lab.ok('phone: the step chip is not on top of the subtitles', !over.hit, over); await lab.shot(page, 'phone-buttons');
}
/* A science paper: the keyword box. */
export async function scienceBox(lab) {
  const { page } = await begin(lab, { size: 'ipad', ws: { subject: 'science', name: 'Water cycle' }, extra: { touch: true } }); reply(lab, 'Think about what the heat does to the water in the puddle. Where does it go?'); const out = await ask(lab, page, ' Is my answer for question 1 right'); await lab.until(page, () => kwQuiz.open, null, 6000); await lab.voice.say(out.join(' ')); await lab.wait(400); lab.ok('the keyword box opens', await page.evaluate(() => kwQuiz.open)); await lab.shot(page, 'science-box');
  await page.evaluate(() => stopLiveTutor('')); await lab.wait(700); noErrors(lab, page);
}
/* Two quick taps on Start. */
export async function doubleTapStart(lab) {
  for (const release of ['published', 'classic']) { const { page } = await begin(lab, { release, size: 'ipad', start: false, extra: { touch: true } }); const b = await page.locator('#liveStartBtn').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.touchscreen.tap(x, y); await lab.wait(180); await page.touchscreen.tap(x, y); const okay = await lab.until(page, () => liveTutor.phase === 'live', null, 6000); lab.ok(release + ': two quick taps on Start start a lesson', okay, await status(page)); await page.context().close(); await lab.wait(1500); for (const c of ['studyBuddyLiveLimits', 'studyBuddyLiveSessions']) for (const d of await lab.db.collection(c).listDocuments()) await d.delete(); }
}
