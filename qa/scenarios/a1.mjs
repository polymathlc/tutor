import * as M from '../learn-more.mjs';
import { asIGo, overThem } from '../learn-story.mjs';
const lim = (f, ms = 200000) => { f.limit = ms; return f; };
export const boxScienceWide = lim(lab => M.boxUnderTheHand(lab, 'science', 'ipadWide'));
export const boxEnglishUpright = lim(lab => M.boxUnderTheHand(lab, 'english', 'ipad', 'published'));
export const lateBox = lim(lab => M.boxForTheLastQuestion(lab, 'ipadWide'));
export const mishapsScience = lim(lab => M.mishaps(lab, 'science', { size: 'ipadWide' }));
export const goMathsPhone = lim(lab => asIGo(lab, 'math', { size: 'phone' }));
export const liveChinese = lim(lab => M.lesson(lab, 'chinese', { size: 'ipad' }));
