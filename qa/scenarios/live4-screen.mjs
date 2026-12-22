import { begin, go, status, said, saidBy, quiet, ask, reply, noErrors, clean, fresh } from '../live-help.mjs';
const Q = '3 equal groups contain 72 beads';
const marks = page => page.evaluate(() => ({ focus: tutorFocusState.items.map(i => [i.page, i.quote, i.status]), lit: document.querySelectorAll('g[data-focus] rect').length, work: document.querySelectorAll('g[data-work]').length, step: !document.getElementById('workStep').hidden, card: document.getElementById('tutorFocus') && !document.getElementById('tutorFocus').hidden }));
async function tour(lab, release, size) {
  const { page } = await begin(lab, { release, size, extra: size === 'laptop' ? {} : { touch: true } });
  await lab.shot(page, release + '-' + size + '-listening');
  reply(lab, '[[focus p1 | Q1 | ' + Q + ']] [[work p1 200,250 | 3 groups = 72 | 1 group = 72 \u00f7 3 | 1 group = ?]] Three equal groups hold 72 beads altogether. What would you do to find one group?');
  const out = await ask(lab, page, ' Is my working for question 1 right');
  lab.ok(size + ' no marker is spoken and nothing is lost', out.join(' ') === 'Three equal groups hold 72 beads altogether. What would you do to find one group?', out);
  await lab.voice.say(out.join(' ')); await lab.wait(600); const m = await marks(page); lab.ok(size + ' the words are lit and the working is up', m.lit > 0 && m.work > 0, m); await lab.shot(page, release + '-' + size + '-marks-and-box'); lab.note(size + ' off the side', await lab.sideways(page));
  if (await page.evaluate(() => buddyCoversPage())) { await page.evaluate(() => { document.getElementById('buddyBody').scrollTop = 9999; }); await lab.wait(300); await lab.shot(page, release + '-' + size + '-scrolled'); const b = page.locator('.focusShow').first(); if (await b.count()) { await b.click(); await lab.wait(900); await lab.shot(page, release + '-' + size + '-show-page'); lab.ok(size + ' Show page keeps the lesson going', await page.evaluate(() => liveTutor.phase === 'live'), await status(page)); await page.click('#buddyFab'); await lab.wait(300); } }
  await page.evaluate(() => { document.getElementById('buddyBody').scrollTop = 0; }); await page.locator('#liveEndBtn').click(); await lab.until(page, () => liveTutor.phase === 'idle'); await lab.wait(400);
  const left = await marks(page); lab.ok(size + ' End takes the marks off the page', !left.lit && !left.work && !left.focus.length && !left.step, left); lab.note('box still open after End', await page.evaluate(() => mthPad.open)); await lab.shot(page, release + '-' + size + '-ended');
  noErrors(lab, page);
}
export async function phoneClassic(lab) { await tour(lab, 'classic', 'phone'); }
export async function phonePublished(lab) { await tour(lab, 'published', 'phone'); }
export async function ipadClassic(lab) { await tour(lab, 'classic', 'ipad'); }
export async function ipadPublished(lab) { await tour(lab, 'published', 'ipad'); }
export async function laptopClassic(lab) { await tour(lab, 'classic', 'laptop'); }

/* Awkward markers, awkward streams. */
export async function awkwardMarkers(lab) {
  const { page } = await begin(lab); const tail = 'Three equal groups hold 72 beads altogether. What would you do to find one group?';
  const cases = { 'a marker in the middle': ['Three equal groups hold 72 beads altogether. [[focus p1 | Q1 | ' + Q + ']] What would you do to find one group?', tail], 'a marker that holds a full stop, in the middle': ['Three equal groups hold 72 beads altogether. Look here [[focus p1 | Q1 | How many beads. Are in each group]] and tell me the total.', 'Three equal groups hold 72 beads altogether. Look here and tell me the total.'], 'a marker never closed': [tail + ' [[focus p1 | Q1', tail], 'no space after it': ['[[focus p1 | Q1 | ' + Q + ']]' + tail, tail], 'capital and spaces': ['[[ FOCUS p1 | ' + Q + ' ]]\n\n' + tail, tail], 'an old point marker': ['[[point p1 100,200 circle]] ' + tail, tail], 'only a marker': ['[[focus p1 | Q1 | ' + Q + ']]', 'I could not read that clearly. Please say the question again.'], 'single brackets': ['[focus p1 | Q1 | ' + Q + '] ' + tail, tail], 'one long sentence': ['Three equal groups hold 72 beads altogether so what would you do to find one group?', 'Three equal groups hold 72 beads altogether so what would you do to find one group?'], 'a decimal and e.g.': ['The mass is 2.5 kg, e.g. two and a half bags. Now find 3 of them.', 'The mass is 2.5 kg, e.g. two and a half bags. Now find 3 of them.'], 'Chinese': ['\u5148\u770b\u4e00\u770b\u4e00\u5171\u6709\u591a\u5c11\u9897\u73e0\u5b50\uff0c\u7136\u540e\u60f3\u4e00\u60f3\u600e\u4e48\u5e73\u5747\u5206\u6210\u4e09\u7ec4\u3002\u4f60\u4f1a\u5148\u5199\u4ec0\u4e48\uff1f', '\u5148\u770b\u4e00\u770b\u4e00\u5171\u6709\u591a\u5c11\u9897\u73e0\u5b50\uff0c\u7136\u540e\u60f3\u4e00\u60f3\u600e\u4e48\u5e73\u5747\u5206\u6210\u4e09\u7ec4\u3002\u4f60\u4f1a\u5148\u5199\u4ec0\u4e48\uff1f'] };
  for (const [name, [text, want]] of Object.entries(cases)) { reply(lab, text); const out = await ask(lab, page, ' Is my working for question 1 right'); lab.ok(name, out.join(' ').replace(/\s+/g, ' ').replace('\u3002 ', '\u3002') === want, out); }
  noErrors(lab, page);
}
awkwardMarkers.limit = 200000;

/* A prepared hint racing the full check: only one may be heard. */
async function race(lab, release) {
  const { page } = await begin(lab, { release });
  const pack = { questions: [{ label: '1', summary: 'Beads in equal groups.', responses: [{ level: 'nudge', kind: 'hint', text: 'Prepared one: find the total number of beads first.', when: 'Starting' }, { level: 'nudge', kind: 'simpler', text: 'Prepared simple: count all of the beads together first.', when: 'x' }, { level: 'concepts', kind: 'hint', text: 'Prepared two: sharing equally means that you divide.', when: 'y' }] }] };
  const freshLine = 'Fresh answer: seventy two beads are shared by three groups. What would you write?'; reply(lab, freshLine, pack);
  await lab.until(page, () => /ready for a quicker/.test(document.getElementById('livePreparation').textContent), null, 15000);
  lab.note('first', await ask(lab, page, ' question 1'));
  for (const [name, decide, first] of [['prepared quick', 80, 300], ['prepared slow, check quick', 1100, 100], ['both land together', 900, 150], ['both land together again', 950, 200], ['prepared fails', 80, 300]]) {
    lab.ai.times.decide = decide; lab.ai.times.respFirst = first; if (name === 'prepared fails') lab.ai.decide = () => { throw lab.ai.fail(500, {}); };
    const since = Date.now(), n = lab.ai.log.length, out = await ask(lab, page, ' Could you explain why equal groups matter'); await lab.wait(1200); const all = said(lab, since).join(' ');
    lab.ok(release + ' ' + name + ': exactly one answer', all === freshLine || (/^Prepared/.test(all) && !/Fresh/.test(all) && (all.match(/Prepared/g) || []).length === 1), all); lab.note(all.slice(0, 40), lab.ai.log.slice(n).map(x => x.kind)); }
  // "okay" while the question is being looked up, with the tutor's last words still arriving
  await fresh(lab); lab.ai.decide = q => q.choices[0].value; lab.ai.times.decide = 1500; lab.ai.times.respFirst = 1200; const n = lab.ai.log.length, since = Date.now(); await lab.voice.ask(' Could you explain why equal groups matter'); await lab.voice.say(' would you write?'); await lab.voice.ask(' okay', { delegate: false }); await quiet(lab, page);
  const req = lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1), asked = req && /studentRequest\\":\\"([^\\]*)/.exec(JSON.stringify(req.body.input))?.[1];
  lab.ok(release + ' "okay" said over the tutor does not become the question', /equal groups matter/.test(asked || 'equal groups matter'), { asked, said: said(lab, since) });
  noErrors(lab, page);
}
export async function raceClassic(lab) { await race(lab, 'classic'); }
export async function racePublished(lab) { await race(lab, 'published'); }

/* ChatGPT out of credit, the teaching service away, everything away. */
export async function backups(lab) {
  const { page } = await begin(lab); const g = 'Gemini here: there are 72 beads altogether. What would you do next?';
  const old = lab.ai.responses; lab.ai.responses = () => { throw lab.ai.fail(429, { error: { code: 'insufficient_quota', message: 'quota' } }); }; lab.ai.gemini = r => r.json ? '{}' : g;
  let t = Date.now(), out = await ask(lab, page, ' Is my working for question 1 right'); lab.ok('out of credit: the backup is heard, once', out.join(' ') === g, out); lab.note('ms', Date.now() - t, lab.ai.log.map(x => x.kind));
  lab.offlineFns.add('studyBuddyTeach'); lab.ai.chat = () => { throw lab.ai.fail(429, { error: { code: 'insufficient_quota' } }); }; t = Date.now(); out = await ask(lab, page, ' Is my working for question 2 right'); lab.ok('teaching service away and out of credit: a backup is heard, once', out.join(' ') === g, out); lab.note('ms', Date.now() - t);
  lab.ai.gemini = () => { throw lab.ai.fail(500, {}); }; lab.offlineFns.add('*'); t = Date.now(); out = await ask(lab, page, ' Is my working for question 3 right'); lab.note('everything away, ms', Date.now() - t, out, await status(page)); lab.ok('everything away: one line says so', out.length === 1, out);
  lab.offlineFns.clear(); lab.ai.responses = old; reply(lab, 'Back again: there are 72 beads altogether. What would you do next?'); out = await ask(lab, page, ' Is my working for question 1 right'); lab.ok('and it recovers', /^Back again/.test(out.join(' ')), out);
  noErrors(lab, page);
}
