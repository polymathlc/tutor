import { asIGo, overThem } from '../learn-story.mjs';
export const goChineseIpad = lab => asIGo(lab, 'chinese', { size: 'ipad' });
export const againMathsPhone = lab => overThem(lab, 'math', { size: 'phone' });
goChineseIpad.limit = againMathsPhone.limit = 170000;
