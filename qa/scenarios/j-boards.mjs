import { boards } from '../storm-boards.mjs';
export const b4 = boards(4); export const b7 = boards(7, { steps: 100 }); export const b8 = boards(8, { steps: 100, engine: 'webkit' });
export const b7apart = boards(7, { steps: 100, apart: true }); export const b8apart = boards(8, { steps: 100, apart: true });
