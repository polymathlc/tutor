import * as M from '../learn-more.mjs';
import { asIGo, overThem } from '../learn-story.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const hintsPhone = lim(lab => M.hintsOnly(lab, 'english', { size: 'phone' }));
export const hintsIpad = lim(lab => M.hintsOnly(lab, 'math', { size: 'ipad', engine: 'webkit' }));
export const mishapsMathsPhone = lim(lab => M.mishaps(lab, 'math', { size: 'phone' }));
export const goScienceLaptop = lim(lab => asIGo(lab, 'science', { size: 'laptop', touch: false }));
export const againEnglish = lim(lab => overThem(lab, 'english', { size: 'ipadWide', release: 'published' }));
export const liveEnglishLaptop = lim(lab => M.lesson(lab, 'english', { size: 'laptop', touch: false, release: 'published' }));
