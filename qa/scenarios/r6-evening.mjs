/* An ordinary evening in the classic look. The story is qa/r6-story.mjs. */
import { evening } from '../r6-story.mjs';
const S = 'science';
export const aClassicIpadMaths = lab => evening(lab, { release: 'classic', size: 'ipad', tag: 'A' });
export const cClassicPhoneScience = lab => evening(lab, { release: 'classic', size: 'phone', subject: S, tag: 'C' });
aClassicIpadMaths.limit = cClassicPhoneScience.limit = 260000;
