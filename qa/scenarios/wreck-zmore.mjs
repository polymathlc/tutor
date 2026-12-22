import { many } from '../wreck-kit.mjs';
const extra = { board: 9, again: 4, hint: 6, ask: 5, reload: 5, back: 7, twice: 6 };
export const phone = many([501, 502, 503], { steps: 130, hurry: 0.4, extra, size: 'phone', engine: 'webkit' });
export const twoSafariDevices = many([511, 512], { steps: 150, devices: 2, hurry: 0.4, extra, engine: 'webkit' });
