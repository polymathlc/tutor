import { many } from '../storm-kit.mjs';
const more = { half: 4, erase: 6, undo: 6, hide: 4, child: 5, start: 6, person: 2, live: 5, say: 0, call: 3, tJoin: 5, open: 7, draw: 20, upload: 3, dropPdf: 2, del: 3 };
/* Accounts change hands again and again over a bad line. */
const hands = { person: 14, slow: 6, half: 6, dead: 5, refuse: 4, ok: 8, reload: 5, open: 6, draw: 8, ask: 3, mark: 4, hide: 3, back: 4 };
export const huntQuestions = many([6002, 7002, 7003], { steps: 110, devices: 1, hurry: 0.4, only: Object.keys(hands), extra: hands, kids: 3, limit: 300000 });
export const twoAndTheTeacher = many([7011, 7012], { steps: 170, devices: 2, hurry: 0.4, extra: more, kids: 3, teacher: true, limit: 330000 });
