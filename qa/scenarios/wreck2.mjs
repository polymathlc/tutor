import { many } from '../wreck-kit.mjs';
export const oneSafari = many([201, 202, 203], { steps: 130, engine: 'webkit', hurry: 0.5 });
export const twoSafari = many([211, 212], { steps: 150, devices: 2, engine: 'webkit', hurry: 0.5 });
