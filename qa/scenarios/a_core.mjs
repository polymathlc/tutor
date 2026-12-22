import { open, press, finished, seen, book, saved, clean, marks, four, row } from '../help.mjs';
const json = o => ({ 'Content-Type': 'application/x-ndjson' });

export async function streamedMarksEqualTheReply(lab) {
  marks(lab, p => four(p)); lab.ai.times.chatToken = 25;
  const { kid, id, page } = await open(lab, { pages: 7 });
  await press(page); const t = Date.now();
  await lab.until(page, () => marking.items.length > 0, null, 30000); lab.note('first mark after ms', Date.now() - t);
  await lab.wait(900); lab.note('mid', await seen(page)); await lab.shot(page, 'mid-run');
  lab.ok('ends', await finished(lab, page)); lab.note('all after ms', Date.now() - t);
  const s = await seen(page); lab.note(s);
  const want = Array.from({ length: 28 }, (_, i) => { const p = Math.floor(i / 4) + 1, q = i % 4 + 1; return 'p' + p + ' q' + (i + 1) + ' ' + (q === 3 ? 'wrong 0/2' : 'correct 2/2'); });
  lab.ok('marks are what the model said', JSON.stringify(s.items) === JSON.stringify(want), s.items);
  lab.ok('totals', /21/.test(s.tally) && /42 \/ 56/.test(s.score), [s.tally, s.score]);
  lab.ok('ticks', s.pins === 28, s.pins); lab.ok('bar gone', !s.bar);
  const b = await book(lab, kid); lab.ok('7 mistakes once each', b.length === 7 && new Set(b.map(x => x.key)).size === 7, b.map(x => x.key));
  await lab.wait(3500); const d = await saved(lab, id); lab.ok('saved score', d.score?.correct === 21 && d.score?.attempted === 28 && d.items.length === 28, d);
  await lab.shot(page, 'end');
  await page.click('.markTools .btnPrimary'); await lab.wait(500); await lab.shot(page, 'report'); await page.click('#repClose');
  const lo = page.locator('.markTools .btn', { hasText: 'Objective report' }); if (await lo.count()) { await lo.click(); await lab.wait(900); await lab.shot(page, 'objective'); }
  lab.note('calls', lab.asked.length, [...new Set(lab.asked.map(a => a.engine + a.stream))]);
  clean(lab, page);
}
export async function oddRows(lab) {
  const X = '<img src=x onerror="window.__x=1"><script>window.__x=2</script>', long = 'very long answer '.repeat(700);
  const rows = [
    row(1, 1, { number: 1, studentAnswer: 23, marks: '1.5/2', verdict: 'Partial ' }),
    row(1, 2, { number: '2', question: X, studentAnswer: X, feedback: X, answer: X, explanation: X, topic: X }),
    { number: '3', question: 'Only a question and an answer', answer: '5' },
    row(1, 4, { number: '4', marks: '2', at: 'nowhere' }),
    row(1, 4, { number: '4' }), 'a string', null, 7, [],
    row(1, 1, { number: '5', question: long, studentAnswer: long, feedback: long, explanation: long }),
    row(1, 1, { number: '6', question: 'Six asks something else here', page: 9, studentAnswer: '', verdict: 'wrong', marks: '0/3' }),
    row(1, 1, { number: '7', question: '找出下列句子中的错别字，并写出正确的字。', studentAnswer: '他门 → 他们 "引号" {括号} [x] \\ \n 换行', verdict: 'correct', marks: '3/3' }),
    row(1, 1, { number: '8', question: 'Eight is an option question', type: 'MCQ', options: ['A', { label: '1', text: 'x' }, null], option: 1, verdict: 'mostly right', marks: '1/2' }),
    row(1, 1, { number: '9', question: 'Nine has zero total', marks: '0/0', verdict: 'correct' }),
  ];
  marks(lab, p => p === 1 ? JSON.stringify({ questions: rows }) : p === 2 ? '{"questions":[]}' : '```json\n' + JSON.stringify({ note: 'x', questions: [row(3, 1), row(3, 2)] }) + '\n```\nNote: done.');
  const { kid, page } = await open(lab, { pages: 3, inkOn: [1, 3] });
  await press(page); lab.ok('ends', await finished(lab, page));
  const s = await seen(page); lab.note(s);
  lab.ok('nothing ran from the reply', !(await page.evaluate(() => window.__x)));
  lab.ok('each question once', new Set(s.items).size === s.items.length, s.items);
  lab.note('calls', lab.asked); lab.note('book', (await book(lab, kid)).map(b => [b.key, b.verdict, b.skipped]));
  await page.evaluate(() => { document.getElementById('buddyBody').scrollTop = 500; }); await lab.shot(page, 'odd-cards');
  await page.evaluate(() => openReport()); await lab.wait(300); await lab.shot(page, 'odd-report', { full: true });
  clean(lab, page);
}
/* The stream says "started", writes half a page, then goes silent (no beat). CLAUDE.md: "a stream that went quiet
   sends the same question to the callable at once". */
export async function deadAirAfterFirstWords(lab) {
  marks(lab, p => four(p)); const real = lab.services.studyBuddyAsk.handler; let n = 0;
  lab.services.studyBuddyAsk.handler = async (req, res) => {
    if (req.method === 'OPTIONS' || req.body?.action === 'warm' || !/picture is page/.test(req.body?.prompt || '')) return real(req, res);
    n++; res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/x-ndjson'); res.flushHeaders();
    res.write('{"type":"started"}\n'); res.write(JSON.stringify({ type: 'delta', delta: four(1).slice(0, 1200) }) + '\n');   // …and nothing more
  };
  try {
    const { page } = await open(lab, { pages: 1 }); await press(page);
    await lab.until(page, () => marking.items.length > 0, null, 9000); lab.note('early', (await seen(page)).items);
    lab.ok('ends', await finished(lab, page, 80000)); lab.note('streams', n, 'then', lab.asked.map(a => a.engine + ':' + a.stream));
    const e = await page.evaluate(() => { const x = window.aiEngines(); return { last: x.last, fellBack: x.fellBack, order: x.order, why: x.why, down: window.aiLeadDown() }; }); lab.note(e);
    lab.ok('ChatGPT is asked by the ordinary road when the stream goes quiet', lab.asked[0]?.engine === 'openai' && !lab.asked[0].stream, lab.asked);
    lab.ok('ChatGPT is not put away for ten minutes because one stream went quiet', !e.down, e);
    lab.note(page.logs.filter(l => /AI route|stream/i.test(l))); clean(lab, page);
  } finally { lab.services.studyBuddyAsk.handler = real; }
}
deadAirAfterFirstWords.limit = 170000;
export async function backupChangesTheMarks(lab) {
  // ChatGPT shows two questions, then breaks. Gemini marks them all differently: the paper must be Gemini's.
  marks(lab, (p, engine) => engine === 'gemini' ? JSON.stringify({ questions: [row(p, 1, { verdict: 'wrong', marks: '0/2' }), row(p, 2, { verdict: 'partial', marks: '1/2' })] }) : four(p));
  const real = lab.services.studyBuddyAsk.handler;
  lab.services.studyBuddyAsk.handler = async (req, res) => {
    const m = /picture is page (\d+)/.exec(req.body?.prompt || ''); if (!m) return real(req, res);
    res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/x-ndjson'); res.flushHeaders();
    res.write('{"type":"started"}\n'); res.write(JSON.stringify({ type: 'delta', delta: four(+m[1]).slice(0, 1500) }) + '\n'); await lab.wait(1500);
    res.end(JSON.stringify({ type: 'error', error: { code: 'upstream_quota', message: 'ChatGPT API error 429: the account is out of credit (quota).' } }) + '\n');
  };
  try {
    const { kid, page } = await open(lab, { pages: 2 }); await press(page);
    await lab.until(page, () => marking.items.length > 0, null, 9000); lab.note('early', (await seen(page)).items);
    lab.ok('ends', await finished(lab, page)); const s = await seen(page); lab.note(s);
    lab.ok('the backup’s marks, all of them', JSON.stringify(s.items) === JSON.stringify(['p1 q1 wrong 0/2', 'p1 q2 partial 1/2', 'p2 q5 wrong 0/2', 'p2 q6 partial 1/2']), s.items);
    lab.ok('four mistakes', (await book(lab, kid)).length === 4); clean(lab, page);
  } finally { lab.services.studyBuddyAsk.handler = real; }
}
