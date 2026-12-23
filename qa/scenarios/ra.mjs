import { lane, onePaper } from '../r6-lanes.mjs';
const duo = { ...onePaper, duo: 26, same: 6 };
export const duoCalm = lane([15001, 15002, 15003], duo, { kids: 2, steps: 130 });
export const duoSafari = lane([15021, 15022], duo, { engine: 'webkit', kids: 3, steps: 100, teacher: true });
