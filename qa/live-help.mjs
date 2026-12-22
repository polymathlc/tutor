// Shared by the LIVE scenarios. Not a scenario file.
import { wait } from './lab.mjs';
// Every microphone stream the page is ever given, so a scenario can see it was let go.
const micSpy = () => { window.__mics = []; window.__toneOff = 0; const md = navigator.mediaDevices; if (!md) return; const real = md.getUserMedia.bind(md);
  md.getUserMedia = async c => { const plan = window.__micPlan || {}; if (plan.wait) await new Promise(r => setTimeout(r, plan.wait)); if (plan.fail) throw new DOMException(plan.text || 'no', plan.fail); const s = await real(c); window.__mics.push(s); return s; }; };
export async function begin(lab, { release = 'classic', size = 'ipadWide', ws = {}, user, start = true, extra = {} } = {}) {
  lab.release = release;
  const kid = user || await lab.student({ name: 'Caius Tan', level: 'P5' });
  const id = await lab.worksheet(kid, ws);
  const page = await lab.page({ user: kid, size, init: micSpy, ...extra });
  await lab.until(page, () => worksheets.length, null, 20000); await lab.openWs(page, id);
  await page.evaluate(() => openBuddy('live')); await wait(250);
  if (start) lab.ok(release + ': the lesson starts', await go(lab, page), await status(page));
  return { page, kid, id };
}
export async function go(lab, page, timeout = 20000) { await page.locator('#liveStartBtn').click({ timeout: 8000 }); return lab.until(page, () => liveTutor.phase === 'live', null, timeout); }
export const status = page => page.evaluate(() => { const n = document.getElementById('liveStatus'); return liveTutor.phase + ' | ' + (n ? n.textContent : ''); });
export const said = (lab, since = 0) => lab.voice.heard('session.commentary.append', since).map(e => e.content);
export async function saidBy(lab, since, n = 1, ms = 9000) { const t = Date.now(); while (Date.now() - t < ms) { if (said(lab, since).length >= n) break; await wait(60); } return said(lab, since); }
// The teaching service allows 12 paid turns a minute; a scenario asks faster than a child does.
export async function fresh(lab) { for (const c of ['studyBuddyLiveLimits']) for (const d of await lab.db.collection(c).listDocuments()) for (const s of await d.listCollections()) if (/usage/i.test(s.id)) for (const x of await s.listDocuments()) await x.delete(); }
export async function quiet(lab, page, ms = 15000) { await wait(400); await lab.until(page, () => !liveTutor.working, null, ms); await wait(350); }
// One question, start to finish: everything the voice is handed to say.
export async function ask(lab, page, text, opts) { await fresh(lab); const since = Date.now(); await lab.voice.ask(text, opts); await quiet(lab, page); return said(lab, since); }
export const micsOpen = page => page.evaluate(() => window.__mics.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length);
export const leases = async lab => (await lab.db.collection('studyBuddyLiveSessions').get()).size;
export const locks = async lab => (await lab.db.collection('studyBuddyLiveLimits').get()).docs.filter(d => d.data().currentLease).length;
export async function clean(lab, page, what) { const until = Date.now() + 5000; let n = [1, 1, 1]; while (Date.now() < until) { n = [page.isClosed() ? 0 : await micsOpen(page).catch(() => 0), await leases(lab), await locks(lab)]; if (!n[0] && !n[1] && !n[2]) break; await wait(150); } return lab.ok(what + ': microphone off, server lease and lock given back', !n[0] && !n[1] && !n[2], { micsOpen: n[0], leases: n[1], locks: n[2] }); }
// What the pupil's tutor answers with. The prepared pack is left as the lab has it unless told.
export function reply(lab, text, pack) { const old = lab.ai.responses; lab.ai.responses = body => { const f = body.text?.format?.name; if (f === 'teaching_pack') return pack ? JSON.stringify(pack) : old(body); if (f) return old(body); return typeof text === 'function' ? text(body) : text; }; }
// Call the repository's own handler from an override, so only the timing changes.
export const through = (lab, name, req) => new Promise((resolve, reject) => { let code = 200; const res = { on() {}, set() { return res; }, status(c) { code = c; return res; }, json(v) { resolve({ status: code, json: v }); return res; }, send() { resolve({ status: code, json: {} }); return res; } }; Promise.resolve(lab.services[name].handler(req, res)).catch(reject); });
export const noErrors = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
export const teachMsgs = lab => lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).map(x => { const s = JSON.stringify(x.body.input); return s.slice(-600); });
