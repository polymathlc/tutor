/* The rest of the stories played, for another day: they pass. Run some with qa/only.txt. */
import * as M from '../learn-more.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const hintsPhone = lim(lab => M.hintsOnly(lab, 'english', { size: 'phone' }));
export const nudgesScience = lim(lab => M.nudgesOnly(lab, 'science', { size: 'smallPhone' }));
export const restMaths = lim(lab => M.theRest(lab, 'math', { size: 'laptop', touch: false }));
export const goAndTalkMaths = lim(lab => M.goAndTalk(lab, 'math', { size: 'ipad' }));
