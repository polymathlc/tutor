import { crowd, Walk } from '../r3-look.mjs';
import { book, sheet } from '../r3-steps.mjs';
import { prep } from '../r3-prep.mjs';
/* The new look, as it would be when it is published. */
export async function thePreview(lab) {
  lab.release = 'published'; const kid = await crowd(lab), set = await lab.page({ user: kid, size: 'laptop' }); await prep(lab, set); await set.context().close(); const some = /^(home|home-mid|more|upload|progress|mistakes|mistakes-cards|practice-open|practice-mcq|practice-end|board|ws|marking|marking-mid|mark-choice|report|mathpad-model|step-subs|quiz|model|consult|quick|objective|hints|ask|live|print|lo-report|files|toast)$/;
  const w = new Walk(lab, (s, n) => s === 'laptop' ? /^(home|mistakes|ws|marking|live|report)$/.test(n) : some.test(n));
  await Promise.all([['phone', [390, 844], 'webkit'], ['ipad', [820, 1180], 'webkit'], ['laptop', [1366, 768], 'chromium']].map(async ([n, size, engine]) => { const p = await lab.page({ user: kid, size, engine }); await w.go(p, n, book); await w.go(p, n, sheet(lab, 'ws0')); }));
  w.say();
}
thePreview.limit = 480000;
