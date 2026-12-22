import { many, live, plan, labelled } from '../wreck-kit.mjs';
export async function theDriverNotices(lab) { labelled(lab); const ops = [...Array(6)].map((_, i) => ({ d: 0, w: i ? 'draw' : 'open', a: 0.2, b: 0, p: 100 })); const out = await live(lab, { seed: 9, ops, sabotage: 5 }); lab.ok('a stroke taken away behind its back is noticed on the screen and on the server', ['GONE FROM THE SCREEN', 'NOT ON THE SERVER'].every(k => out.bad.some(b => b.kind === k)), out); }
export const oneDevice = many([101, 102, 103], { steps: 150, hurry: 0.5 });
export const twoDevices = many([111, 112], { steps: 170, devices: 2, hurry: 0.5 });
export const marksAndPractice = many([121, 122, 123], { steps: 110, extra: { mark: 14, book: 8, child: 6, person: 3, again: 4, dead: 1, offline: 1, board: 1 } });
