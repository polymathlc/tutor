import * as P from '../regress/papers.mjs';
const on = (name, set) => { const f = async lab => { set(lab); await P[name](lab); }; f.limit = 200000; return f; };
const safari = lab => { lab.engine = 'webkit'; };
export const safariPaper = on('aPaperFromTheLibraryIsRemembered', safari), safariPaper2 = on('aPaperFromTheLibraryIsRemembered', safari), safariMistakes = on('mistakesAreSplitBySubjectAndStudent', safari), safariOld = on('olderPapersAreKeptAsTheyAre', safari);
