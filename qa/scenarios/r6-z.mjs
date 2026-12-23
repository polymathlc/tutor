import { evening } from '../r6-story.mjs';
export const eClassicLaptopMaths = lab => evening(lab, { release: 'classic', size: 'laptop', touch: false, tag: 'E' });
export const fNewPhoneScience = lab => evening(lab, { release: 'published', size: 'phone', subject: 'science', tag: 'F' });
export const gClassicIpadScience = lab => evening(lab, { release: 'classic', size: 'ipadWide', subject: 'science', tag: 'G' });
eClassicLaptopMaths.limit = fNewPhoneScience.limit = gClassicIpadScience.limit = 260000;
