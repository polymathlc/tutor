import { crowd, Walk } from '../r3-look.mjs';
import { book, sheet } from '../r3-steps.mjs';
import { prep } from '../r3-prep.mjs';
export async function tablets(lab) {
  const kid = await crowd(lab), set = await lab.page({ user: kid, size: 'laptop' }); await prep(lab, set); await set.context().close(); const some = /^(home|more|upload|progress|mistakes|mistakes-tools|mistakes-cards|practice-open|practice-mcq|board|ws|marking|report|mathpad-model|step-subs|quiz|model|consult|quick|objective)$/;
  const w = new Walk(lab, (s, n) => s === 'ipad' || s !== 'laptop' && some.test(n) || s === 'laptop' && /^(home|progress|mistakes|practice-wrong|ws|report)$/.test(n));
  await Promise.all([['ipad', [820, 1180], 'webkit'], ['ipadWide', [1180, 820], 'webkit']].map(async ([n, size, engine]) => { const p = await lab.page({ user: kid, size, engine }); await w.go(p, n, book); await w.go(p, n, sheet(lab, 'ws0')); }));
  await Promise.all([['laptop', [1366, 768], 'chromium'], ['big', [2560, 1300], 'chromium']].map(async ([n, size, engine]) => { const p = await lab.page({ user: kid, size, engine }); await w.go(p, n, book); await w.go(p, n, sheet(lab, 'ws0')); }));
  w.say();
}
tablets.limit = 540000;
