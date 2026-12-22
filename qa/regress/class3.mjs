/* 🙋 Found by reading the second round's fixes together: the teacher's own live tutor and a call, a recording kept on the device, and Back over My answers. */
import { open, said, mine, tap, reach } from '../help-teacher.mjs';
import { clean, consults, join, linked, ask, pupil, slowCam, lit } from '../class-help.mjs';

/* A call ends the teacher's own lesson with the machine, which heard the pupil and talked into the call. */
export async function theTeachersLiveTutorAndACall(lab) {
  await lab.teacher(); await mine(lab, 'Lesson paper', []); const T = await open(lab, lab.TEACHER, { size: 'laptop', init: slowCam }), a = await pupil(lab, 'Aisha Rahman'), live = async () => { await T.evaluate(() => { startLiveTutor(); }); return lab.until(T, () => liveTutor.phase === 'live', null, 20000); };
  await reach(lab, T, 'Lesson paper'); await tap(T, 'Lesson paper', 'Open'); await lab.wsReady(T); lab.ok('(the teacher tries the live tutor)', await live(), await T.evaluate(() => liveTutor.message)); await ask(lab, a.P); await join(T, 'Aisha'); lab.ok('it ends when he joins a pupil', await lab.until(T, () => !liveActive(), null, 8000)); lab.ok('the call connects', await linked(lab, a.P)); lab.ok('…with one microphone', await lab.until(T, () => window.__streams.filter(s => s.getTracks().some(t => t.readyState === 'live')).length === 1), await lit(T)); await T.locator('#consultRoom .cEnd').click();
  await lab.db.collection('tutorConsults').doc('leftaquestionaaa').set({ v: 1, status: 'question', studentUid: a.kid.uid, studentName: 'Question Kid', worksheetName: 'P', at: Date.now(), seen: Date.now(), question: { text: 'Why?', page: 1, ws: 'w', box: null, at: Date.now() } }); lab.ok('(and again)', await live(), await T.evaluate(() => liveTutor.message)); await T.locator('.consultAlert button', { hasText: 'Answer' }).click(); await T.locator('.caCard').waitFor(); lab.ok('it ends when he answers a question', await lab.until(T, () => !liveActive(), null, 8000)); clean(lab, T, a.P);
}
theTeachersLiveTutorAndACall.limit = 120000;

/* A recording that is only offered again is safe on the device: nothing else waits for it. */
export async function aRecordingOfferedAgainHoldsNothingUp(lab) {
  await lab.teacher(); const id = await mine(lab, 'Lesson paper', []), T = await open(lab, lab.TEACHER, { size: 'laptop' }); await lab.until(T, () => worksheets.some(w => w.name === 'Lesson paper')); await T.evaluate(async d => { await lessonRecovery('put', currentUser.uid + '/' + d, { id: 'v1abc', uid: currentUser.uid, docId: d, spot: { page: 1, x: 9, y: 9 }, blob: new Blob(['x'], { type: 'audio/webm' }), manifest: { version: 1, worksheetId: d, pdfHash: 'x', pageCount: 4, timeline: {}, backgrounds: [] }, duration: 4000 }); await lessonWaitingOffer(); }, id);
  lab.ok('it is offered', /Lesson paper/.test(await lab.text(T, '#lessonBar')), await lab.text(T, '#lessonBar')); const asks = () => T.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }); lab.ok('closing the page asks nothing', !await asks()); lab.ok('and practising as a pupil is not refused', !await T.evaluate(() => lessonBusy()));
  await T.route(/:9199\//, r => new Promise(() => {})); await T.click('#lessonRetryBtn'); await T.evaluate(() => { lessonPending.saving = true; }); lab.ok('while it is being sent, closing asks first', await asks()); clean(lab, T);
}

/* The browser's Back takes the window on top, whatever kind of window it is. */
export async function backClosesMyAnswers(lab) {
  const a = await pupil(lab, 'Aisha Rahman'), P = a.P, back = async () => { await P.goBack().catch(() => {}); await lab.wait(300); }; await P.evaluate(() => { document.getElementById('consultLogBtn').click(); }); lab.ok('(My answers is open over the paper)', await lab.until(P, () => document.querySelector('.caLib'))); await back(); lab.ok('Back closes My answers', await P.evaluate(() => view === 'ws' && !document.querySelector('.caLogBack')));
  await P.evaluate(() => { LoPractice.open({ title: 'Practice', groups: [], book: [] }); }).catch(() => {}); if (await P.evaluate(() => !!document.querySelector('.lpBack.open'))) { await back(); lab.ok('and the objectives window', await P.evaluate(() => view === 'ws' && !document.querySelector('.lpBack.open'))); }
  await back(); lab.ok('then the paper', await lab.until(P, () => view === 'home') && /index\.html|\/$/.test(P.url()), P.url()); clean(lab, P);
}
