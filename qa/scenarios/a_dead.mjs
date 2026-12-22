import { open, press, finished, seen, book, saved, clean, marks, four, row } from '../help.mjs';
const json = o => ({ 'Content-Type': 'application/x-ndjson' });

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
