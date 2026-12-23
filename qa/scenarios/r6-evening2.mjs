import { evening } from '../r6-story.mjs';
export const bNewIpadMaths = lab => evening(lab, { release: 'published', size: 'ipadWide', tag: 'B' });
export const dNewLaptopScience = lab => evening(lab, { release: 'published', size: 'laptop', subject: 'science', touch: false, tag: 'D' });
bNewIpadMaths.limit = dNewLaptopScience.limit = 260000;
