import { many } from '../storm-kit.mjs';
const two = { half: 3, erase: 6, undo: 5, child: 4, start: 5, person: 1, live: 2, say: 3, call: 1.5, tJoin: 3, open: 9, draw: 20, turn: 7, mark: 5, look: 7, shelf: 4, bk: 3, tick: 4, dead: 1.5, slow: 2, refuse: 1.2, offline: 1.5, ok: 8 };
export const twoDevices = many([11001, 11002], { steps: 110, devices: 2, hurry: 0.4, extra: two, kids: 3, teacher: true, limit: 330000 });
export const oneDevice = many([11011, 11012], { steps: 110, devices: 1, hurry: 0.4, extra: two, kids: 2, limit: 300000 });
