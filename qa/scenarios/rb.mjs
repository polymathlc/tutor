import { lane, calmLine, badLine } from '../r6-lanes.mjs';
export const safariTwo = lane([12021, 12022, 12023], calmLine, { engine: 'webkit', kids: 2, steps: 160 });
export const newLook = lane([12031, 12032, 12033], calmLine, { release: 'published', kids: 1, teacher: true });
