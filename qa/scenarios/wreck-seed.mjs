import { live, plan, labelled, told } from '../wreck-kit.mjs';
const extra = { half: 6, undo: 8, redo: 3, erase: 8, refuse: 3, board: 3, hide: 5, child: 3, mark: 5, person: 2 }, o = { steps: 160, hurry: 0.4, extra, engine: 'webkit' };
const again = Object.assign(async lab => { labelled(lab); await Promise.all([1, 2, 3].map(async () => told(lab, 411, await live(lab, { ...o, seed: 411, ops: plan(411, o) })))); }, { limit: 250000 });
export const again411 = again, again411b = Object.assign(lab => again(lab), { limit: 250000 });
