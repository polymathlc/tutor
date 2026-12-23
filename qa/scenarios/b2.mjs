import * as M from '../learn-more.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const modelPhone = lim(lab => M.model(lab, { size: 'phone' }));
export const restMaths = lim(lab => M.theRest(lab, 'math', { size: 'laptop', touch: false }));
export const restChinese = lim(lab => M.theRest(lab, 'chinese', { size: 'phone' }));
export const goAndTalkMaths = lim(lab => M.goAndTalk(lab, 'math', { size: 'ipad' }));
