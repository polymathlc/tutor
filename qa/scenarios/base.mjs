import { many } from '../storm-kit.mjs';
const extra = { half: 4, erase: 6, undo: 6, hide: 4, child: 6, start: 6, tSet: 4, person: 2 };
export const aHousehold = many([5001, 5002], { steps: 90, devices: 2, hurry: 0.4, extra, kids: 3, teacher: true, limit: 330000 });
export const oldBesideNew = many([5011, 5012], { steps: 90, devices: 2, hurry: 0.4, extra, kids: 2, teacher: true, old: true, limit: 330000 });
