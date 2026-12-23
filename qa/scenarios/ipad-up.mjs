import { week } from '../story-ipad.mjs';
export async function aWeekUpright(lab) { await week(lab, { size: [820, 1180], kind: 'pen' }, 'U'); }
aWeekUpright.limit = 560000;
