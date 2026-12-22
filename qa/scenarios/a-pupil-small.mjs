import { crowd, Walk } from '../r3-look.mjs';
import { prep } from '../r3-prep.mjs';
import { book, sheet } from '../r3-steps.mjs';
export async function phone(lab) {
  const kid = await crowd(lab), set = await lab.page({ user: kid, size: 'laptop' }); await prep(lab, set); await set.context().close(); const w = new Walk(lab, (s, n) => s === 'phone' || /^(home|apps|more|upload|progress|mistakes|mistakes-tools|practice-open|practice-mcq|board|ws|marking|hints|ask|report|mathpad|mathpad-model|step-subs|quiz|model|consult|print|toast|quick|lo-report)$/.test(n));
  await Promise.all([['phone', [390, 844]], ['side', [844, 390]]].map(async ([n, size]) => { const p = await lab.page({ user: kid, size, engine: 'webkit' }); await w.go(p, n, book); await w.go(p, n, sheet(lab, 'ws0')); }));
  w.say();
}
phone.limit = 420000;
