// Browser fixtures only. Never loaded by either site. Do not contact Firebase
// from local and file-based browser tests, even on a connected CI runner.
export async function withStudyUpdate(page) {
  await page.addInitScript(() => {
    if (location.protocol !== 'file:' && !['127.0.0.1', 'localhost'].includes(location.hostname)) return;
    const original = window.fetch.bind(window);
    window.fetch = async (url, init = {}) => {
      const path = String(url);
      const api = 'https://firestore.googleapis.com/v1/';
      if (!path.startsWith(api)) return original(url, init);
      const doc = path.slice(api.length);
      const prefix = 'projects/mathgen--app/databases/(default)/documents/polymathInterfaceReleases/';
      if (init.method !== 'GET' || !doc.startsWith(prefix)) throw Error('Unexpected release request');
      if (doc === prefix + 'preview') return Response.json({ error: { status: 'PERMISSION_DENIED' } }, { status: 403 });
      if (!/^cer-tutor-20261221-[a-f0-9]{24}$/.test(doc.slice(prefix.length))) throw Error('Unknown release');
      return Response.json({ name: doc, createTime: 'time', updateTime: 'time', fields: { published: { booleanValue: true } } });
    };
  });
}
export async function waitForStudyUpdate(page) {
  await page.waitForFunction(() => !!window.ContinuousMarking && !!document.querySelector('#liveTextBtn'), {}, { timeout: 7000 });
}
