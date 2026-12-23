import * as M from '../learn-more.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const bulbIpad = lim(lab => M.theBulbLeftInHerHand(lab, { size: 'ipadWide' }));
export const bulbPhone = lim(lab => M.theBulbLeftInHerHand(lab, { size: 'phone' }));
export const liveBoxMaths = lim(lab => M.liveBoxUnderTheHand(lab, 'math', { size: 'ipad' }));
export const liveBoxScience = lim(lab => M.liveBoxUnderTheHand(lab, 'science', { size: 'ipadWide' }));
export const modelIpad = lim(lab => M.model(lab, { size: 'ipad', engine: 'webkit' }));
export const goAndTalkScience = lim(lab => M.goAndTalk(lab, 'science', { size: 'ipadWide' }));
