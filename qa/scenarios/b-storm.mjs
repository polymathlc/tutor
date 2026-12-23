/* The seeded driver of round 6, new seeds. */
import { lane, onePaper, calmLine, badLine } from '../r6-lanes.mjs';
export const pairClassic = lane([81001, 81002, 81003], onePaper, { kids: 2, teacher: true, steps: 170 });
export const pairNewLook = lane([81011, 81012, 81013], calmLine, { release: 'published', kids: 2, teacher: true, sizes: ['ipadWide', 'phone'], steps: 170 });
