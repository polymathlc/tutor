import { story } from '../story-help.mjs';
export const onAPhone = lab => story(lab, 'phone'); export const onALaptop = lab => story(lab, 'laptop');
onAPhone.limit = onALaptop.limit = 170000;
