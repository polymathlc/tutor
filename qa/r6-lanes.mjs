/* The mixtures of round 6. Not a scenario file. */
import { many } from './storm-kit.mjs';
export const calmLine = { ok: 26, slow: 3, half: 1, dead: 0.8, refuse: 0.6, offline: 1.5, erase: 6, undo: 5, child: 4, start: 5, person: 1, live: 2, say: 3, call: 1.5, tJoin: 3, open: 7, draw: 20, turn: 8, mark: 9, look: 9, shelf: 4, bk: 4, tick: 6, mdel: 1, same: 11, book: 2, hide: 3, upload: 0.8, dropPdf: 0.5, again: 1.5 };
export const badLine = { ...calmLine, ok: 11, slow: 4, half: 4, dead: 2, refuse: 2, offline: 2 };
export const lane = (seeds, extra, o = {}) => Object.assign(async lab => { if (o.release) lab.release = o.release; return many(seeds, { steps: 190, devices: 2, hurry: 0.4, extra, kids: 3, limit: 330000, ...o })(lab); }, { limit: o.limit || 330000 });
/* One paper, two devices, all evening. */
export const onePaper = { ...calmLine, person: 0, child: 0.6, open: 2, twice: 0, home: 1.5, back: 1, fwd: 0.5, board: 0.6, start: 1, live: 1, say: 1, call: 0.5, quick: 0.3, book: 1, upload: 0.3, dropPdf: 0.2, same: 26, draw: 22, pencil: 10, type: 10, mark: 12, look: 16, tick: 6, bk: 4, shelf: 4, again: 1 };
