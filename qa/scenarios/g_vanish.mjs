import { teacherPage, pupilPage, paper, doc, copies, cardBtn, cardText, card, toastText, toasts, setPaper, reload, clean, keyBody } from '../teach.mjs';
const list = p => p.evaluate(() => ({ ws: worksheets.map(w => w.name), sets: assignments.map(a => a.name), cards: [...document.querySelectorAll('#wsList .wsCard')].map(c => c.querySelector('h3').textContent + ': ' + [...c.querySelectorAll('button')].slice(0, 1).map(b => b.textContent)) }));
async function run(lab, slow) {
  const T = await teacherPage(lab), kid = await lab.student(); await paper(lab, 'Set paper'); await reload(lab, T); await setPaper(T, 'Set paper'); await lab.until(T, () => window.__toasts.some(t => /Set at/.test(t)));
  await lab.worksheet(kid, { id: 'own1', name: 'Own paper', pdf: await lab.pdf(3), body: keyBody([], []) });
  const P = await pupilPage(lab, kid); if (slow) await P.route('http://127.0.0.1:8080/**', async r => { await lab.wait(slow); r.continue().catch(() => {}); });
  await cardBtn(P, 'Set paper', 'Start it'); await lab.wsReady(P, 40000); let gone = 0, tries = 0; const seen = [];
  for (const name of ['Set paper', 'Own paper']) for (const gap of [0, 0, 400, 1200, 2400, 2550, 2700, 3200]) {
    if (!await P.evaluate(() => view === 'ws')) { const b = card(P, name).locator('button', { hasText: 'Open' }); if (!await b.count()) { lab.note('no Open button for ' + name, await list(P)); await reload(lab, P); } await cardBtn(P, name, 'Open'); await lab.until(P, n => view === 'ws' && docName === n && !wsKey.scanPending && pages[0].canvas.width > 50, name, 30000); await lab.wait(400); }
    await lab.write(P, 1, [[60 + tries * 12, 420], [90 + tries * 12, 460]]); await lab.wait(gap); await P.click('#backBtn'); await lab.wait(2500 + (slow || 0) * 8); tries++;
    const s = await list(P), ok = s.ws.includes(name); if (!ok) gone++; seen.push([name, gap, ok ? 'there' : 'GONE', ok ? '' : s.cards]);
  }
  lab.note(seen); lab.ok('the paper is on the shelf every time a pupil writes and presses back', !gone, gone + ' of ' + tries); if (gone) await lab.shot(P, 'gone');
  await lab.wait(4000); const c = await copies(lab, kid.uid); lab.note('in the database', c.map(w => [w.name, w.id, JSON.parse(w.body || '{}').annotations?.length])); clean(lab, P);
}
export const writeAndPressBack = lab => run(lab, 0); writeAndPressBack.limit = 200000;
export const writeAndPressBackSlowNetwork = lab => run(lab, 250); writeAndPressBackSlowNetwork.limit = 280000;
export async function videoSaveThenBack(lab) {
  // the teacher: write, then a second write to the same paper, then back (what a video save does)
  const T = await teacherPage(lab); const id = await paper(lab, 'Teacher paper'); await reload(lab, T); let gone = 0; const seen = [];
  for (let i = 0; i < 6; i++) { if (!await card(T, 'Teacher paper').locator('button', { hasText: 'Open' }).count()) await reload(lab, T); await cardBtn(T, 'Teacher paper', 'Open'); await lab.wsReady(T); await lab.write(T, 1, [[60 + i * 12, 420], [90 + i * 12, 460]]); await lab.wait(i * 150); await T.click('#backBtn'); await T.evaluate(i => lessonVideosCommit(currentDocId, l => l), i); await lab.wait(2500); const s = await list(T); const ok = s.ws.includes('Teacher paper'); if (!ok) gone++; seen.push(ok); }
  lab.note(seen); lab.ok('the teacher\'s own paper stays on the shelf', !gone, gone + ' of 6'); clean(lab, T);
}
videoSaveThenBack.limit = 150000;
