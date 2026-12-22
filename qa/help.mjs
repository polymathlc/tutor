// Shared by the SIGNIN scenarios. Made-up names only.
export const TWO = [{ name: 'Mei Ling Goh', level: 'P5', subject: 'both' }, { name: 'Jun Wei Goh', level: 'P3', subject: 'science' }];
export const outBtn = page => page.click('#signOutBtn');
export const isOut = (lab, page, t = 10000) => lab.until(page, () => typeof currentUser !== 'undefined' && !currentUser && document.getElementById('signedOutCard').checkVisibility(), null, t);
export const isIn = (lab, page, uid, t = 15000) => lab.until(page, u => typeof currentUser !== 'undefined' && currentUser && currentUser.uid === u && document.getElementById('homeSignedIn').checkVisibility(), uid, t);
// The next press of "Sign in with Google" picks this account.
export const pick = (page, u) => page.evaluate(x => { window.__qaUser = x; }, u && { sub: u.sub, email: u.email, name: u.name, uid: u.uid });
export async function inAs(lab, page, u) { await pick(page, u); await page.click('#signInBtn2'); const ok = await isIn(lab, page, u.uid); await lab.wait(700); return ok; }
export const saved = async (lab, id) => { const d = (await lab.db.collection('tutorWorksheets').doc(id).get()).data(); if (!d) return null; let b = {}; try { b = JSON.parse(d.body || '{}'); } catch { /* */ } return { ink: (b.annotations || []).length, bodyPath: d.bodyPath || '', chat: (b.chat || []).length }; };
export const toastNow = page => page.evaluate(() => document.getElementById('toast').classList.contains('show') ? document.getElementById('toast').textContent : '');
// Every toast text, in order.
export const spyToasts = page => page.evaluate(() => { window.__toasts = []; const t = document.getElementById('toast'); new MutationObserver(() => { if (window.__toasts.at(-1) !== t.textContent) window.__toasts.push(t.textContent); }).observe(t, { childList: true, characterData: true, subtree: true }); });
export const toasts = page => page.evaluate(() => window.__toasts || []);
export function dialogs(page, answer = false) { page.dialogs = []; page.answer = answer; page.on('dialog', d => { page.dialogs.push(d.type() + ': ' + d.message()); (page.answer ? d.accept() : d.dismiss()).catch(() => {}); }); }
// Everything a person can read on the screen now.
export const seen = page => page.evaluate(() => { const t = document.getElementById('toast'), shown = t && t.classList.contains('show') ? '' : (t ? t.textContent : ''); let s = document.body.innerText; if (shown) s = s.replace(shown, ''); return s.replace(/\s+/g, ' '); });
// The runner has no Apple fonts and falls back to a wide one. Arial is about as wide as the iPad's own.
export const appleWidth = page => page.addStyleTag({ content: ':root{--font:"Liberation Sans",Arial,sans-serif!important} body,button,input,select{font-family:"Liberation Sans",Arial,sans-serif!important}' });
// The other repository's half: polymathlc/anskey functions/live-class.js, action `study`.
export async function classPass(lab, { fam = 'fam1', kid = 'kid1', name = 'Aisha Rahman', level = 'P5', subject = 'math', pin = '4821', code = 'fam1_kid1.1.abcdefghij', delay = 300, claims } = {}) {
  const uid = 'office-' + fam + '-' + kid; const log = []; lab.passes = lab.passes || new Map(); lab.passes.set(pin, { uid, fam, kid, name, level, subject, code }); 
  lab.fn.ansKeyLiveClass = async (body, req) => {
    log.push(body); await lab.wait(delay);
    const err = (status, code, message) => ({ status, json: { error: { code, message } } });
    let who; try { who = await lab.auth.verifyIdToken(String(req.headers.authorization || '').replace('Bearer ', '')); } catch { return err(401, 'sign_in_required', 'Sign in first.'); }
    if (req.headers['x-firebase-appcheck'] !== 'app') return err(403, 'app_check_required', 'Refresh the page and try again.');
    const p = body.pin ? lab.passes.get(body.pin) : [...lab.passes.values()].find(x => x.code === body.code);
    if (!p) return body.pin ? err(403, 'pin_unknown', 'That PIN is not right. Check the four numbers your teacher gave you.') : err(403, 'pass_unknown', 'That link is not working any more. Ask your teacher for a new one.');
    await lab.db.collection('studentProfiles').doc(p.uid).set({ name: p.name, level: p.level, subject: p.subject, officeId: p.fam + '_' + p.kid, levelSource: 'office', tutorOnboard: { v: 2, parent: 'Class list', enrolled: true, payingFee: false, fee: '', at: new Date().toISOString(), students: [{ name: p.name, level: p.level, subject: p.subject }] } }, { merge: true });
    return { json: { token: await lab.auth.createCustomToken(p.uid, claims || { officePass: true, officeId: p.fam + '_' + p.kid }), me: { name: p.name, level: p.level } } };
  };
  return { uid, name, code, pin, log };
}
export const typePin = async (page, pin) => { await page.click('.opPin'); await page.keyboard.type(pin); await page.click('.opGo'); };
export const end = (lab, page) => { { const e = page.errors.filter(x => !/due to access control checks/.test(x)); lab.ok('no script errors', !e.length, e); } const l = page.logs.filter(x => !/dropbox|Failed to load resource|Service Worker registration blocked|preconnect/.test(x)); if (l.length) lab.note('logs', l.slice(0, 12)); if (page.leaks.filter(x => !/dropbox/.test(x)).length) lab.note('leaks', page.leaks); };
