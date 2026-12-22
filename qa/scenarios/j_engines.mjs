import { open, press, finished, seen, book, clean, marks, four, row } from '../help.mjs';
export async function onlyKimiAnswers(lab) {
  marks(lab, (p, e) => { if (e === 'openai') throw lab.ai.fail(429, { error: { code: 'insufficient_quota', message: 'quota' } }); if (e === 'gemini') throw lab.ai.fail(500, {}); return four(p); });
  const { kid, page } = await open(lab, { pages: 3 }); await press(page); const t = Date.now(); lab.ok('ends', await finished(lab, page, 60000)); const s = await seen(page); lab.note(Date.now() - t, 'ms', lab.asked.map(a => a.p + a.engine), s); lab.ok('12 questions, 3 mistakes', s.items.length === 12 && (await book(lab, kid)).length === 3); clean(lab, page);
}
export async function repliesCutOffOrNonsense(lab) {
  let n = 0; marks(lab, p => { if (p === 1) return four(1).slice(0, 1400); if (p === 2) return ++n < 3 ? 'Sorry, I cannot read this.' : four(2); return '{"questions":[' + JSON.stringify(row(3, 1)) + ',' + JSON.stringify(row(3, 1)) + ',' + JSON.stringify(row(3, 2)) + ']}'; });
  const { page } = await open(lab, { pages: 3 }); await press(page); await lab.wait(2500); lab.note('mid', (await seen(page)).items); lab.ok('ends', await finished(lab, page, 60000)); const s = await seen(page); lab.note(lab.asked.map(a => a.p + a.engine), s);
  lab.ok('page 1 says only partly read', /Page 1 — only partly/.test(s.strip[0]), s.strip); lab.ok('page 2 read at the third try; page 3’s repeat dropped', s.items.filter(i => /^p2/.test(i)).length === 4 && s.items.filter(i => /^p3/.test(i)).length === 2, s.items); await lab.shot(page, 'cut-page'); clean(lab, page);
}
