import { many } from '../wreck-kit.mjs';
const extra = { half: 5, undo: 7, redo: 3, erase: 7, refuse: 3, board: 3, hide: 5, child: 5, mark: 5, person: 2 };
export const three = many([4021, 4022, 4023], { steps: 150, hurry: 0.4, extra });
export const safariTwo = many([4031, 4032], { steps: 140, devices: 2, hurry: 0.4, extra, engine: 'webkit' });
