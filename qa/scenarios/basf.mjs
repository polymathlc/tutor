import { many } from '../storm-kit.mjs';
const hands = { person: 14, slow: 6, half: 6, dead: 5, refuse: 4, ok: 8, reload: 5, open: 6, draw: 8, ask: 3, mark: 4, hide: 3, back: 4 };
export const huntOld = many([6012, 7022, 7023], { steps: 110, devices: 1, hurry: 0.4, only: Object.keys(hands), extra: hands, kids: 2, old: true, limit: 300000 });
