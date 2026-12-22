/* Shared by qa/regress/class2*.mjs: a teacher, pupils and a real call between them. */
import { open } from './help-teacher.mjs';
export const clean = (lab, ...ps) => lab.ok('no script errors', !ps.flatMap(p => p.errors).length, ps.flatMap(p => p.errors));
export const consults = async lab => (await lab.db.collection('tutorConsults').get()).docs.map(d => ({ id: d.id, ...d.data() }));
export const pb = (p, t) => p.locator('#consultPanel button', { hasText: t }).first();
export const alertOf = (T, name) => T.locator('.consultAlert', { hasText: name });
export const join = async (T, name) => { const b = alertOf(T, name).locator('button', { hasText: 'Join' }); await b.waitFor({ timeout: 15000 }); await b.click(); };
export const linked = (lab, P) => lab.until(P, () => TutorConsult.state().student.connection === 'connected', null, 20000);
export const ask = async (lab, P) => { await P.locator('#consultBtn').evaluate(b => b.click()); await pb(P, 'Ask for help').click(); return lab.until(P, () => TutorConsult.state().student.status === 'waiting'); };
export async function pupil(lab, name, o = {}) { const kid = await lab.student({ name }), id = await lab.worksheet(kid, { name: name.split(' ')[0] + ' paper', pageCount: o.pages || 1 }), P = await open(lab, kid, { size: 'ipad', ...o }); await lab.openWs(P, id); return { P, kid, id }; }
/* Which button is really under the middle of this one: null when it can be pressed. */
export const covered = (p, sel, text) => p.evaluate(([s, t]) => { const b = [...document.querySelectorAll(s)].find(x => x.checkVisibility() && x.textContent.includes(t)); if (!b) return 'not there'; const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return hit === b || b.contains(hit) ? null : (hit ? hit.className || hit.id : 'off the screen'); }, [sel, text]);
/* A camera that takes `__camMs` to open, and a list of every stream it gave. */
export const slowCam = () => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.__streams = []; window.__camMs = 0; navigator.mediaDevices.getUserMedia = async c => { if (window.__camMs) await new Promise(r => setTimeout(r, window.__camMs)); const s = await g(c); window.__streams.push(s); return s; }; };
export const lit = p => p.evaluate(() => window.__streams.filter(s => s.getTracks().some(t => t.readyState === 'live')).length);
/* The whole page lives in a clock that is wrong by `off`. */
export const clock = off => `(() => { const off = ${off}, R = Date; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } window.Date = D; })()`;
