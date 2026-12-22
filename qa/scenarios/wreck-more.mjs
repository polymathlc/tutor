import { many } from '../wreck-kit.mjs';
const extra = { half: 6, undo: 8, redo: 3, erase: 8, refuse: 3, board: 3, hide: 5, child: 3, mark: 5, person: 2 };
export const twoDevicesAgain = many([401, 402], { steps: 200, devices: 2, hurry: 0.4, extra });
export const safariAgain = many([411, 412, 413], { steps: 160, hurry: 0.4, extra, engine: 'webkit' });
export const threeMore = many([421, 422, 423], { steps: 180, hurry: 0.3, extra });
