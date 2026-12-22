import { many } from '../wreck-kit.mjs';
const extra = { half: 5, undo: 7, redo: 3, erase: 7, refuse: 3, board: 3, hide: 5, child: 5, mark: 5, person: 2 };
export const two = many([4001, 4002], { steps: 150, devices: 2, hurry: 0.4, extra });
export const safari = many([4011, 4012], { steps: 140, hurry: 0.4, extra, engine: 'webkit' });
