/* In Safari's engine (qa/webkit turns its install on). lab.engine makes every page of the scenario WebKit. */
import * as B from './b-saving.mjs'; import * as D from './d-find-and-set.mjs'; import * as C from './c-uploads.mjs';
const safari = fn => Object.assign(async lab => { lab.engine = 'webkit'; try { await fn(lab); } finally { lab.engine = null; } }, { limit: 200000 });
export const safariTwoDevices = safari(B.twoDevices), safariStartASetPaper = safari(D.startASetPaper), safariKeyAtTheBack = safari(C.keyAtTheBack), safariSideBarStart = safari(D.sideBarStart);
