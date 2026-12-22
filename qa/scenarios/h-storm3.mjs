import { boards } from '../storm-boards.mjs';
export const e1 = boards(31, { steps: 100, apart: true }); export const e2 = boards(32, { steps: 100, apart: true, engine: 'webkit' });
