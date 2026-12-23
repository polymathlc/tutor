import { week } from '../story-ipad.mjs';
export async function aWeekSideways(lab) { await week(lab, { size: [1180, 820], kind: 'finger' }, 'S'); }
aWeekSideways.limit = 560000;
