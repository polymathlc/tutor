/* Tokens and calls for qa/scenarios of the EXTRAS area. Not a scenario file. */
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
export const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', IMG = 'data:image/png;base64,' + PNG;
export function addMistake(lab) {
  const m = lab.require('./mistake-clean-service');
  lab.services.studyBuddyMistake = m.createCleanService({ auth: lab.auth, appCheck: { async verifyToken(t) { if (t !== 'app') throw new Error('bad'); return { appId: lab.require('./live-service').APP_ID }; } }, repository: m.createCleanRepository(lab.db), run: m.createCleanProvider({ openaiKey: () => 'k', geminiKey: () => 'g', kimiKey: () => 'm', fetchImpl: lab.upstream, report: () => {} }), report: c => console.log('  (mistake: ' + c + ')') });
}
