import { lane, calmLine, badLine } from '../r6-lanes.mjs';
export const safariAgain = lane([12023, 12023, 13021], calmLine, { engine: 'webkit', kids: 2, steps: 160 });
export const oneAtATime = lane([13051, 13052, 13053, 13054], calmLine, { devices: 1, kids: 3, steps: 170 });
