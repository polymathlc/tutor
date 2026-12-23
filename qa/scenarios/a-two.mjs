import { asIGo, overThem } from '../learn-story.mjs';
export const goMathsPhone = lab => asIGo(lab, 'math', { size: 'phone' });
export const againScienceIpad = lab => overThem(lab, 'science', { size: 'ipad', engine: 'webkit' });
goMathsPhone.limit = againScienceIpad.limit = 170000;
