import { lane, onePaper, calmLine, badLine } from '../r6-lanes.mjs';
export const pairSafari = lane([14021, 14022, 14023], onePaper, { engine: 'webkit', kids: 2, steps: 150 });
export const pairBadLine = lane([14031, 14032, 14033], { ...onePaper, ok: 14, slow: 3, half: 3, dead: 1.5, refuse: 1.5, offline: 2.5, hide: 4, reload: 4 }, { kids: 3, teacher: true });
