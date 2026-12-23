/* The seeded driver of round 6, new seeds. */
import { lane, onePaper, calmLine, badLine } from '../r6-lanes.mjs';
export const classicAgain = lane([84001, 84002, 84003], { ...onePaper, start: 5, tJoin: 4, call: 2, tKey: 2.5, tLevel: 2.5 }, { kids: 2, teacher: true, steps: 150 });
export const newLookSafari = lane([84011, 84012, 84013], { ...calmLine, start: 6 }, { release: 'published', engine: 'webkit', kids: 2, teacher: true, steps: 120 });
