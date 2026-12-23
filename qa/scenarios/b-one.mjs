import { evening } from '../learn-story.mjs';
export const englishOnALaptop = lab => evening(lab, 'english', { size: 'laptop', touch: false });
export const chineseOnAWideIpad = lab => evening(lab, 'chinese', { size: 'ipadWide' });
englishOnALaptop.limit = chineseOnAWideIpad.limit = 170000;
