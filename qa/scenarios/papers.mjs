import * as P from '../regress/papers.mjs';
const on = (name, set) => { const f = async lab => { set(lab); await P[name](lab); }; f.limit = 200000; return f; };
export const mistakes = P.mistakesAreSplitBySubjectAndStudent, fits = P.everyScreenFits, menu = P.theMenuHoldsTheRest;
const safari = lab => { lab.engine = 'webkit'; }, owner = lab => { lab.release = 'owner'; };
export const safariPaper = on('aPaperFromTheLibraryIsRemembered', safari), safariStudents = on('upToFiveStudentsOnAnAccount', safari), safariFits = on('everyScreenFits', safari);
export const ownerTeacher = on('theTeachersOwnChildren', owner);
