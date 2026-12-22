import { teacherPage, pupilPage, paper, doc, copies, cardBtn, cardText, card, toastText, toasts, setPaper, reload, clean, keyBody } from '../teach.mjs';
// Yesterday's papers, opened in a NEW session, written on, and left at once. Each try is a fresh page.
async function tries(lab, slow, n) {
  const T = await teacherPage(lab), kid = await lab.student(); const id = await paper(lab, 'Set paper'); await reload(lab, T); await setPaper(T, 'Set paper'); await lab.until(T, () => window.__toasts.some(t => /Set at/.test(t))); await lab.wait(500);
  const a = await doc(lab, 'tutorAssignments', id); await lab.worksheet(kid, { id: 'copy1', name: 'Set paper', pdf: await lab.pdf(3, { key: true }), pageCount: 4, body: keyBody([4]), extra: { assignmentId: id, sharedPdf: true, keyPages: [4], guidanceLocked: true, storagePath: a.storagePath } });
  await lab.worksheet(kid, { id: 'own1', name: 'Own paper', pdf: await lab.pdf(3), body: keyBody([], []) });
  const out = { 'Set paper': [], 'Own paper': [] }; let P = null, shot = false;
  for (let i = 0; i < n; i++) for (const name of ['Set paper', 'Own paper']) {
    P = await pupilPage(lab, kid); if (slow) await P.route('http://127.0.0.1:8080/**', async r => { await lab.wait(slow); r.continue().catch(() => {}); });
    await cardBtn(P, name, 'Open'); await lab.wsReady(P, 40000); await lab.wait(900); await lab.write(P, 1, [[60 + i * 14, 420], [90 + i * 14, 470]]); await lab.wait([0, 500, 1200][i % 3]); await P.click('#backBtn'); await lab.wait(3000 + slow * 6);
    const there = await P.evaluate(n => worksheets.some(w => w.name === n), name), t = await cardText(P, name); out[name].push(there ? 'there' : 'GONE');
    if (!there && !shot) { shot = true; await lab.shot(P, 'gone'); lab.note(name, 'card now', t); if (name === 'Set paper' && /Start it/.test(t || '')) { await cardBtn(P, name, 'Start it'); await lab.wsReady(P, 40000).catch(() => {}); await lab.wait(1500); lab.note('after pressing Start it, ink on the page', await P.evaluate(() => annotations.length), 'copies', (await copies(lab, kid.uid)).map(w => [w.id, w.name, JSON.parse(w.body).annotations.length])); await lab.shot(P, 'blank-copy'); } }
    await P.context().close();
  }
  lab.note(out); lab.ok('no paper disappears from the shelf when a pupil writes and presses back', !JSON.stringify(out).includes('GONE'), out);
}
export const newSessionFast = lab => tries(lab, 0, 6); newSessionFast.limit = 180000;
export const newSessionSlow = lab => tries(lab, 200, 5); newSessionSlow.limit = 240000;
