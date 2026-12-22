import { many } from '../storm-kit.mjs';
const extra = { half: 4, erase: 6, undo: 6, hide: 4, child: 5, start: 7, person: 2, live: 4, say: 6, call: 3, tJoin: 5, open: 7, draw: 20 };
export const aHousehold = many([6001, 6002, 6003], { steps: 200, devices: 2, hurry: 0.4, extra, kids: 3, teacher: true, limit: 330000 });
export const oldBesideNew = many([6011, 6012, 6013], { steps: 180, devices: 2, hurry: 0.4, extra, kids: 2, teacher: true, old: true, limit: 330000 });
