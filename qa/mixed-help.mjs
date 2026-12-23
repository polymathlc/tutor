/* Shared by the mixed-help scenarios: sound that really plays, a video solution, a recorded answer, and who is talking or listening. */
import { createHash } from 'node:crypto';
import { mine, set, reach, tap, open } from './help-teacher.mjs';
import { slowCam } from './class-help.mjs';
export function wav(seconds = 20) { const n = 8000 * seconds, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / 6) * 8000, 44 + i * 2); return b; }
export async function put(lab, name, buf, type) { const path = 'tutor-worksheets/' + name; await lab.bucket.file(path).save(buf, { contentType: type, metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); return 'https://firebasestorage.googleapis.com/v0/b/mathgen--app.firebasestorage.app/o/' + encodeURIComponent(path) + '?alt=media&token=tok'; }
/* The teacher's paper with one video solution on it, set for the class; and a pupil who has started it. */
export async function evening(lab, { size = 'ipad', guidance = 'method', seconds = 20, release, engine, T: want = true, subject = 'math' } = {}) {
  if (release) lab.release = release;
  await lab.teacher(); const pdf = await lab.pdf(3, { key: true }), id = await mine(lab, 'Beads paper', [4], { pdf, guidance, subject });
  const url = await put(lab, 'lesson-solution.wav', wav(seconds), 'audio/wav');
  const manifest = { version: 1, worksheetId: id, pdfHash: createHash('sha256').update(pdf).digest('hex'), pageCount: 4, backgrounds: [], timeline: { version: 1, duration: seconds * 1000, initial: { annotations: [], view: { page: 1, x: 0, y: 0, zoom: 1 } }, events: [] } };
  const mUrl = await put(lab, 'lesson-solution.json', Buffer.from(JSON.stringify(manifest)), 'application/json');
  await lab.db.collection('tutorWorksheets').doc(id).update({ videos: [{ id: 'v1abc', type: 'video', page: 1, x: 330, y: 90, label: 'Q1', url, ts: 1, lessonRecording: { version: 1, manifestUrl: mUrl, duration: seconds * 1000, pdfHash: manifest.pdfHash, title: 'Q1' } }] });
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Beads paper'); await set(lab, T, 'Beads paper');
  await lab.db.collection('tutorAssignments').doc(id).update({ guidance, guidanceLocked: true });
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), P = await open(lab, kid, { size, engine, init: slowCam });
  await reach(lab, P, 'Beads paper'); await tap(P, 'Beads paper', 'Start it'); await lab.wsReady(P);
  return { T, P, kid, id };
}
/* A question the pupil left has been answered: the card comes up by itself. */
export async function answered(lab, kid, n = 1, seconds = 20) {
  const url = await put(lab, 'lesson-consult-' + n + '.webm', wav(seconds), 'video/webm'), id = ('answered' + n + 'aaaaaaaaaaaaaa').slice(0, 20);
  await lab.db.collection('tutorConsults').doc(id).set({ v: 1, status: 'answered', studentUid: kid.uid, studentName: 'Caius Tan', worksheetName: 'Beads paper', at: Date.now(), answeredAt: lab.Timestamp.now(), question: { text: 'Why do we divide in question 2?', page: 1, ws: 'w', box: null, at: Date.now() }, reply: { url, path: '', mime: 'video/webm', ms: seconds * 1000, note: '', at: Date.now() } });
}
/* Everything that makes a sound or hears one, right now. */
export const air = page => page.evaluate(() => { const m = typeof lessonMedia === 'function' && lessonPlayback ? lessonMedia() : null, r = document.querySelector('.consultReplyPlayer video, .consultReplyPlayer audio, .caPlayMedia'); const on = x => !!x && !x.paused && !x.ended && x.currentTime > 0;
  return { live: liveTutor.phase, liveHears: !!liveTutor.stream && liveTutor.stream.getTracks().some(t => t.readyState === 'live' && t.enabled), solution: on(m), answer: on(r), consult: TutorConsult.state().student.status || '', voice: !!voice.on, mics: (window.__streams || []).filter(s => s.getAudioTracks().some(t => t.readyState === 'live' && t.enabled)).length }; });
export const playSolution = async (lab, P) => { await P.evaluate(() => document.querySelector('.vidPill').scrollIntoView({ block: 'center' })); await P.locator('.vidPill').first().click(); return lab.until(P, () => lessonPlayback && !lessonMedia().paused && lessonMedia().currentTime > 0, null, 10000); };
export const watch = async (lab, P) => { await P.locator('.consultReply button', { hasText: 'Watch' }).first().click(); return lab.until(P, () => { const v = document.querySelector('.consultReplyPlayer video'); return v && !v.paused && v.currentTime > 0; }, null, 10000); };
export const startLive = async (lab, P) => { await P.evaluate(() => openBuddy('live')); await P.locator('#liveStartBtn').click({ timeout: 8000 }); const ok = await lab.until(P, () => liveTutor.phase === 'live', null, 20000); await lab.wait(500); return ok; };
/* Boxes of the things that float, and which of them lie on each other. */
export const crossing = page => page.evaluate(() => { const names = { pad: '#mthPad', quiz: '#kwQuiz', chip: '#workStep', subs: '#liveSubs', consult: '#consultPanel', cards: '.consultReplies', player: '#lessonPlayer', toast: '#toast.show', foot: '#buddyFoot', live: '#liveEndBtn', liveMute: '#liveMuteBtn', fab: '#buddyFab', voice: '#voiceBar.on' }, b = {}; for (const [k, s] of Object.entries(names)) { const n = document.querySelector(s); if (n && n.checkVisibility({ visibilityProperty: true, opacityProperty: true })) { const r = n.getBoundingClientRect(); if (r.width > 2 && r.height > 2) b[k] = [r.left, r.top, r.right, r.bottom].map(Math.round); } }
  const out = []; const ks = Object.keys(b); ks.forEach((x, i) => ks.slice(i + 1).forEach(y => { const w = Math.min(b[x][2], b[y][2]) - Math.max(b[x][0], b[y][0]), h = Math.min(b[x][3], b[y][3]) - Math.max(b[x][1], b[y][1]); if (w > 4 && h > 4) out.push(x + '×' + y + ' ' + w + 'x' + h); })); return { out, b }; });
