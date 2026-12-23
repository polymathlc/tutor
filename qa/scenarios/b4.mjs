import * as M from '../learn-more.mjs';
import { evening, asIGo, overThem } from '../learn-story.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const nudgesScience = lim(lab => M.nudgesOnly(lab, 'science', { size: 'smallPhone' }));
export const goEnglishSafari = lim(lab => asIGo(lab, 'english', { size: 'ipadWide', engine: 'webkit' }));
export const eveningChinesePhoneNew = lim(lab => evening(lab, 'chinese', { size: 'phone', release: 'published' }));
export const mishapsEnglishIpad = lim(lab => M.mishaps(lab, 'english', { size: 'ipad', release: 'published' }));
