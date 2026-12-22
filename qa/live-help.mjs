// Shared by the live-lesson checks. Not a scenario file.
import { wait } from './lab.mjs';
// Every microphone stream the page is given, so a check can see it was let go. window.__micPlan makes the next one slow or refused.
const micSpy = () => { window.__mics = []; const md = navigator.mediaDevices; if (!md) return; const real = md.getUserMedia.bind(md);
  md.getUserMedia = async c => { const plan = window.__micPlan || {}; if (plan.wait) await new Promise(r => setTimeout(r, plan.wait)); if (plan.fail) throw new DOMException(plan.text || 'no', plan.fail); const s = await real(c); window.__mics.push(s); return s; }; };
export async function begin(lab, { release = 'classic', size = 'ipadWide', user, id, start = true, extra = {} } = {}) {
  lab.release = release;
  const kid = user || await lab.student({ name: 'Caius Tan', level: 'P5' }), ws = id || await lab.worksheet(kid);
  const page = await lab.page({ user: kid, size, init: micSpy, ...extra });
  await lab.openWs(page, ws); await page.evaluate(() => openBuddy('live'));
  if (start) lab.ok(release + ': the lesson starts', await go(lab, page), await status(page));
  return { page, kid, id: ws };
}
export async function go(lab, page, timeout = 20000) {
  await page.locator('#liveStartBtn').click({ timeout: 8000 });
  await lab.until(page, () => liveTutor.phase === 'live' || (liveTutor.phase === 'idle' && !/Ready|Allow|Connecting/.test(liveTutor.message)), null, timeout);
  await wait(450);          // an End this soon after Start is taken for the second tap of a double tap
  return page.evaluate(() => liveTutor.phase === 'live');
}
export const status = page => page.evaluate(() => liveTutor.phase + ' | ' + document.getElementById('liveStatus').textContent);
export const said = (lab, since = 0) => lab.voice.heard('session.commentary.append', since).map(e => e.content);
export const words = list => list.join(' ').replace(/\s+/g, ' ').trim();
export async function saidBy(lab, since, n = 1, ms = 9000) { const t = Date.now(); while (Date.now() - t < ms && said(lab, since).length < n) await wait(50); return said(lab, since); }
export async function quiet(lab, page, ms = 15000) { await wait(300); await lab.until(page, () => !liveTutor.working, null, ms); await wait(250); }
// The teaching service allows 12 paid turns a minute; a check asks faster than a child does.
export async function fresh(lab) { for (const d of await lab.db.collection('studyBuddyLiveLimits').listDocuments()) for (const s of await d.listCollections()) if (/usage/i.test(s.id)) for (const x of await s.listDocuments()) await x.delete(); }
export async function ask(lab, page, text, during) { await fresh(lab); const since = Date.now(); await lab.voice.ask(text); if (during) await during(since); await quiet(lab, page); return words(said(lab, since)); }
export const reply = (lab, text) => { const old = lab.ai.responses; lab.ai.responses = body => body.text?.format?.name ? old(body) : text; };
export const idle = (lab, page, ms = 12000) => lab.until(page, () => liveTutor.phase === 'idle', null, ms);
// What the server still holds for this account, and what the voice service still has open.
export const held = async lab => ({ sessions: (await lab.db.collection('studyBuddyLiveSessions').get()).size, locks: (await lab.db.collection('studyBuddyLiveLimits').get()).docs.filter(d => d.data().currentLease).length });
export const openCalls = lab => lab.voice.calls.filter(c => !c.closedBy && !lab.voice.events.some(e => e.id === c.id && e.type === 'session.close')).length;
export async function settled(lab, what, page) { let h; for (let i = 0; i < 50; i++) { h = { ...await held(lab), calls: openCalls(lab), mics: page && !page.isClosed() ? await page.evaluate(() => window.__mics.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length) : 0 }; if (!h.sessions && !h.locks && !h.calls && !h.mics) break; await wait(120); } return lab.ok(what + ': nothing is left open', !h.sessions && !h.locks && !h.calls && !h.mics, h); }
export const noErrors = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
