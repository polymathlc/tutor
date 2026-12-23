import { lane, calmLine, badLine } from '../r6-lanes.mjs';
export const twoCalm = lane([13001, 13002, 13003], calmLine, { teacher: true });
export const twoBad = lane([13011, 13012, 13013], badLine, { teacher: true, kids: 2 });
export const oldBesideNew = lane([13041, 13042, 13043], { ...calmLine, live: 0, say: 0, call: 0 }, { old: true, kids: 2, teacher: true });
