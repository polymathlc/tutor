import { lane, onePaper } from '../r6-lanes.mjs';
const duo = { ...onePaper, duo: 26, same: 6 };
export const duoNewLook = lane([15011, 15012, 15013], duo, { release: 'published', kids: 1, steps: 130, teacher: true });
