import { many } from '../storm-kit.mjs';
const extra = { half: 4, erase: 6, undo: 6, hide: 4, child: 6, start: 7, person: 0.4, live: 0, say: 0, call: 0, callEnd: 0, tJoin: 0, tEnd: 0, open: 7, draw: 20, upload: 3, dropPdf: 2, del: 3, pause: 5, paste: 4, dropPic: 3, dead: 1.2, tKey: 3, tOff: 2, tSet: 4 };
export const papersAgain = many([8002, 8002, 8003], { steps: 170, devices: 2, hurry: 0.4, extra, kids: 3, teacher: true, limit: 440000 });
