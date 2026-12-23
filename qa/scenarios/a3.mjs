import * as M from '../learn-more.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const crossMathsIpad = lim(lab => M.theCrossUnderTheNote(lab, 'math', { size: 'ipad' }));
export const crossSciencePhone = lim(lab => M.theCrossUnderTheNote(lab, 'science', { size: 'phone' }));
export const crossScienceLaptop = lim(lab => M.theCrossUnderTheNote(lab, 'science', { size: 'laptop', touch: false }));
export const staysWide = lim(lab => M.theBoxStays(lab, 'science', { size: 'ipadWide' }));
export const staysUpright = lim(lab => M.theBoxStays(lab, 'english', { size: 'ipad', engine: 'webkit' }));
export const drawnIpad = lim(lab => M.drawn(lab, { size: 'ipad' }));
export const againBoxWide = lim(lab => M.boxUnderTheHand(lab, 'science', 'ipadWide'));
