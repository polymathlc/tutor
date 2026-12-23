import * as M from '../learn-more.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const partBIpad = lim(lab => M.partB(lab, { size: 'ipad' }));
export const partBPhone = lim(lab => M.partB(lab, { size: 'phone' }));
export const leavesIpadWide = lim(lab => M.whatAHintLeaves(lab, { size: 'ipadWide', shut: true }));
export const leavesIpad = lim(lab => M.whatAHintLeaves(lab, { size: 'ipad' }));
