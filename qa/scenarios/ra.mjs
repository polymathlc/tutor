import { lane, onePaper } from '../r6-lanes.mjs';
export const pairCalm = lane([14001, 14002, 14003], onePaper, { kids: 2, teacher: true });
export const pairNewLook = lane([14011, 14012, 14013], onePaper, { release: 'published', kids: 1, sizes: ['ipadWide', 'phone'] });
