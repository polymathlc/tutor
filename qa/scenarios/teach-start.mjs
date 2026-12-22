/* Eight pupils press Start it at the same moment, just after they signed in. Does every one of them get in? */
import * as K from '../teach-kit.mjs';
const { open, said, on, reach } = K;
async function round(lab, n, settle) {
  await lab.teacher(); await K.mine(lab, 'Beads paper'); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Beads paper'); await K.set(lab, T, 'Beads paper');
  const kids = await Promise.all(Array.from({ length: n }, (_, i) => lab.student({ name: 'Pupil ' + i, level: 'P5', subject: 'both' })));
  const spy = () => { window.__log = []; const t0 = performance.now(), say = m => window.__log.push(Math.round(performance.now() - t0) + ' ' + m); document.addEventListener('DOMContentLoaded', () => { for (const f of ['startAssignment', 'openLetGo', 'renderWorksheets', 'renderAssignments', 'loadWorksheets', 'openWorksheet']) { const real = window[f]; if (typeof real === 'function') window[f] = function (...a) { say(f + ' ' + a.map(x => typeof x === 'string' ? x.slice(0, 8) : typeof x).join()); return real.apply(this, a); }; } document.addEventListener('pointerdown', e => say('down ' + (e.target.textContent || e.target.tagName).slice(0, 20)), true); document.addEventListener('click', e => say('CLICK ' + (e.target.textContent || e.target.tagName).slice(0, 20) + ' seq ' + (typeof openSeq === 'undefined' ? '?' : openSeq)), true); }); };
  const Ps = await Promise.all(kids.map((k, i) => open(lab, k, { size: ['ipad', 'phone', 'laptop', 'ipadWide'][i % 4], engine: i % 4 === 0 ? 'webkit' : 'chromium', init: spy }))); await Promise.all(Ps.map(P => reach(lab, P, 'Beads paper'))); if (settle) await lab.wait(settle);
  await Promise.all(Ps.map(P => K.tap(P, 'Beads paper', 'Start it'))); const inn = await Promise.all(Ps.map(P => lab.until(P, () => view === 'ws' && currentDocId && pages.length && pages[0].canvas && pages[0].canvas.width > 50, null, 40000)));
  lab.ok('one press each, and all are in the paper', inn.every(Boolean), inn); for (const [i, P] of Ps.entries()) if (!inn[i]) { lab.note('pupil ' + i, await said(P), await P.evaluate(() => window.__log.slice(-30)), P.logs.slice(-6), 'copies', (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', kids[i].uid).get()).size); await lab.shot(P, 'start-' + i); await K.tap(P, 'Beads paper', 'Start it').catch(() => {}); lab.note('a second press', await lab.until(P, () => view === 'ws', null, 20000)); }
}
export async function atOnceA(lab) { await round(lab, 8, 0); }
export async function atOnceB(lab) { await round(lab, 8, 0); }
export async function atOnceC(lab) { await round(lab, 10, 0); }
export async function aLittleLaterA(lab) { await round(lab, 8, 2500); }
export async function aLittleLaterB(lab) { await round(lab, 10, 5000); }
