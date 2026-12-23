import { lane, calmLine, badLine } from '../r6-lanes.mjs';
export const twoCalm = lane([12001, 12002, 12003], calmLine, { teacher: true });
export const twoBad = lane([12011, 12012, 12013], badLine, { teacher: true, kids: 2 });
