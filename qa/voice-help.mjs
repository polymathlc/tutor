// Helpers for the public sample page and the server checks of the voice area. Not a scenario file.
export const LINE = 'Look at how many beads there are altogether. Then think about sharing them equally. What would you write first?';
const AUTH = what => 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST + '/identitytoolkit.googleapis.com/v1/accounts:' + what + '?key=x';
const post = async (what, body) => (await fetch(AUTH(what), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
export const guestToken = async () => (await post('signUp', { returnSecureToken: true })).idToken;
export const googleToken = async u => (await post('signInWithIdp', { postBody: 'id_token=' + encodeURIComponent(JSON.stringify({ sub: u.sub, email: u.email, email_verified: true, name: u.name })) + '&providerId=google.com', requestUri: 'http://localhost', returnSecureToken: true })).idToken;
// One of our functions, called as a page calls it.
export async function call(lab, name, body, token) {
  const r = await fetch(lab.api + '/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: lab.site, 'X-Firebase-AppCheck': 'app', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }), text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* streamed */ } return { status: r.status, json, text, code: json?.error?.code };
}
let samplePdf;
export async function publishSample(lab, subject = 'math') {
  samplePdf = samplePdf || await lab.pdf(2);
  return call(lab, 'sampleMaterialsAdmin', { action: 'uploadWorksheet', subject, title: 'Sample division', level: 'P5', pdfBase64: samplePdf.toString('base64') }, await googleToken(await lab.teacher()));
}
export async function sample(lab, { size = 'laptop', init, live = true } = {}) {
  const S = await lab.page({ path: '/sample.html?subject=math', signIn: false, size, init });
  if (live) await lab.until(S, () => /Listening/.test(document.getElementById('liveStatus').textContent), null, 25000);
  return S;
}
export const card = S => S.evaluate(() => document.getElementById('liveStatus').textContent);
