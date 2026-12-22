import { KEYED, net, open, doc, docs, setPaper, state, watchToasts, toasts, clean } from '../home-help.mjs';

export async function doubleTapOpen(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Fractions A', body: KEYED });
  const page = await lab.page({ user: kid, size: 'ipad' }); const n = await net(page); n.get = 300;
  const b = open(page, 'Fractions A'); await b.click(); await lab.wait(120); await b.click({ timeout: 2000 }).catch(e => lab.note('second tap', e.message.split('\n')[0]));
  await lab.wsReady(page).catch(() => {}); await lab.wait(2500);
  const s = await state(page); lab.ok('a double tap on Open shows the paper once (3 pages)', s.pages === 3 && s.shown.length === 3, s); await lab.shot(page, 'double-open');
  clean(lab, page);
}
export async function doubleTapThenWrite(lab) {
  const kid = await lab.student(); const id = await lab.worksheet(kid, { name: 'Fractions A', body: KEYED });
  const page = await lab.page({ user: kid }); const n = await net(page); let c = 0; n.get = () => (++c > 2 ? 2500 : 0);   // the second open is the slow one
  const b = open(page, 'Fractions A'); await b.click(); await lab.wait(60); await b.click({ timeout: 2000 }).catch(e => lab.note('second tap', e.message.split('\n')[0]));
  await lab.wsReady(page); await lab.write(page, 1); await lab.write(page, 1, [[60, 300], [240, 310]]); const before = (await state(page)).ink;
  await lab.wait(6500); const s = await state(page), d = await doc(lab, id);
  lab.ok('writing done while the second open was still arriving is still there', before === 2 && s.ink === 2 && d.ink === 2, { before, now: s, server: d.ink }); await lab.shot(page, 'double-open-write'); clean(lab, page);
}
export async function changeMind(lab) {
  const kid = await lab.student(); const a = await lab.worksheet(kid, { name: 'Paper Apple', pageCount: 2, body: KEYED }), b = await lab.worksheet(kid, { name: 'Paper Banana', pageCount: 4, body: KEYED });
  const page = await lab.page({ user: kid }); const n = await net(page); n.get = r => r.url().includes(a) ? 1800 : 0;
  await open(page, 'Paper Apple').click(); await lab.wait(400); await open(page, 'Paper Banana').click();
  await lab.until(page, () => view === 'ws' && pages.length === 4 && document.getElementById('wsTitle').innerText === 'Paper Banana', null, 8000); await lab.wait(400);
  const mid = await state(page); await lab.write(page, 1); await lab.wait(4500);
  const s = await state(page); lab.ok('the paper opened last stays on screen', s.title === 'Paper Banana' && s.pages === 4, { mid, after: s }); await lab.shot(page, 'change-mind');
  await lab.wait(3000); lab.ok('and the stroke is on Banana, not Apple', (await doc(lab, b)).ink === 1 && (await doc(lab, a)).ink === 0, { apple: (await doc(lab, a)).ink, banana: (await doc(lab, b)).ink }); clean(lab, page);
}
export async function openOldWhileUploading(lab) {
  const kid = await lab.student(); const old = await lab.worksheet(kid, { name: 'Old Paper', pageCount: 2, body: KEYED });
  const page = await lab.page({ user: kid }); const n = await net(page); n.put = 3500; await watchToasts(page);
  await lab.upload(page, { pdf: await lab.pdf(5), name: 'New Paper' }); await lab.wait(700);
  await lab.shot(page, 'uploading-home');
  await open(page, 'Old Paper').click(); await lab.until(page, () => view === 'ws' && pages.length === 2 && currentDocId, null, 8000); await lab.wait(500);
  const mid = await state(page); await lab.write(page, 1); await lab.wait(9000); const s = await state(page); await lab.shot(page, 'after-upload-landed');
  await lab.write(page, 1, [[60, 400], [240, 410]]); await lab.wait(4500);
  const all = await docs(lab); lab.note('docs', all); lab.note('state', { mid, s }); lab.note(await toasts(page));
  const up = all.find(d => d.id !== old), o = all.find(d => d.id === old);
  lab.ok('the uploaded paper keeps its own page count', !!up && up.pageCount === 5, up);
  lab.ok('writing on the old paper is saved to the old paper', o.ink >= 1 && !(up && up.ink), { old: o.ink, uploaded: up && up.ink });
  lab.ok('the title on screen matches the pages on screen', !(s.title.startsWith('New') && s.pages !== 5) && !(s.title.startsWith('Old') && s.pages !== 2), s); clean(lab, page);
}
export async function twoUploadsAtOnce(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad' }); const n = await net(page); n.put = 3000; await watchToasts(page);
  await lab.upload(page, { pdf: await lab.pdf(2), name: 'First Paper' }); await lab.wait(800);
  await lab.upload(page, { pdf: await lab.pdf(5), name: 'Second Paper' }); await lab.wait(15000);
  const all = await docs(lab); lab.note(all); lab.note(await toasts(page)); lab.note(await state(page)); await lab.shot(page, 'two-uploads');
  const f = all.find(d => /First/.test(d.name)), g = all.find(d => /Second/.test(d.name));
  lab.ok('both papers are on the shelf with their own pages', !!f && !!g && f.pageCount === 2 && g.pageCount === 5, all); clean(lab, page);
}
export async function doubleTapStart(lab) {
  const kid = await lab.student({ subject: 'both' }); const set = await setPaper(lab);
  const page = await lab.page({ user: kid, size: 'ipad' }); const n = await net(page); n.get = 250; await watchToasts(page); await lab.shot(page, 'home-with-set-paper');
  const b = open(page, 'P5 Heat Practice'); await b.click(); await lab.wait(150); await b.click({ timeout: 2000 }).catch(e => lab.note('second tap', e.message.split('\n')[0]));
  await lab.wsReady(page).catch(() => {}); await lab.wait(3000); const s = await state(page); lab.note(s); lab.note('docs', await docs(lab)); lab.note(await toasts(page));
  lab.ok('the paper is shown once', s.pages === 2 && s.shown.length === 2, s);
  await lab.write(page, 1); await lab.wait(4500); const all = await docs(lab); lab.note('after writing', all);
  lab.ok('one copy only, owned by the pupil, holding the stroke', all.length === 1 && all[0].owner === kid.uid && all[0].ink === 1, all);
  await page.reload(); await lab.signIn(page); await lab.wait(1500); await lab.shot(page, 'after-reload');
  await open(page, 'P5 Heat Practice').click(); await lab.wsReady(page).catch(() => {}); lab.ok('the stroke is there after a reload', (await state(page)).ink === 1, await state(page)); clean(lab, page);
}
