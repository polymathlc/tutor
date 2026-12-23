import * as M from '../learn-more.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const restMaths = lim(lab => M.theRest(lab, 'math', { size: 'laptop', touch: false }));
export const restChinese = lim(lab => M.theRest(lab, 'chinese', { size: 'phone' }));
export const typingEnglish = lim(lab => M.typing(lab, 'english', { size: 'laptop', touch: false }));
export const liveBoxAgain = lim(lab => M.liveBoxUnderTheHand(lab, 'english', { size: 'ipadWide' }));
export const bulbAgain = lim(lab => M.theBulbLeftInHerHand(lab, { size: 'ipad' }));
