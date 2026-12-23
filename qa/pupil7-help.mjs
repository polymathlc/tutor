/* Shared by qa/regress/pupil7-home.mjs. Not a scenario file. */
export { marks, row, ink, KEY, press, ended, door, until } from './help-marking.mjs';
export { book } from './practice-help.mjs';
export { quiet, sheet } from './mark2-help.mjs';
export const J1 = rows => JSON.stringify({ questions: rows });
