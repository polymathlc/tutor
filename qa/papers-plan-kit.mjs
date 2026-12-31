/* 💳 Papers' plan in the lab: the centre's OWN server code and sign-in gate, from polymathlc/cer at one fixed commit,
   against the Firestore emulator and the stand-in Stripe that cer's own tests use. No key, no card, no real Stripe:
   checkout.stripe.com is a page made up here. Bump CER when papers-plan.js or access-gate.js changes there. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const CER = 'a4d62b0107e11466e646d7e2e83e8d60b2050b97';
const FILES = ['student/access-gate.js', 'student/email-sign-in.js', 'shop-function/functions/papers-plan.js', 'shop-function/functions/service.js', 'shop-function/functions/stripe.js', 'shop-function/functions/test/papers-fakes.js'];
const PAGES = 'https://polymathlc.github.io', PROJECT_PAGE = PAGES + '/tutor/papers.html', DAY = 86400000;
let dir = '';
async function cer() {
  if (dir) return dir;
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'cer-'));
  for (const f of FILES) {
    for (let i = 0; ; i++) {
      try { const r = await fetch(`https://raw.githubusercontent.com/polymathlc/cer/${CER}/${f}`); if (!r.ok) throw new Error(f + ' ' + r.status); fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true }); fs.writeFileSync(path.join(at, f), await r.text()); break; }
      catch (e) { if (i > 4) throw e; await new Promise(r => setTimeout(r, 1500)); }
    }
  }
  return dir = at;
}
const value = v => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(Math.round(v)) } : Array.isArray(v) ? { arrayValue: { values: v.map(value) } }
  : typeof v.toDate === 'function' ? { timestampValue: v.toDate().toISOString() } : typeof v === 'object' ? { mapValue: { fields: fields(v) } } : { stringValue: String(v) };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, value(v)]));
const plain = v => 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)])) : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain) : 'integerValue' in v ? Number(v.integerValue) : 'nullValue' in v ? null : Object.values(v)[0];

/** Opens the shop: the real service on the emulator, the stand-in Stripe, the real gate for every page of this scenario. */
export async function openShop(lab, { configured = true } = {}) {
  const at = await cer(), require = createRequire(path.join(at, 'shop-function/functions/papers-plan.js'));
  const P = require('./papers-plan.js'), { createHttp } = require('./service.js'), { stripeWithClock, answer } = require('./test/papers-fakes.js');
  const stripe = stripeWithClock({ start: Date.now() }), reports = [], asked = [];
  const plan = P.createPapersPlan({ store: P.createPapersStore(lab.db), stripe: stripe.client, http: createHttp(c => reports.push(c)), configured, now: stripe.now,
    verifyIdToken: t => lab.auth.verifyIdToken(t), report: c => reports.push(c) });
  // The lab's page has an address of its own; the server only knows the real one.
  lab.fn.papersPlan = async (body, req) => {
    asked.push(body); const sent = { ...body }, res = answer();
    if (sent.returnUrl) { const u = new URL(sent.returnUrl); sent.returnUrl = PAGES + '/tutor' + u.pathname; }
    await plan.papersPlan({ method: 'POST', body: sent, get: n => n.toLowerCase() === 'origin' ? PAGES : req.headers[n.toLowerCase()] }, res);
    return { status: res.statusCode, json: res.body };
  };
  // studentAccess, as the gate asks Firestore for it: closed to a signed-out read, and to everybody but its owner.
  lab.fn.qaAccess = async ({ url, method, token, body }) => {
    const uid = decodeURIComponent(/studentAccess\/([^?/]+)/.exec(url)[1]), who = token ? await lab.auth.verifyIdToken(token).catch(() => null) : null;
    if (!who || who.uid !== uid) return { status: 403, json: { error: { status: 'PERMISSION_DENIED' } } };
    const ref = lab.db.collection('studentAccess').doc(uid);
    if (method !== 'GET') await ref.set(plain({ mapValue: { fields: JSON.parse(body || '{}').fields || {} } }), { merge: true });
    const snap = await ref.get(); return snap.exists ? { status: 200, json: { name: url, fields: fields(snap.data()) } } : { status: 404, json: { error: { status: 'NOT_FOUND' } } };
  };
  lab.serve = async url => {
    const m = /^https:\/\/polymathlc\.github\.io\/cer\/student\/(access-gate|email-sign-in)\.js/.exec(url);
    if (m) return { contentType: 'text/javascript', body: fs.readFileSync(path.join(at, 'student', m[1] + '.js'), 'utf8') };
    if (url.startsWith('https://checkout.stripe.com/')) return { contentType: 'text/html', body: '<title>Stand-in card page</title><p id="standIn">The stand-in for Stripe’s card page.</p>' };
    return null;
  };
  const init = `(() => { const real = window.fetch.bind(window); window.fetch = (input, o = {}) => { const url = String(input && input.url || input);
    if (!/firestore\\.googleapis\\.com\\/v1\\/.*\\/studentAccess\\//.test(url)) return real(input, o);
    const h = o.headers || {}; return real('${lab.api}/qaAccess', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, method: o.method || 'GET', token: String(h.Authorization || '').replace(/^Bearer /, ''), body: o.body || '' }) }); }; })();`;
  const open = (o = {}) => lab.page({ path: '/papers.html', init, ...o });
  const member = async uid => (await lab.db.doc('trialSettings/papersPlan/members/' + uid).get()).data() || null;
  /* Stripe sends them back to papers.html?plan=…; the lab's papers.html is at another address. */
  const cameBack = async (page, how) => { await page.goto(lab.site + '/papers.html?plan=' + how, { waitUntil: 'load' }); };
  const phase = (page, want, ms = 20000) => lab.until(page, w => window.PolymathAccess && window.PolymathAccess.state.phase === w, want, ms);
  const approve = async (uid, record = {}) => { const r = { status: 'approved', parentName: 'Parent Tan', parentEmail: 'p@example.com', childCount: 1, children: [{ name: 'Caius Tan', level: 'P5', subjects: 'Maths' }], ...record }; await lab.db.collection('studentAccess').doc(uid).set(r); return plan.accessChanged(uid, r); };
  return { P, plan, stripe, reports, asked, open, member, cameBack, phase, approve, DAY, RETURN: PROJECT_PAGE };
}
/** From the prices to Stripe's page, as a parent does it. */
export async function toTheCard(lab, page) {
  await page.locator('.ppPay .ppGo').click(); await page.locator('.ppAgree input').check(); await page.locator('.ppGate > .ppGo').click();
  return page.waitForURL(/^https:\/\/checkout\.stripe\.com\//, { timeout: 15000 }).then(() => page.url().split('/').pop(), () => '');
}
