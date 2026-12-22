// Shared by qa/regress/look3*.mjs. Not a scenario file.
export const NAMES = ['Nan Hua High School Preliminary Examination 2025 P5 Mathematics Paper 2 (Structured and Long-Answer Questions) Booklet B'];
export const rows = page => page.evaluate(() => { let n = 0, foot = -1; for (const c of [...document.getElementById('wsTop').children].filter(c => c.offsetWidth).sort((a, b) => a.offsetTop - b.offsetTop)) { if (c.offsetTop >= foot) n++; foot = Math.max(foot, c.offsetTop + c.offsetHeight); } return n; });
export const over = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
