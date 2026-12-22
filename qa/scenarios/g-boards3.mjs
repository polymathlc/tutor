import { boards } from '../storm-boards.mjs';
export const d1 = boards(21, { steps: 100 }); export const d2 = boards(22, { steps: 100 }); export const d3 = boards(23, { steps: 100, noCrash: true });
