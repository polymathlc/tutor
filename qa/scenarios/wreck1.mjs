import { many } from '../wreck-kit.mjs';
export const oneDevice = many([1, 2, 3], { steps: 90 });
export const twoDevices = many([11, 12], { steps: 100, devices: 2 });
