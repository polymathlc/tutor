import { many } from '../wreck-kit.mjs';
export const oneSafari = many([21, 22, 23], { steps: 70, engine: 'webkit' });
export const twoSafari = many([31, 32], { steps: 70, devices: 2, engine: 'webkit' });
