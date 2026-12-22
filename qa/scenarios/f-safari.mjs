/* The findings that matter most, once more in Safari's engine. */
import * as A from '../parts/a-races.mjs'; import * as B from '../parts/b-saving.mjs';
const safari = fn => Object.assign(async lab => { lab.engine = 'webkit'; try { await fn(lab); } finally { lab.engine = null; } }, { limit: 200000 });
export const safariBootsAt = safari(async lab => { const kid = await lab.student(); const page = await lab.page({ user: kid, signIn: false }); await lab.wait(4000); lab.note('errors', page.errors, page.logs.slice(0, 5)); });
export const safariChangeMind = safari(A.changeMind), safariDoubleTapThenWrite = safari(A.doubleTapThenWrite), safariOpenOldWhileUploading = safari(A.openOldWhileUploading), safariStrokeDuringASlowSaveThenReload = safari(B.strokeDuringASlowSaveThenReload), safariTwoDevices = safari(B.twoDevices);
