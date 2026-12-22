// Helpers for the VOICE round-2 checks. Not a scenario file.
import { begin, go, status, said, saidBy, words, quiet, fresh, ask, reply, idle, held, openCalls, noErrors } from './live-help.mjs';
export const micSpy = () => { window.__mics = []; const md = navigator.mediaDevices; if (!md) return; const real = md.getUserMedia.bind(md);
  md.getUserMedia = async c => { const plan = window.__micPlan || {}; if (plan.wait) await new Promise(r => setTimeout(r, plan.wait)); if (plan.fail) throw new DOMException(plan.text || 'no', plan.fail); const s = await real(c); window.__mics.push(s); return s; }; };
export const LINE = 'Look at how many beads there are altogether. Then think about sharing them equally. What would you write first?';
let samplePdf;
export async function publishSample(lab, subject = 'math', pages = 2) {
  samplePdf = samplePdf || await lab.pdf(pages);
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' });
  const r = await T.evaluate(async ([p, s]) => { const t = await currentUser.getIdToken(); const x = await fetch('https://us-central1-mathgen--app.cloudfunctions.net/sampleMaterialsAdmin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ action: 'uploadWorksheet', subject: s, title: 'Sample division', level: 'P5', pdfBase64: p }) }); return x.status; }, [samplePdf.toString('base64'), subject]);
  await T.context().close(); return r;
}
export async function sample(lab, { size = 'laptop', subject = 'math', init, live = true, engine } = {}) {
  const S = await lab.page({ path: '/sample.html?subject=' + subject, signIn: false, size, init, ...(engine ? { engine } : {}) });
  if (live) await lab.until(S, () => /Listening/.test(document.getElementById('liveStatus').textContent), null, 25000);
  return S;
}
export const sampleState = S => S.evaluate(() => ({ status: document.getElementById('liveStatus').textContent, last: (document.querySelector('#conversation .message:last-child') || {}).textContent, start: !document.getElementById('start').hidden, stop: !document.getElementById('stop').hidden, mute: document.getElementById('mute').hidden ? null : document.getElementById('mute').textContent }));
