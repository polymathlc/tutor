import { many } from '../wreck-kit.mjs';
const extra = { half: 7, undo: 9, redo: 3, erase: 8, refuse: 3, board: 1, zoom: 1, turn: 1, hide: 5, child: 1 };
export const halfAnswers = many([301, 302, 303], { steps: 130, devices: 1, hurry: 0.7, extra });
export const halfAnswersTwo = many([311, 312], { steps: 130, devices: 2, hurry: 0.7, extra, engine: 'webkit' });
