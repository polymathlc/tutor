import { evening } from '../learn-story.mjs';
export const mathsOnAnIpad = lab => evening(lab, 'math', { size: 'ipad', engine: 'webkit' });
export const scienceOnAPhone = lab => evening(lab, 'science', { size: 'phone' });
mathsOnAnIpad.limit = scienceOnAPhone.limit = 170000;
