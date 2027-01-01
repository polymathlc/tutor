/* 📷 Study Buddy's own page script, running in Node (v1.119.0).

   Da Vinci is worth nothing if it only works beside the app, so its tests run
   THE APP: the whole inline script of index.html, with Pagewise's edge finder,
   davinci-core.js, davinci.js, concept-tags.js and the rest loaded in the same
   order as the page loads them, over a stand-in for the browser's document that
   is just big enough. Nothing is drawn, nothing is downloaded, and there is no
   account: the "database" below is a Map, and the AI is whatever the test says.

   What this is NOT: a browser. Layout, touch, a real camera, Safari and an iPad
   are tools/davinci-browser-check.mjs's to look at, and a person's. */
import fs from 'node:fs';
import vm from 'node:vm';
import { makeCanvas } from './davinci-fixture.mjs';

const ROOT = new URL('../', import.meta.url);
export const read = f => fs.readFileSync(new URL(f, ROOT), 'utf8');

export class El {
  constructor(tag, doc) {
    this.tagName = this.nodeName = String(tag).toUpperCase(); this.ownerDocument = doc; this.childNodes = []; this.parentNode = null; this.nodeType = 1;
    this.attrs = {}; this.dataset = {}; this.events = {}; this._cls = new Set(); this._text = ''; this.value = ''; this.checked = false; this.disabled = false; this.hidden = false;
    this.scrollTop = this.scrollLeft = 0; this.clientWidth = 900; this.clientHeight = 900; this.offsetWidth = 600; this.offsetHeight = 850; this.offsetTop = 0; this.scrollWidth = 900; this.scrollHeight = 900;
    this.style = new Proxy({ setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; }, getPropertyValue(k) { return this[k] || ''; } }, {});
    const me = this;
    this.classList = { add: (...c) => c.forEach(x => me._cls.add(x)), remove: (...c) => c.forEach(x => me._cls.delete(x)), contains: c => me._cls.has(c),
      toggle(c, on) { const yes = on === undefined ? !me._cls.has(c) : !!on; yes ? me._cls.add(c) : me._cls.delete(c); return yes; }, get length() { return me._cls.size; } };
  }
  get className() { return [...this._cls].join(' '); } set className(v) { this._cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; if (this.ownerDocument) this.ownerDocument._ids.set(v, this); }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); } get childElementCount() { return this.children.length; }
  get firstChild() { return this.childNodes[0] || null; } get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  get firstElementChild() { return this.children[0] || null; } get lastElementChild() { return this.children[this.children.length - 1] || null; }
  get nextSibling() { const p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) + 1] || null : null; } get nextElementSibling() { return this.nextSibling; } get previousElementSibling() { return null; } get parentElement() { return this.parentNode; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === this.ownerDocument.documentElement || n === this.ownerDocument; }
  get textContent() { return this._text + this.childNodes.map(n => n.textContent).join(''); } set textContent(v) { this._clear(); this._text = v == null ? '' : String(v); }
  get innerText() { return this.textContent; } set innerText(v) { this.textContent = v; }
  get innerHTML() { return this._html || ''; } set innerHTML(v) { this._clear(); this._html = String(v); parse(this, String(v)); }
  _clear() { this.childNodes.forEach(n => { n.parentNode = null; }); this.childNodes = []; this._text = ''; this._html = ''; }
  appendChild(n) { return this.insertBefore(n, null); }
  append(...a) { a.forEach(n => this.appendChild(typeof n === 'object' ? n : this.ownerDocument.createTextNode(n))); } prepend(...a) { a.reverse().forEach(n => this.insertBefore(n, this.firstChild)); }
  insertBefore(n, at) {
    if (!n) return n;
    if (n.isFragment) { n.childNodes.slice().forEach(c => this.insertBefore(c, at)); return n; }
    if (n.parentNode) n.parentNode.removeChild(n);
    const i = at ? this.childNodes.indexOf(at) : -1;
    if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n);
    n.parentNode = this; return n;
  }
  replaceChild(n, was) { this.insertBefore(n, was); this.removeChild(was); return was; }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; return n; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); } replaceChildren(...a) { this._clear(); this.append(...a); } replaceWith(n) { if (this.parentNode) { this.parentNode.insertBefore(n, this); this.remove(); } }
  before(n) { if (this.parentNode) this.parentNode.insertBefore(typeof n === 'object' ? n : this.ownerDocument.createTextNode(n), this); } after(n) { if (this.parentNode) this.parentNode.insertBefore(n, this.nextSibling); }
  insertAdjacentElement(w, n) { return this.appendChild(n); } insertAdjacentHTML() {} cloneNode() { return new El(this.tagName, this.ownerDocument); }
  setAttribute(k, v) { v = String(v); if (k === 'class') this.className = v; else if (k === 'id') this.id = v; else { this.attrs[k] = v; if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(.)/g, (_, c) => c.toUpperCase())] = v; if (k === 'hidden') this.hidden = true; } }
  getAttribute(k) { return k === 'class' ? this.className : k in this.attrs ? this.attrs[k] : null; } hasAttribute(k) { return k in this.attrs; } removeAttribute(k) { delete this.attrs[k]; if (k === 'hidden') this.hidden = false; } toggleAttribute() {}
  addEventListener(n, f) { (this.events[n] ||= []).push(f); } removeEventListener(n, f) { this.events[n] = (this.events[n] || []).filter(x => x !== f); }
  fire(name, more = {}) { const e = Object.assign({ type: name, target: this, currentTarget: this, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, pointerId: 1, button: 0 }, more); (this.events[name] || []).slice().forEach(f => f.call(this, e)); if (typeof this['on' + name] === 'function') this['on' + name](e); return e; }
  dispatchEvent(e) { this.fire(e.type, e); return true; } click() { this.fire('click'); }
  _all(out = []) { this.children.forEach(c => { out.push(c); if (c._all) c._all(out); }); return out; }
  matches(sel) { return String(sel).split(',').some(s => one(this, s.trim())); }
  querySelectorAll(sel) { return this._all().filter(n => n.matches && n.matches(sel)); } querySelector(sel) { return this.querySelectorAll(sel)[0] || null; } getElementsByClassName(c) { return this.querySelectorAll('.' + c); } getElementsByTagName(t) { return this.querySelectorAll(t); }
  closest(sel) { let n = this; while (n && n.matches) { if (n.matches(sel)) return n; n = n.parentNode; } return null; } contains(n) { while (n) { if (n === this) return true; n = n.parentNode; } return false; }
  getBoundingClientRect() { return { left: 0, top: 0, right: this.offsetWidth, bottom: this.offsetHeight, width: this.offsetWidth, height: this.offsetHeight, x: 0, y: 0 }; }
  focus() { this.ownerDocument.activeElement = this; } blur() {} select() {} scrollIntoView() {} scrollTo() {} scrollBy() {} setPointerCapture() {} releasePointerCapture() {} hasPointerCapture() { return false; } animate() { return { finished: Promise.resolve(), cancel() {} }; }
  getElementById(id) { return this._all().find(n => n.id === id) || null; } attachShadow() { return (this.shadowRoot = new El('shadow', this.ownerDocument)); }
  decode() { return Promise.resolve(); } getContext() { return null; } getBBox() { return { x: 0, y: 0, width: 10, height: 10 }; } setSelectionRange() {} load() {} pause() {} play() { return Promise.resolve(); } showModal() {} close() {} reset() {} checkValidity() { return true; }
}
/* Markup into elements: tags, attributes and words. The app only ever writes its own, so it is always well made. */
const VOID = new Set('area base br col embed hr img input link meta source track wbr path circle rect line ellipse polygon polyline use'.split(' '));
const plainText = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
function parse(into, html) {
  const doc = into.ownerDocument, stack = [into];
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[\w:@-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+)/g)) {
    const top = stack[stack.length - 1];
    if (m[5]) top.appendChild(doc.createTextNode(plainText(m[5])));
    else if (m[1]) { const at = stack.map(e => e.tagName).lastIndexOf(m[1].toUpperCase()); if (at > 0) stack.length = at; }
    else if (m[2]) {
      const e = doc.createElement(m[2]);
      for (const a of (m[3] || '').matchAll(/([\w:@-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) { const v = plainText(a[2] ?? a[3] ?? a[4] ?? ''); e.setAttribute(a[1], v); if (a[1] === 'value') e.value = v; if (a[1] === 'disabled') e.disabled = true; if (a[1] === 'checked') e.checked = true; }
      top.appendChild(e);
      if (!m[4] && !VOID.has(m[2].toLowerCase())) stack.push(e);
    }
  }
}
/* tag, .class, #id, [attr], [attr="v"] and the last word of a longer selector: all a stand-in needs. */
function one(n, s) {
  s = s.replace(/:not\([^)]*\)/g, '').replace(/::?[a-z-]+(\([^)]*\))?/g, '').trim().split(/[\s>+~]+/).pop();
  if (!s) return false;
  return (s.match(/^[a-zA-Z][\w-]*|\.[\w-]+|#[\w-]+|\[[^\]]+\]/g) || []).every(p => {
    if (p[0] === '.') return n._cls.has(p.slice(1));
    if (p[0] === '#') return n.id === p.slice(1);
    if (p[0] === '[') { const m = /^\[([\w-]+)(?:[*^$~|]?="?([^"\]]*)"?)?\]$/.exec(p); return m && m[1] in n.attrs && (m[2] === undefined || n.attrs[m[1]] === m[2]); }
    return n.tagName === p.toUpperCase();
  });
}

export function makeDocument(html, onCanvas) {
  const doc = new El('#document', null);
  doc.ownerDocument = doc; doc._ids = new Map(); doc.nodeType = 9; doc.hidden = false; doc.visibilityState = 'visible'; doc.readyState = 'complete'; doc.title = ''; doc.cookie = ''; doc.fonts = { ready: Promise.resolve(), load: async () => [] };
  doc.createElement = t => {
    if (String(t).toLowerCase() === 'video') { const v = new El('video', doc); Object.defineProperties(v, { videoWidth: { get: () => (doc.camera && v.srcObject ? doc.camera.W : 0) }, videoHeight: { get: () => (doc.camera && v.srcObject ? doc.camera.H : 0) } }); v._frame = () => doc.camera && doc.camera.data; return v; }
    if (String(t).toLowerCase() !== 'canvas') return new El(t, doc); const e = new El('canvas', doc), c = makeCanvas(); if (onCanvas) onCanvas(c);
    for (const k of ['width', 'height']) Object.defineProperty(e, k, { get: () => c[k], set: v => { c[k] = v; } });
    Object.defineProperty(e, '_px', { get: () => c._px }); e.getContext = () => c.getContext('2d'); e.toDataURL = (...a) => c.toDataURL(...a); e.toBlob = f => f(null); e._canvas = c; return e; };
  doc.createElementNS = (ns, t) => new El(t, doc); doc.createTextNode = t => ({ nodeType: 3, textContent: String(t), parentNode: null, remove() { if (this.parentNode) this.parentNode.removeChild(this); } });
  doc.createComment = () => ({ nodeType: 8, textContent: '', parentNode: null, before() {}, remove() {}, after() {}, replaceWith() {} }); doc.createDocumentFragment = () => { const f = new El('fragment', doc); f.isFragment = true; return f; };
  doc.createRange = () => ({ selectNodeContents() {}, collapse() {}, setStart() {}, setEnd() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }); doc.execCommand = () => false; doc.getSelection = () => null;
  doc.documentElement = new El('html', doc); doc.appendChild(doc.documentElement); doc.head = doc.documentElement.appendChild(new El('head', doc)); doc.body = doc.documentElement.appendChild(new El('body', doc)); doc.activeElement = doc.body; doc.currentScript = null;
  // The page's own markup, as a tree.
  const at = html.indexOf('<body');
  if (at >= 0) parse(doc.body, html.slice(html.indexOf('>', at) + 1).replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<style\b[\s\S]*?<\/style>/g, '').replace(/<\/body>[\s\S]*$/, ''));
  doc.getElementById = id => doc._ids.get(id) || null;
  return doc;
}

/* A database that is a Map: users/{uid}/mistakes and the rest, one string path a document. */
export function makeDb(data = new Map(), log = []) {
  const stampNow = { _stamp: true }, D = {
    data, log, refuse: null,
    doc(path) { return ref(path); }, collection(path) { return coll(path); },
    batch() { const ops = []; return { set: (r, v, o) => ops.push(() => r.set(v, o)), update: (r, v) => ops.push(() => r.update(v)), delete: r => ops.push(() => r.delete()), commit: async () => { for (const o of ops) await o(); } }; },
    async runTransaction(f) { if (D.refuse) throw D.refuse; const tx = { get: r => r.get(), set: (r, v, o) => { r.set(v, o); return tx; }, update: (r, v) => { r.update(v); return tx; }, delete: r => r.delete() }; return f(tx); }
  };
  const snapOf = path => ({ id: path.split('/').pop(), exists: data.has(path), data: () => (data.has(path) ? structuredClone(data.get(path)) : undefined), ref: ref(path) });
  function ref(path) { return { id: path.split('/').pop(), path, get: async () => { if (D.refuse) throw D.refuse; return snapOf(path); }, collection: c => coll(path + '/' + c),
    set: async (v, o) => { if (D.refuse) throw D.refuse; log.push(['set', path, v]); data.set(path, plain(o && o.merge ? merge(data.get(path) || {}, v) : v)); }, update: async v => { if (D.refuse) throw D.refuse; if (!data.has(path)) throw Object.assign(new Error('gone'), { code: 'not-found' }); log.push(['update', path, v]); data.set(path, plain(merge(data.get(path), v))); },
    delete: async () => { log.push(['delete', path]); data.delete(path); }, onSnapshot: (a, b) => { const f = typeof a === 'function' ? a : b; if (typeof f === 'function') f(snapOf(path)); return () => {}; } }; }
  function coll(path) { const q = where => { const list = () => { const docs = [...data.keys()].filter(k => k.startsWith(path + '/') && k.split('/').length === path.split('/').length + 1 && where.every(([f, op, v]) => op === '==' ? data.get(k)[f] === v : true)).map(snapOf); return { docs, size: docs.length, empty: !docs.length, metadata: {}, forEach: f => docs.forEach(f), docChanges: () => [] }; };
      return { doc: id => ref(path + '/' + (id || 'auto' + (++n))), where: (...w) => q([...where, w]), orderBy: () => q(where), limit: () => q(where), startAfter: () => q(where), get: async () => { if (D.refuse) throw D.refuse; return list(); }, add: async v => { const r = ref(path + '/auto' + (++n)); await r.set(v); return r; }, onSnapshot: (a, b) => { const f = typeof a === 'function' ? a : b; if (typeof f === 'function') f(list()); return () => {}; } }; }; return q([]); }
  let n = 0; const plain = v => JSON.parse(JSON.stringify(v, (k, x) => (x && x._stamp ? { seconds: 1 } : x)));
  const merge = (a, b) => { const o = { ...a }; Object.keys(b || {}).forEach(k => { const v = b[k]; if (v && v._delete) delete o[k]; else if (v && v._add) o[k] = (Number(o[k]) || 0) + v._add; else if (v && typeof v === 'object' && !Array.isArray(v) && !v._stamp && o[k] && typeof o[k] === 'object') o[k] = merge(o[k], v); else o[k] = v; }); return o; };
  D.stampNow = stampNow; return D;
}

/* THE APP. `ai(prompt, opts, order)` answers for every engine. */
export async function loadApp({ uid = 'family-one', students = [{ name: 'Mei Test', level: 'P5', subject: 'both' }], ai, papers = false, db = makeDb(), storage = new Map(), gate, scan, now } = {}) {
  const file = papers ? 'papers.html' : 'index.html', html = read(file), canvases = [], said = [], errors = [];
  const document = makeDocument(html, c => canvases.push(c)), events = {}, timers = new Map(); let nextTimer = 1, clock = now || Date.UTC(2026, 11, 31, 2, 0, 0);
  const local = { getItem: k => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k), key: i => [...storage.keys()][i] ?? null, get length() { return storage.size; }, clear: () => storage.clear() };
  class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } }
  const later = (f, ms, every) => { const id = nextTimer++; timers.set(id, { f, at: clock + (Number(ms) || 0), every: every ? Math.max(1, ms) : 0 }); return id; };
  const w = {
    document, console: { log() {}, info() {}, debug() {}, warn: (...a) => said.push(['warn', a.map(String).join(' ')]), error: (...a) => { errors.push(a.map(x => (x && x.stack) || String(x)).join(' ')); } },
    setTimeout: (f, ms, ...a) => later(() => f(...a), ms), clearTimeout: id => { timers.delete(id); }, setInterval: (f, ms) => later(f, ms, true), clearInterval: id => { timers.delete(id); },
    requestAnimationFrame: f => later(() => f(clock), 16), cancelAnimationFrame: id => { timers.delete(id); }, requestIdleCallback: f => later(() => f({ timeRemaining: () => 10, didTimeout: false }), 1), cancelIdleCallback() {}, queueMicrotask,
    localStorage: local, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 }, navigator: { onLine: true, userAgent: 'Node test', maxTouchPoints: 0, mediaDevices: null, language: 'en-SG', languages: ['en-SG'], serviceWorker: undefined, clipboard: {} },
    location: { href: 'https://example.test/tutor/', hash: '', search: '', pathname: '/tutor/', origin: 'https://example.test', protocol: 'https:', host: 'example.test', hostname: 'example.test', reload() {}, replace() {}, assign() {} },
    history: { state: null, pushState() {}, replaceState() {}, back() {}, length: 1 }, isSecureContext: true, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 900, scrollTo() {}, scrollBy() {}, print() {}, open() { return null; }, alert() {}, confirm: () => true, prompt: () => null,
    matchMedia: () => ({ matches: false, media: '', addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }), getComputedStyle: () => new Proxy({}, { get: (t, k) => (k === 'getPropertyValue' ? () => '' : '') }), getSelection: () => null,
    MutationObserver: class { observe() {} disconnect() {} takeRecords() { return []; } }, ResizeObserver: class { observe() {} disconnect() {} unobserve() {} }, IntersectionObserver: class { observe() {} disconnect() {} unobserve() {} },
    Image: class extends El { constructor() { super('img', document); } set src(v) { this._src = v; } get src() { return this._src || ''; } }, Event: class { constructor(t, o) { Object.assign(this, { type: t }, o); } }, CustomEvent: class { constructor(t, o) { Object.assign(this, { type: t }, o); } }, Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 }, HTMLElement: El, Element: El, HTMLCanvasElement: class {}, SVGElement: class {},
    CSS: { escape: s => s, supports: () => true }, Path2D: class {}, DOMParser: class { parseFromString() { return makeDocument(''); } }, FileReader: class {}, Audio: class extends El { constructor() { super('audio', document); } }, BroadcastChannel: undefined, Notification: undefined, PointerEvent: class {}, KeyboardEvent: class {}, DOMException, performance: { now: () => clock, mark() {}, measure() {} },
    URL, URLSearchParams, Blob, File: globalThis.File, TextEncoder, TextDecoder, AbortController, AbortSignal, crypto: globalThis.crypto, structuredClone, fetch: async () => { throw new Error('no network in a test'); }, atob, btoa, Headers, Response, Request, FormData, Date: Clock,
    addEventListener(n, f) { (events[n] ||= []).push(f); }, removeEventListener(n, f) { events[n] = (events[n] || []).filter(x => x !== f); }, dispatchEvent() { return true; }
  };
  w.window = w.self = w.top = w.parent = w; w.globalThis = w;
  const c = vm.createContext(w);
  const run = (code, name) => vm.runInContext(code, c, { filename: name });
  // The page's own scripts, in the page's own order: files beside it, and the inline ones. Nothing from another address.
  const inline = [], order = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    const src = /\bsrc="([^"]+)"/.exec(m[1]);
    if (src && /^https?:/.test(src[1])) continue;
    if (/type="module"/.test(m[1])) { inline.push(m[2]); order.push(['module', m[2]]); continue; }
    order.push(src ? ['file', src[1].replace(/\?.*$/, '')] : ['inline', m[2]]);
  }
  w.PagewiseScan = scan;
  for (const [kind, what] of order) {
    if (kind === 'file') { if (/^(pwa-install|premium)\.js$/.test(what)) continue;     // the install button and the icons
      run(read(what), what); }
    else if (kind === 'inline') run(what, file);
    else if (/function aiAskWith\(/.test(what)) {
      // The AI's module needs the Firebase SDK; its front door does not, and that is where a picture is shown leaving.
      const at = what.indexOf('function aiAskWith('), door = what.slice(at, what.indexOf('\n}\n', at) + 2);
      w.aiAskRoutes = async (prompt, opts, engines) => { if (opts.signal && opts.signal.aborted) throw opts.signal.reason; return ai(prompt, opts, engines); };
      const mark = what.slice(what.indexOf('function taughtTake('), what.indexOf('/* The Gemini backup of such a call'));
      run(mark + door + '\nwindow.askGemini = function (prompt, opts) { return aiAskWith(prompt, opts || {}, ["openai", "gemini", "kimi"]); };\nwindow.aiReady = function () { return true; };', 'the AI’s front door');
    }
  }
  const FV = { serverTimestamp: () => db.stampNow, delete: () => ({ _delete: true }), increment: n => ({ _add: n }), arrayUnion: (...a) => a };
  w.firebase = { firestore: Object.assign(() => db, { FieldValue: FV, Timestamp: { now: () => ({ seconds: clock / 1000 }) } }), auth: () => ({ currentUser: w.currentUser }), apps: [] };
  function signIn(id, kids, idx = 0) {
    w.currentUser = { uid: id, email: id + '@example.test', emailVerified: true, isAnonymous: false, displayName: id, getIdToken: async () => 't' };
    w.myStudents = kids.map(k => ({ ...k })); w._activeIdx = idx; w.db = db; w.mistakes = [];
    w.PolymathAccess = { state: gate ? gate(id) : { phase: 'approved', uid: id, protected: true, record: { status: 'approved', children: [] } } };
  }
  signIn(uid, students);
  run('toast = (function (was) { return function (m, ms) { window.__said.push(String(m)); return was(m, ms); }; })(toast);', 'test');
  w.__said = [];
  const settle = async (n = 60) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };
  async function pass(ms) {                               // time goes by: every timer due is run, in order
    const until = clock + ms;
    for (let guard = 0; guard < 20000; guard++) {
      const due = [...timers.entries()].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      const [id, t] = due; clock = Math.max(clock, t.at);
      if (t.every) t.at = clock + t.every; else timers.delete(id);
      try { t.f(); } catch (e) { errors.push(e.stack || String(e)); }
      await new Promise(r => setImmediate(r));
    }
    clock = until; await settle(8);
  }
  return { w, document, $: id => document.getElementById(id), run, db, storage, canvases, errors, said, toasts: w.__said, events, signIn, settle, pass, get clock() { return clock; }, fireWindow: (n, e = {}) => (events[n] || []).forEach(f => f(e)) };
}
