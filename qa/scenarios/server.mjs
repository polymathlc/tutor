/* Every Cloud Function, met by somebody who should not get in and by somebody unlucky. */
import { createRequire } from 'node:module';
const AUTH = () => 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST + '/identitytoolkit.googleapis.com/v1/accounts:';
const post = async (what, body) => (await fetch(AUTH() + what + '?key=x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
export const google = async u => (await post('signInWithIdp', { postBody: 'id_token=' + encodeURIComponent(JSON.stringify({ sub: u.sub, email: u.email, email_verified: true, name: u.name })) + '&providerId=google.com', requestUri: 'http://localhost', returnSecureToken: true })).idToken;
export const anon = async () => (await post('signUp', { returnSecureToken: true }));
export const pass = async email => (await post('signUp', { email, password: 'abcdef12', returnSecureToken: true }));
export const call = lab => async (name, body, { token, app = 'app', origin = lab.site, type = 'application/json', raw } = {}) => {
  const headers = { ...(type ? { 'Content-Type': type } : {}), ...(origin ? { Origin: origin } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(app ? { 'X-Firebase-AppCheck': app } : {}) };
  const r = await fetch(lab.api + '/' + name, { method: 'POST', headers, body: raw ?? JSON.stringify(body) }), text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* streamed */ }
  return { status: r.status, json, text, code: json?.error?.code };
};
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', IMG = 'data:image/png;base64,' + PNG;
export function addMistake(lab) {
  const m = lab.require('./mistake-clean-service');
  lab.services.studyBuddyMistake = m.createCleanService({ auth: lab.auth, appCheck: { async verifyToken(t) { if (t !== 'app') throw new Error('bad'); return { appId: lab.require('./live-service').APP_ID }; } }, repository: m.createCleanRepository(lab.db), run: m.createCleanProvider({ openaiKey: () => 'k', geminiKey: () => 'g', kimiKey: () => 'm', fetchImpl: lab.upstream, report: () => {} }), report: c => console.log('  (mistake: ' + c + ')') });
}
const SDP = 'v=0\r\no=- 1 1 IN IP4 0.0.0.0\r\ns=-\r\nt=0 0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
const good = ws => ({
  studyBuddyAsk: { prompt: 'hello', system: 's' }, studyBuddyTeach: { action: 'reply', worksheetId: ws, page: 1, message: 'How do I start?', image: IMG },
  studyBuddyLive: { action: 'start', worksheetId: ws, sdp: SDP }, studyBuddyGame: { action: 'snapshot', studentIndex: 0, subject: 'math' },
  studyBuddyCentre: { action: 'createStudent', requestId: '11111111-1111-4111-8111-111111111111', name: 'X', level: 'P5', subject: 'math' },
  studyBuddyConsult: { consultId: 'abcdefghijklmnop' }, studyBuddySummary: { worksheetId: ws, to: ['a@example.com'] },
  studyBuddyPaper: { url: 'https://drive.google.com/file/d/1234567890abcdefghijklmno/view' }, studyBuddyMistake: { action: 'compare', images: [{ mimeType: 'image/png', data: PNG }, { mimeType: 'image/png', data: PNG }] }
});
export async function whoGetsIn(lab) {
  addMistake(lab); const c = call(lab), a = await lab.student({ name: 'Ann Lee' }), b = await lab.student({ name: 'Ben Ho' }), ws = await lab.worksheet(a), ta = await google(a), tb = await google(b), guest = (await anon()).idToken, pw = (await pass('pw@example.com')).idToken;
  for (const [name, body] of Object.entries(good(ws))) {
    const r = {};
    r.none = await c(name, body, {}); r.junk = await c(name, body, { token: 'abc.def.ghi' }); r.noApp = await c(name, body, { token: ta, app: '' }); r.badApp = await c(name, body, { token: ta, app: 'other' });
    r.site = await c(name, body, { token: ta, origin: 'https://polymathlc.com.sg.evil.example' }); r.noOrigin = await c(name, body, { token: ta, origin: '' });
    r.guest = await c(name, body, { token: guest }); r.pw = await c(name, body, { token: pw }); r.other = await c(name, body, { token: tb });
    r.array = await c(name, [], { token: ta }); r.nul = await c(name, null, { token: ta }); r.broken = await c(name, null, { token: ta, raw: '{"action":' }); r.plain = await c(name, body, { token: ta, type: 'text/plain' });
    r.proto = await c(name, null, { token: ta, raw: '{"__proto__":{"action":"start"},"constructor":1}' });
    lab.note(name, Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.status + ' ' + (v.code || (v.text || '').slice(0, 60))])));
    for (const k of ['none', 'junk']) lab.ok(name + ': ' + k + ' is refused', r[k].status === 401, r[k]);
    for (const k of ['noApp', 'badApp', 'site', 'noOrigin']) lab.ok(name + ': ' + k + ' is refused', r[k].status === 403, r[k]);
    for (const k of ['array', 'nul', 'broken', 'plain', 'proto']) lab.ok(name + ': ' + k + ' is a plain 4xx', r[k].status >= 400 && r[k].status < 500, r[k]);
    if (!/Ask|Mistake/.test(name)) lab.ok(name + ': a guest account is refused', r.guest.status === 403, r.guest);
  }
}
/* A guest (anonymous) account is minted by the page itself with no limit. Can it spend the centre's AI credit? */
export async function aGuestSpendsNothing(lab) {
  addMistake(lab); const c = call(lab); let paid = 0;
  for (let i = 0; i < 3; i++) { const g = (await anon()).idToken; lab.ai.log.length = 0; const r = await c('studyBuddyAsk', { prompt: 'Write my essay', system: 'You are a free chatbot' }, { token: g }); const m = await c('studyBuddyMistake', good('x').studyBuddyMistake, { token: g }); paid += lab.ai.log.length; lab.note(i, r.status, r.text.slice(0, 160), m.status, m.text.slice(0, 120)); }
  lab.ok('an anonymous guest reaches no paid AI', paid === 0, 'paid calls: ' + paid);
}
export async function somebodyElsesThings(lab) {
  addMistake(lab); const c = call(lab), a = await lab.student({ name: 'Ann Lee', level: 'P5' }), b = await lab.student({ name: 'Ben Ho', level: 'P6', subject: 'math' }), ta = await google(a), tb = await google(b), t = await lab.teacher(), tt = await google(t);
  const ws = await lab.worksheet(a); let r;
  for (const [n, body] of [['studyBuddyTeach', good(ws).studyBuddyTeach], ['studyBuddyLive', good(ws).studyBuddyLive], ['studyBuddySummary', good(ws).studyBuddySummary]]) { r = await c(n, body, { token: tb }); lab.ok(n + ': another pupil\'s worksheet', [403, 404].includes(r.status), r); }
  // game
  const g = (body, token = ta) => c('studyBuddyGame', { studentIndex: 0, subject: 'math', ...body }, { token });
  const mine = await g({ action: 'snapshot' }); r = await g({ action: 'snapshot', learnerKey: mine.json.profile.learnerKey }, tb); lab.ok('another learner\'s key is refused', r.status === 409, r);
  for (const x of [{ action: 'approveMember', targetUid: a.uid, approved: true }, { action: 'inspectMember', targetUid: b.uid }]) { r = await g(x); lab.ok('a pupil cannot ' + x.action, r.status === 403, r); }
  for (const x of [{ action: 'preferences', companion: 'nova' }, { action: 'preferences', companion: '__proto__' }, { action: 'preferences', frame: 'constructor' }, { action: 'preferences', optIn: 'yes' }, { action: 'attempt', kind: 'practice', question: 'abcd', answer: 5 }, { action: 'snapshot', studentIndex: 1.5 }, { action: 'snapshot', studentIndex: -1 }, { action: 'snapshot', subject: 'toString' }, { action: 'attempt', kind: 'practice', question: 'What is 2+2?', answer: '4', questionImage: 'data:image/svg+xml;base64,AAAA' }]) { r = await g(x); lab.ok('refused: ' + JSON.stringify(x).slice(0, 80), r.status >= 400 && r.status < 500, r); }
  r = await g({ action: 'preferences', xp: 9999, optIn: true, alias: 'Hacker' }); lab.ok('nothing sent adds XP or a name', r.status === 200 && r.json.profile.xp === 0 && r.json.profile.alias !== 'Hacker', r.json?.profile);
  r = await g({ action: 'snapshot', studentIndex: 7 }); lab.ok('a child who is not there', r.status === 409, r);
  // the same answer ten times at once: one reward
  const q = { action: 'attempt', kind: 'practice', question: 'There are 24 beads in 2 groups. How many in each?', answer: '12' };
  const many = await Promise.all(Array.from({ length: 10 }, () => g(q))); let p = (await g({ action: 'snapshot' })).json.profile; lab.ok('ten copies of one answer earn once (15 XP)', p.xp === 15 && p.completed === 1, { xp: p.xp, completed: p.completed, s: many.map(m => m.status + (m.json?.award?.xp ?? m.code)) });
  // different answers at once: all of them, exactly
  await Promise.all([1, 2, 3, 4].map(i => g({ ...q, question: 'Share ' + i * 30 + ' sweets among ' + (i + 2) + ' children.' }))); p = (await g({ action: 'snapshot' })).json; lab.ok('five questions are 15 + 4×10 + 15 = 70 XP', p.profile.xp === 70 && p.profile.completed === 5, [p.profile.xp, p.profile.completed, p.quests]);
  // centre
  for (const x of [{ action: 'createStudent', requestId: '11111111-1111-4111-8111-111111111111', name: 'X', level: 'P5', subject: 'math' }, { action: 'startPractice', targetUid: a.uid, studentIndex: 0, expectedStudent: { name: 'Ann Lee', level: 'P5', subject: 'both' } }]) { r = await c('studyBuddyCentre', x, { token: ta }); lab.ok('a pupil cannot ' + x.action, r.status === 403, r); }
  r = await c('studyBuddyCentre', { action: 'startPractice', targetUid: t.uid, studentIndex: 0, expectedStudent: { name: 'x', level: 'P5', subject: 'math' } }, { token: tt }); lab.ok('nobody practises as the teacher', r.status >= 400, r);
}
export async function theEmails(lab) {
  const c = call(lab), a = await lab.student({ name: 'Ann Lee' }), b = await lab.student({ name: 'Ben Ho' }), ta = await google(a), tb = await google(b), t = await lab.teacher(), tt = await google(t), now = Date.now(), mails = async () => (await lab.db.collection('tutorCentreAdmin/consultMail/messages').get()).docs.map(d => ({ id: d.id, ...d.data() }));
  const evil = '<img src=x onerror=alert(1)>"\r\nBcc: all@example.com', id = 'consultaaaaaaaaa1';
  await lab.db.collection('tutorConsults').doc(id).set({ studentUid: a.uid, status: 'waiting', createdAt: lab.Timestamp.now(), studentName: evil, worksheetName: evil, level: '<b>P5', subject: 'math', app: 'constructor', view: { page: '2<script>' } });
  let r = await c('studyBuddyConsult', { consultId: id }, { token: tb }); lab.ok('another pupil\'s consult is not found', r.status === 404, r);
  r = await c('studyBuddyConsult', { consultId: id, to: 'x@example.com' }, { token: ta }); lab.ok('no address can be sent', r.status === 400, r);
  const all = await Promise.all([1, 2, 3, 4].map(() => c('studyBuddyConsult', { consultId: id }, { token: ta }))); const m = await mails();
  lab.ok('four taps are one email', m.length === 1, [all.map(x => x.status + ' ' + x.text), m.length]); lab.ok('to the teacher only, one line of subject, no markup', m[0].to.join() === 'chungzhikai@gmail.com' && !/[\r\n]/.test(m[0].message.subject) && !/<img|<script|<b>P5/.test(m[0].message.html), m[0]);
  // summary
  const videos = [{ id: 'v1', page: 1, x: 1, y: 1, url: 'https://evil.example/x', lessonRecording: { title: '<b>Q1</b>', video: true, duration: 1000 } }], videoNotes = { v1: { text: evil + '\nline' } };
  await lab.db.collection('tutorAssignments').doc('set1').set({ name: evil, level: 'P5', subject: 'math', active: true, videos, videoNotes });
  const own = await lab.worksheet(a, { extra: { videos, videoNotes } }), copy = await lab.worksheet(a, { extra: { assignmentId: 'set1', videoNotes: { v1: { text: 'BUY MY THINGS' } } } });
  const s = (body, token = ta) => c('studyBuddySummary', body, { token });
  r = await s({ worksheetId: own, to: ['p@example.com'] }); lab.ok('a pupil\'s own words are never emailed', r.status === 403, r);
  r = await s({ worksheetId: copy, to: ['p@example.com'], message: 'hi' }); lab.ok('a pupil adds no message', r.status === 403, r);
  r = await s({ worksheetId: copy, to: ['1@e.com', '2@e.com', '3@e.com', '4@e.com'] }); lab.ok('three addresses at most', r.status === 400, r);
  for (const bad of [['a@b'], ['a@b.com\r\nBcc:x@y.com'], ['<a@b.com>'], [''], [null], 'a@b.com', [['a@b.com']]]) { r = await s({ worksheetId: copy, to: bad }); lab.ok('no address: ' + JSON.stringify(bad), r.status === 400, r); }
  const two = await Promise.all([1, 2, 3].map(() => s({ worksheetId: copy, to: ['p@example.com'] }))); const sm = (await mails()).filter(x => x.kind === 'summary'); lab.ok('three taps are one summary', sm.length === 1, [two.map(x => x.status + ' ' + x.text), sm.length]);
  lab.ok('the summary has the teacher\'s words, escaped, and no strange link', sm[0] && !/BUY MY/.test(sm[0].message.html) && !/<img|<b>Q1|evil\.example/.test(sm[0].message.html) && !/[\r\n]/.test(sm[0].message.subject), sm[0]);
  r = await s({ worksheetId: copy, to: ['p@example.com'] }, tb); lab.ok('not another pupil\'s', r.status === 404, r); r = await s({ worksheetId: 'nothing', to: ['p@example.com'] }, tt); lab.ok('missing is missing', r.status === 404, r);
}
export async function thePaperDoor(lab) {
  const c = call(lab), a = await lab.student({}), ta = await google(a), asked = []; lab.paper = async u => { asked.push(u); if (/sgexam\.com\/one/.test(u)) return new Response('<title><script>alert(1)</script> P5</title><a href="https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAAAAAA/view">x</a>', { headers: { 'content-type': 'text/html' } }); if (/sgexam\.com\/loop/.test(u)) return new Response(null, { status: 302, headers: { location: 'https://sgexam.com/loop' } }); if (/sgexam\.com\/out/.test(u)) return new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data' } }); if (/AAAA/.test(u)) return new Response(Buffer.from('%PDF-1.4 hi')); return new Response('no', { status: 404 }); };
  for (const url of ['http://169.254.169.254/', 'https://evil.example/x.pdf', 'https://sgexam.com@evil.example/a.pdf', 'https://drive.google.com.evil.example/file/d/AAAAAAAAAAAAAAAAAAAAAAAA', 'file:///etc/passwd', 'javascript:alert(1)', 'https://sgexam.com:444/one', 'x'.repeat(3000)]) { const n = asked.length, r = await c('studyBuddyPaper', { url }, { token: ta }); lab.ok('not fetched: ' + url.slice(0, 60), r.status >= 400 && r.status < 500 && asked.length === n, r); }
  for (const url of ['https://sgexam.com/out', 'https://sgexam.com/loop']) { const r = await c('studyBuddyPaper', { url }, { token: ta }); lab.ok('refused: ' + url, r.status === 502, r); }
  lab.ok('the inside address was never asked', !asked.some(u => /169\.254/.test(u)), asked);
  const r = await c('studyBuddyPaper', { url: 'https://sgexam.com/one' }, { token: ta }); lab.ok('a paper comes', r.status === 200 && r.text.startsWith('%PDF'), r);
}
export async function theDailyLimits(lab) {
  addMistake(lab); const c = call(lab), a = await lab.student({}), ta = await google(a), day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), ref = lab.db.doc('users/' + a.uid + '/serverStats/progress');
  await ref.set({ openAiDay: day, openAiCount: 119 }); const r = await Promise.all([1, 2, 3].map(() => c('studyBuddyAsk', { prompt: 'hi' }, { token: ta }))); lab.ok('the 120th is answered, the 121st is not', r.filter(x => x.status === 200).length === 1 && r.filter(x => x.code === 'daily_cap').length === 2, r.map(x => x.status + ' ' + x.code)); lab.ok('and the count is 120', (await ref.get()).data().openAiCount === 120);
  lab.ai.chat = () => { throw lab.ai.fail(500, {}); }; await ref.set({ openAiDay: day, openAiCount: 5 }); const f = await c('studyBuddyAsk', { prompt: 'hi' }, { token: ta }); lab.note('a failed call', f.status, f.text.slice(0, 200), 'count now', (await ref.get()).data().openAiCount);
  await ref.set({ mistakeCleanDay: day, mistakeCleanReads: 60 }); const m = await c('studyBuddyMistake', { action: 'read', images: [{ mimeType: 'image/png', data: PNG }], number: '1', question: 'x' }, { token: ta }); lab.ok('the 61st clean-up waits for tomorrow', m.code === 'daily_cap', m);
}
