import ePub from 'epubjs';
import { openLazyZip } from '../src/library/lazyZip';
import lora from '@expo-google-fonts/lora/400Regular/Lora_400Regular.ttf';
import { turnPlan } from './pageTurn';

// The WebView cannot see the app's fonts, so Lora is built into this page.
const fontCss = `@font-face{font-family:'Lora';src:url(${lora}) format('truetype')}`;
let drawn = new Map(); // cfi -> colour of the saved highlights on screen
function showHighlights(list) {
  if (!rendition) return;
  const next = new Map(list.map((h) => [h.cfi, h.color]));
  drawn.forEach((color, cfi) => {
    if (next.get(cfi) !== color) {
      try { rendition.annotations.remove(cfi, 'highlight'); } catch (e) {}
      drawn.delete(cfi);
    }
  });
  next.forEach((color, cfi) => {
    if (drawn.has(cfi)) return;
    try {
      rendition.annotations.highlight(cfi, {}, () => {}, 'gist-saved', { fill: color, 'fill-opacity': '0.45' });
      drawn.set(cfi, color);
    } catch (e) {} // a damaged location is skipped
  });
}

const post = (m) => {
  try {
    const s = JSON.stringify(m);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
  } catch (e) {}
};

let book = null;
let rendition = null;
let selectedCfi = null;
let themeCounter = 0;
let flatToc = [];

let settings = {
  fontFamily: "Lora, Georgia, serif",
  fontSize: 21,
  lineHeight: 1.7,
  margin: 28,
  align: 'left',
  color: '#2A1630',
  bg: '#F7F0F4',
  flow: 'pages',
  insetTop: 0,
  insetBottom: 0,
  highlight: '#E8588A',
  reduceMotion: false,
  pageAnimation: 'fade',
};

const viewer = () => document.getElementById('viewer');

// How a page turn looks is chosen in the settings (slide, fade or none); see pageTurn.js. The phone's "reduce animations" setting turns it off.
async function turn(dir) {
  if (!rendition || gliding) return;
  const el = viewer();
  const plan = turnPlan(settings.pageAnimation, settings.reduceMotion, dir);
  const go = async () => { try { await (dir === 'next' ? rendition.next() : rendition.prev()); } catch (e) {} };
  // A swipe in progress or the Slide style: move the strip itself
  if (plan.kind !== 'none' && (grab !== null || plan.kind === 'slide') && glideTurn(dir)) return;
  if (plan.kind === 'reveal') {
    if (lift || startLift(dir)) return endLift(true);
    if (glideTurn(dir)) return; // the copy is not ready yet: plain slide
  }
  grab = null;
  if (plan.kind === 'none') {
    go();
    return;
  }
  if (plan.kind === 'fade') {
    el.style.transition = `opacity ${plan.outMs}ms ease-out, transform ${plan.outMs}ms ease-out`;
    el.style.transform = 'translateX(0)';
    el.style.opacity = String(plan.dimTo);
    await go();
    requestAnimationFrame(() => {
      el.style.transition = `opacity ${plan.inMs}ms ease-in`;
      el.style.opacity = '1';
    });
    return;
  }
  // slide: carry on from where the finger left the page
  const far = Math.round(el.clientWidth * 0.35);
  el.style.transition = `transform ${plan.outMs}ms ease-in, opacity ${plan.outMs}ms ease-in`;
  el.style.transform = `translateX(${plan.sign * far}px)`;
  el.style.opacity = '0';
  await new Promise((done) => setTimeout(done, plan.outMs));
  await go();
  el.style.transition = 'none';
  el.style.transform = `translateX(${-plan.sign * far}px)`;
  void el.offsetWidth; // let the browser register the new start position before animating
  el.style.transition = `transform ${plan.inMs}ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity ${plan.inMs}ms ease-out`;
  el.style.transform = 'translateX(0)';
  el.style.opacity = '1';
}

// Inside a chapter the pages sit side by side in one scrolling strip, so scrolling it shows both pages moving together.
// Across a chapter edge there is no neighbour loaded yet; the whole viewer moves instead.
let grab = null; // strip position when the finger started dragging
let gliding = false;

function strip() {
  const m = rendition && rendition.manager;
  if (!m || !m.container || !m.layout || settings.flow === 'scroll' || m.settings.direction === 'rtl') return null;
  return { el: m.container, step: m.layout.delta, max: m.container.scrollWidth - m.container.offsetWidth };
}

function hasPage(s, from, dir) {
  const to = from + (dir === 'next' ? s.step : -s.step);
  return to >= -2 && to <= s.max + 2;
}

function glide(el, to, done) {
  const from = el.scrollLeft;
  const began = performance.now();
  const ms = 120 + 160 * Math.min(1, Math.abs(to - from) / el.offsetWidth);
  gliding = true;
  const frame = (now) => {
    const t = Math.min(1, Math.max(0, (now - began) / ms));
    el.scrollLeft = from + (to - from) * (1 - Math.pow(1 - t, 3));
    if (t < 1) requestAnimationFrame(frame);
    else { gliding = false; if (done) done(); }
  };
  requestAnimationFrame(frame);
}

function drag(dx) {
  if (gliding || turnPlan(settings.pageAnimation, settings.reduceMotion, 'next').kind === 'none') return;
  const s = strip();
  if (!s) return;
  if (lift) return moveLift(dx);
  if (settings.pageAnimation === 'reveal' && grab === null && startLift(dx < 0 ? 'next' : 'prev')) return moveLift(dx);
  if (grab === null) grab = s.el.scrollLeft;
  const el = viewer();
  el.style.transition = 'none';
  if (hasPage(s, grab, dx < 0 ? 'next' : 'prev')) {
    el.style.transform = 'translateX(0)';
    s.el.scrollLeft = grab - dx;
  } else {
    s.el.scrollLeft = grab;
    el.style.transform = `translateX(${Math.round(dx * 0.35)}px)`;
  }
}

function settle() {
  if (lift) { if (!gliding) endLift(false); return; }
  const s = strip();
  if (s && grab !== null) glide(s.el, grab);
  grab = null;
  const el = viewer();
  el.style.transition = 'transform 180ms ease-out';
  el.style.transform = 'translateX(0)';
}

// Slide away: a copy of the chapter lies on top as the page that moves, while the real strip waits underneath.
let sheet = null; // { el, page, view, key, ready }
let lift = null; // { from, dir } while the copy is showing

function prepareSheet() {
  if (lift || gliding) return;
  const s = settings.pageAnimation === 'reveal' && strip();
  const view = s && s.el.querySelector('.epub-view');
  const frame = view && view.querySelector('iframe');
  if (!frame || !frame.contentDocument) return;
  // Theme rules are added by script, so they are not in the markup: write them out for the copy
  const doc = frame.contentDocument;
  const rules = [...doc.styleSheets].map((css) => {
    try { return [...css.cssRules].map((r) => r.cssText).join('\n'); } catch (e) { return ''; }
  }).join('\n');
  const root = doc.documentElement.cloneNode(true);
  const style = doc.createElement('style');
  style.textContent = rules;
  (root.querySelector('head') || root).appendChild(style);
  const html = '<!DOCTYPE html>' + root.outerHTML;
  const box = s.el.getBoundingClientRect();
  const bg = getComputedStyle(document.body).backgroundColor;
  const key = [html, view.innerHTML.length, box.width, box.height, bg].join('|');
  if (sheet && sheet.key === key) return;
  if (sheet) sheet.el.remove();
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;visibility:hidden;pointer-events:none;z-index:5;background:${bg};box-shadow:0 0 18px rgba(0,0,0,.35)`;
  const page = document.createElement('div');
  page.style.cssText = `position:absolute;overflow:hidden;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
  const copy = view.cloneNode(true);
  const inner = copy.querySelector('iframe');
  inner.removeAttribute('src');
  inner.removeAttribute('id');
  inner.setAttribute('sandbox', 'allow-same-origin'); // shows the page, runs nothing
  const made = { el, page, view: copy, key, ready: false };
  inner.onload = () => { made.ready = true; };
  inner.srcdoc = html;
  page.appendChild(copy);
  el.appendChild(page);
  document.body.appendChild(el);
  sheet = made;
}

// The copy covers the screen showing the page at this strip position
function showSheet(at, x) {
  sheet.view.style.marginLeft = `${-at}px`;
  sheet.el.style.transform = `translateX(${x}px)`;
  sheet.el.style.visibility = 'visible';
}

// Forward: the current page leaves, uncovering the next. Back: the previous page slides in over the current one.
function startLift(dir) {
  const s = strip();
  if (!s || !sheet || !sheet.ready || !hasPage(s, s.el.scrollLeft, dir)) return false;
  lift = { from: s.el.scrollLeft, dir };
  if (dir === 'next') {
    showSheet(lift.from, 0);
    s.el.scrollLeft = lift.from + s.step;
  } else showSheet(lift.from - s.step, -window.innerWidth);
  return true;
}

function moveLift(dx) {
  const x = lift.dir === 'next' ? Math.min(0, dx) : Math.min(0, dx - window.innerWidth);
  sheet.el.style.transform = `translateX(${x}px)`;
}

function endLift(turned) {
  const { from, dir } = lift;
  const s = strip();
  const off = -window.innerWidth;
  const to = (dir === 'next') === turned ? off : 0;
  gliding = true;
  sheet.el.style.transition = 'transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)';
  sheet.el.style.transform = `translateX(${to}px)`;
  setTimeout(() => {
    if (dir === 'next' && !turned) s.el.scrollLeft = from;
    if (dir === 'prev' && turned) s.el.scrollLeft = from - s.step;
    sheet.el.style.visibility = 'hidden';
    sheet.el.style.transition = 'none';
    lift = null;
    gliding = false;
    if (turned) rendition.reportLocation();
  }, 270);
}

// Finishes a turn within the chapter; false when the next page is in another chapter.
function glideTurn(dir) {
  const s = strip();
  const from = grab !== null ? grab : s && s.el.scrollLeft;
  if (!s || !hasPage(s, from, dir)) return false;
  grab = null;
  viewer().style.transform = 'translateX(0)';
  glide(s.el, from + (dir === 'next' ? s.step : -s.step), () => rendition.reportLocation());
  return true;
}

// Whole-book page numbers ("3 / 9756"): the book is cut into screen-sized pieces once per font size and layout.
function charsPerPage() {
  const { w, h } = layoutSize();
  const perLine = Math.floor(w / (settings.fontSize * 0.52));
  const lines = Math.floor(h / (settings.fontSize * settings.lineHeight));
  return Math.max(300, Math.round(perLine * lines * 0.85));
}
function locationsKey() {
  const { w, h } = layoutSize();
  return [settings.fontSize, settings.lineHeight, settings.margin, Math.round(w), Math.round(h)].join('|');
}
let locationsFor = null; // the key the current page numbers were made for
let locationsRun = 0;
let makingKey = null; // the key a run in progress is making page numbers for
let locationsTimer = null;
const locationsReady = () => !!(book && book.locations && book.locations.length() && locationsFor);
function relocatedPayload(loc) {
  const ok = locationsReady();
  return {
    type: 'relocated',
    cfi: loc.start.cfi,
    percentage: ok ? book.locations.percentageFromCfi(loc.start.cfi) : null,
    chapter: chapterFor(loc.start.href),
    atStart: !!loc.atStart,
    atEnd: !!loc.atEnd,
    page: loc.start.displayed ? loc.start.displayed.page : null,
    pages: loc.start.displayed ? loc.start.displayed.total : null,
    place: ok ? book.locations.locationFromCfi(loc.start.cfi) : null,
    places: ok ? book.locations.length() : null,
  };
}
async function prepareLocations(saved) {
  const key = locationsKey();
  const run = ++locationsRun;
  makingKey = key;
  try {
    if (saved && saved.key === key && saved.json) {
      book.locations.load(saved.json);
    } else {
      await book.locations.generate(charsPerPage());
      if (run !== locationsRun) return; // the layout changed meanwhile; a newer run is in charge
      post({ type: 'locationsReady', key, json: book.locations.save() });
    }
    locationsFor = key;
    makingKey = null;
    post({ type: 'locations' });
    const cur = rendition && rendition.currentLocation();
    if (cur && cur.start) post(relocatedPayload(cur));
  } catch (e) {
    makingKey = null;
  }
}
function refreshLocationsSoon() {
  if (!book || !rendition) return;
  const key = locationsKey();
  if (locationsFor === key || makingKey === key) return;
  locationsFor = null;
  clearTimeout(locationsTimer);
  locationsTimer = setTimeout(() => prepareLocations(null), 1500);
}

function layoutSize() {
  const w = Math.max(100, window.innerWidth - settings.margin * 2);
  const h = Math.max(100, window.innerHeight - settings.insetTop - settings.insetBottom);
  return { w, h };
}

function applyLayout() {
  const el = viewer();
  const { w, h } = layoutSize();
  document.body.style.background = settings.bg;
  el.style.width = w + 'px';
  el.style.height = h + 'px';
  el.style.margin = settings.insetTop + 'px auto 0';
  if (rendition) rendition.resize(w, h);
}

function applyTheme() {
  if (!rendition) return;
  const s = settings;
  const hy = s.hyphenate ?? s.align === 'justify' ? 'auto' : 'manual';
  rendition.spread(s.twoColumns ? 'auto' : 'none', 600);
  const ff = s.fontFamily + ' !important';
  const rules = {
    html: { background: s.bg + ' !important' },
    body: {
      color: s.color + ' !important',
      background: s.bg + ' !important',
      'font-family': ff,
      'font-size': s.fontSize + 'px !important',
      'line-height': s.lineHeight + ' !important',
      hyphens: hy + ' !important',
      '-webkit-hyphens': hy + ' !important',
    },
    'p, li, blockquote, div': {
      'text-align': s.align + ' !important',
      'line-height': s.lineHeight + ' !important',
      color: s.color + ' !important',
      'font-family': ff,
      'font-size': s.fontSize + 'px !important',
      hyphens: hy + ' !important',
      '-webkit-hyphens': hy + ' !important',
    },
    'h1, h2, h3, h4': { color: s.color + ' !important', 'font-family': ff, 'text-align': 'left !important' },
    a: { color: 'inherit !important' },
  };
  const name = 'gist-' + ++themeCounter;
  rendition.themes.register(name, rules);
  rendition.themes.select(name);
}

function flattenToc(items, out = []) {
  (items || []).forEach((it) => {
    out.push({ label: (it.label || '').trim(), href: it.href });
    flattenToc(it.subitems, out);
  });
  return out;
}

function chapterFor(href) {
  if (!href) return '';
  const base = href.split('#')[0];
  const hit = flatToc.find((t) => t.href.split('#')[0] === base);
  return hit ? hit.label : '';
}

// Find the word under a tap, using the browser's caret APIs.
function wordAt(doc, x, y) {
  let node = null;
  let offset = 0;
  if (doc.caretRangeFromPoint) {
    const r = doc.caretRangeFromPoint(x, y);
    if (r) { node = r.startContainer; offset = r.startOffset; }
  } else if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    if (p) { node = p.offsetNode; offset = p.offset; }
  }
  if (!node || node.nodeType !== 3) return null;
  const text = node.textContent || '';
  const isLetter = (c) => /[A-Za-z\u00C0-\u024F\u2019'-]/.test(c);
  // A letter from another script (for example Tamil) is not an English word: tell the app, so it can say so.
  const isForeign = (c) => !!c && /\p{L}/u.test(c) && !/[A-Za-z\u00C0-\u024F]/.test(c);
  if (isForeign(text[offset]) || (!isLetter(text[offset] || ' ') && isForeign(text[offset - 1]))) {
    let fa = isForeign(text[offset]) ? offset : offset - 1;
    let fb = fa;
    while (fa > 0 && /\p{L}|\p{M}/u.test(text[fa - 1])) fa--;
    while (fb < text.length && /\p{L}|\p{M}/u.test(text[fb])) fb++;
    const fr = doc.createRange();
    fr.setStart(node, fa);
    fr.setEnd(node, fb);
    const hitF = Array.from(fr.getClientRects()).some((q) => x >= q.left - 4 && x <= q.right + 4 && y >= q.top - 4 && y <= q.bottom + 4);
    if (hitF) return { foreign: text.slice(fa, fb) };
    return null;
  }
  let a = offset;
  let b = offset;
  while (a > 0 && isLetter(text[a - 1])) a--;
  while (b < text.length && isLetter(text[b])) b++;
  let word = text.slice(a, b).replace(/^['\u2019-]+|['\u2019-]+$/g, '');
  if (!word) return null;
  // Make sure the tap was really on the word, not blank space next to it.
  const range = doc.createRange();
  range.setStart(node, a);
  range.setEnd(node, b);
  const rects = Array.from(range.getClientRects());
  const hit = rects.some((q) => x >= q.left - 4 && x <= q.right + 4 && y >= q.top - 4 && y <= q.bottom + 4);
  if (!hit) return null;
  return { word, range };
}

function clearSelection() {
  if (rendition && selectedCfi) {
    try { rendition.annotations.remove(selectedCfi, 'highlight'); } catch (e) {}
  }
  selectedCfi = null;
}

function setSelection(cfi) {
  clearSelection();
  selectedCfi = cfi;
  rendition.annotations.highlight(cfi, {}, () => {}, 'gist-sel', {
    fill: settings.highlight,
    'fill-opacity': '0.3',
  });
}

function handleClick(e, contents) {
  if (String(contents.window.getSelection())) return; // text is being selected, not tapped
  // Inside the book area: tap a word to translate, tap blank space to show or hide the controls.
  const found = wordAt(contents.document, e.clientX, e.clientY);
  if (found && found.foreign) {
    clearSelection();
    post({ type: 'foreignWord', word: found.foreign });
  } else if (found) {
    const cfi = contents.cfiFromRange(found.range);
    setSelection(cfi);
    const sentence = (found.range.startContainer.textContent || '').trim().slice(0, 240);
    post({ type: 'word', word: found.word, cfi, sentence });
  } else {
    clearSelection();
    post({ type: 'tap', zone: 'center' });
  }
}

// ---- Big books: read the file in pieces through the app, and load images only for the chapter on screen ----
const BOOK_BASE = '/book/';
let rangeCounter = 0;
const pendingRanges = new Map();
const b64ToBytes = (b64) => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const readPiece = (offset, length) =>
  new Promise((resolve, reject) => {
    const id = ++rangeCounter;
    pendingRanges.set(id, { resolve, reject });
    post({ type: 'readRange', id, offset, length });
  });
// Ask for at most 1 MB at a time, so no single message to the app is huge.
async function readRange(offset, length) {
  const PIECE = 1024 * 1024;
  if (length <= PIECE) return readPiece(offset, length);
  const out = new Uint8Array(length);
  for (let at = 0; at < length; at += PIECE) out.set(await readPiece(offset + at, Math.min(PIECE, length - at)), at);
  return out;
}
const mimeFor = (path) => {
  const ext = (path.split('.').pop() || '').toLowerCase();
  return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', css: 'text/css', ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' }[ext] || 'application/octet-stream';
};
const textOf = (bytes) => new TextDecoder('utf-8').decode(bytes);

function lazyBook(zip) {
  // epub.js asks for files by address; we answer from the zip.
  const pathOf = (url) => decodeURI(String(url).split('#')[0].split('?')[0]).replace(/^.*?\/book\//, '');
  const requestMethod = async (url, type) => {
    const path = pathOf(url);
    const bytes = await zip.read(path);
    const kind = type || (path.split('.').pop() || '').toLowerCase();
    const parse = (mime) => new DOMParser().parseFromString(textOf(bytes), mime);
    if (['xml', 'opf', 'ncx'].includes(kind)) return parse('text/xml');
    if (kind === 'xhtml') return parse('application/xhtml+xml');
    if (kind === 'html' || kind === 'htm') return parse('text/html');
    if (kind === 'json') return JSON.parse(textOf(bytes));
    if (kind === 'blob') return new Blob([bytes], { type: mimeFor(path) });
    if (kind === 'binary') return bytes.buffer;
    return textOf(bytes);
  };

  // Blob addresses for the images of the chapters near the one being read; older ones are released.
  const perSection = new Map();
  const blobFor = async (path, mine) => {
    if (mine.has(path)) return mine.get(path);
    if (!zip.has(path)) return null;
    const url = URL.createObjectURL(new Blob([await zip.read(path)], { type: mimeFor(path) }));
    mine.set(path, url);
    return url;
  };
  const resolveIn = (baseUrl, ref) => {
    if (!ref || /^(data:|blob:|https?:|#|\/\/)/i.test(ref)) return null;
    try {
      // baseUrl is the chapter's address: absolute (file:///book/...) or just a path (/book/...).
      const base = /^[a-z][a-z0-9+.-]*:/i.test(baseUrl) ? baseUrl : 'http://book' + baseUrl;
      return decodeURI(new URL(ref, base).pathname).replace(/^.*?\/book\//, '');
    } catch (e) {
      return null;
    }
  };
  const cssWithUrls = async (css, cssPath, mine) => {
    const found = [...css.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g)];
    let out = css;
    for (const m of found) {
      const path = resolveIn('/book/' + cssPath, m[2]);
      const url = path ? await blobFor(path, mine) : null;
      if (url) out = out.split(m[0]).join(`url(${url})`);
    }
    return out;
  };
  const inline = async (html, section) => {
    const mine = new Map();
    let out = html;
    // images
    const tags = [...html.matchAll(/<(img|image)\b[^>]*>/gi)];
    for (const t of tags) {
      let tag = t[0];
      const m = tag.match(/\s((?:xlink:)?href|src)\s*=\s*("([^"]*)"|'([^']*)')/i);
      if (!m) continue;
      const path = resolveIn(section.url, m[3] ?? m[4]);
      const url = path ? await blobFor(path, mine) : null;
      if (url) out = out.replace(t[0], tag.replace(m[0], ` ${m[1]}="${url}"`));
    }
    // stylesheets become <style> blocks (fonts and pictures inside them are loaded the same way)
    const links = [...html.matchAll(/<link\b[^>]*rel\s*=\s*["']stylesheet["'][^>]*>/gi)];
    for (const l of links) {
      const href = l[0].match(/href\s*=\s*("([^"]*)"|'([^']*)')/i);
      const path = href ? resolveIn(section.url, href[2] ?? href[3]) : null;
      if (!path || !zip.has(path)) continue;
      const css = await cssWithUrls(textOf(await zip.read(path)), path, mine);
      out = out.replace(l[0], '<style>' + css.replace(/<\/style/gi, '<\\/style') + '</style>');
    }
    // release the pictures of chapters far from this one
    perSection.set(section.index, mine);
    if (perSection.size > 5) {
      const oldest = [...perSection.keys()].sort((a, b) => Math.abs(b - section.index) - Math.abs(a - section.index))[0];
      perSection.get(oldest).forEach((u) => URL.revokeObjectURL(u));
      perSection.delete(oldest);
    }
    return out;
  };

  const b = ePub({ requestMethod, replacements: 'none' });
  b.spine.hooks.serialize.register(async (output, section) => {
    section.output = await inline(section.output, section);
  });
  return b;
}

async function load(msg) {
  settings = { ...settings, ...(msg.settings || {}) };
  try {
    if (msg.lazySize) {
      // Big book: read in pieces through the app, images only for the chapter on screen.
      const zip = await openLazyZip({ size: msg.lazySize, read: readRange });
      book = lazyBook(zip);
      await book.open(BOOK_BASE, 'directory');
    } else if (msg.bytes) {
      // Already decoded piece by piece (big books)
      book = ePub();
      await book.open(msg.bytes.buffer, 'binary');
    } else {
      // A plain loop is several times faster than Uint8Array.from(..., callback) on small books.
      const bin = atob(msg.data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      book = ePub();
      await book.open(bytes.buffer, 'binary');
    }
    applyLayout();
    const { w, h } = layoutSize();
    rendition = book.renderTo('viewer', {
      width: w,
      height: h,
      flow: settings.flow === 'scroll' ? 'scrolled-doc' : 'paginated',
      spread: 'none',
      allowScriptedContent: false,
    });
    rendition.hooks.content.register((contents) => {
      contents.document.documentElement.setAttribute('lang', 'en');
      const style = contents.document.createElement('style');
      style.textContent = fontCss;
      contents.document.head.appendChild(style);
    });
    rendition.hooks.content.register(addExtras);
    rendition.on('click', handleClick);
    // Swipe left or right to turn pages.
    let sx = 0;
    let st = 0;
    let sy = 0;
    rendition.on('touchstart', (e) => { const t = e.changedTouches[0]; sx = t.screenX; sy = t.screenY; st = Date.now(); });
    rendition.on('touchmove', (e) => {
      const t = e.changedTouches[0];
      const dx = t.screenX - sx;
      // Sideways only; a long press that started a text selection stays still
      const selecting = rendition.getContents().some((c) => String(c.window.getSelection()).length > 0);
      if (!selecting && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(t.screenY - sy) * 1.2) drag(dx);
    });
    rendition.on('touchcancel', settle);
    rendition.on('touchend', (e) => {
      const t = e.changedTouches[0];
      const dx = t.screenX - sx;
      const dy = t.screenY - sy;
      // A long swipe or a quick short flick, and not mostly up or down
      const flick = Date.now() - st < 250 && Math.abs(dx) > 24;
      if ((Math.abs(dx) > 40 || flick) && Math.abs(dx) > Math.abs(dy) * 1.2) {
        clearSelection();
        turn(dx < 0 ? 'next' : 'prev');
        post({ type: 'swipe', direction: dx < 0 ? 'next' : 'prev' });
      } else {
        settle();
      }
    });
    rendition.on('relocated', (loc) => {
      post(relocatedPayload(loc));
      setTimeout(prepareSheet, 60);
    });
    rendition.on('selected', (cfiRange, contents) => {
      const text = contents.window.getSelection().toString().trim();
      if (text) post({ type: 'selected', text, cfi: cfiRange });
    });
    applyTheme();
    await rendition.display(msg.cfi || undefined);
    const meta = await book.loaded.metadata;
    const nav = await book.loaded.navigation;
    flatToc = flattenToc(nav.toc);
    post({ type: 'loaded', title: meta.title || '', author: meta.creator || '', toc: flatToc });
    prepareLocations(msg.locations);
  } catch (err) {
    post({ type: 'error', message: String((err && err.message) || err) });
  }
}

// Search the whole book one chapter at a time, so results can appear while it runs.
let searchToken = 0;
async function runSearch(msg) {
  const token = ++searchToken;
  const q = String(msg.query || '').trim();
  if (!book || q.length < 2) { post({ type: 'searchDone', id: msg.id, total: 0 }); return; }
  let total = 0;
  for (const item of book.spine.spineItems) {
    if (token !== searchToken) return; // a newer search started
    try {
      await item.load(book.load.bind(book));
      const hits = typeof item.find === 'function' ? item.find(q) : [];
      item.unload();
      if (hits.length) {
        total += hits.length;
        post({ type: 'searchResults', id: msg.id, results: hits.slice(0, 50).map((h) => ({ cfi: h.cfi, excerpt: h.excerpt, chapter: chapterFor(item.href) })) });
      }
    } catch (e) { /* a chapter that cannot be read is skipped */ }
    if (total >= 300) break;
  }
  if (token === searchToken) post({ type: 'searchDone', id: msg.id, total });
}

// A big book is decoded piece by piece straight into one array. This avoids joining the whole text into one huge string.
let bookBytes = null;
let bookOffset = 0;
window.__fromRN = function (msg) {
  switch (msg.type) {
    case 'load': load(msg); break;
    case 'loadLazy': load({ lazySize: msg.size, cfi: msg.cfi, settings: msg.settings, locations: msg.locations }); break;
    case 'range': {
      const p = pendingRanges.get(msg.id);
      if (!p) break;
      pendingRanges.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error)); else p.resolve(b64ToBytes(msg.data));
      break;
    }
    // Big books arrive in pieces so no single message is huge.
    case 'loadStart':
      // msg.length is the base64 length and msg.pad the number of "=" at its end.
      bookBytes = new Uint8Array((msg.length / 4) * 3 - msg.pad);
      bookOffset = 0;
      break;
    case 'loadChunk': {
      const bin = atob(msg.data); // each piece is a multiple of 4 characters, so it decodes on its own
      for (let i = 0; i < bin.length; i++) bookBytes[bookOffset + i] = bin.charCodeAt(i);
      bookOffset += bin.length;
      break;
    }
    case 'loadEnd': {
      const bytes = bookBytes;
      bookBytes = null;
      load({ bytes, cfi: msg.cfi, settings: msg.settings, locations: msg.locations });
      break;
    }
    case 'settings':
      settings = { ...settings, ...msg.settings };
      applyLayout();
      applyTheme();
      setTimeout(prepareSheet, 300);
      refreshLocationsSoon();
      break;
    case 'next': turn('next'); break;
    case 'prev': turn('prev'); break;
    case 'gotoPlace':
      rememberPlace();
      if (rendition && locationsReady()) rendition.display(book.locations.cfiFromLocation(msg.place));
      break;
    case 'goto': rememberPlace(); if (rendition) rendition.display(msg.cfi || msg.href); break;
    case 'clearSelection':
      clearSelection();
      if (rendition) rendition.getContents().forEach((c) => c.window.getSelection().removeAllRanges());
      break;
    case 'highlights': showHighlights(msg.items); break;
    case 'search': runSearch(msg); break;
    case 'cancelSearch': searchToken++; break;
    default: break;
  }
};

function onMessage(ev) {
  try {
    const m = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
    if (m && m.type) window.__fromRN(m);
  } catch (e) {}
}
window.addEventListener('message', onMessage);
document.addEventListener('message', onMessage);
window.addEventListener('resize', () => { if (rendition) applyLayout(); });

// Taps in the side margins (outside the book area) also turn pages.
document.addEventListener('click', (e) => {
  if (!rendition || e.target.closest('#viewer')) return;
  const box = viewer().getBoundingClientRect();
  const back = settings.invertTaps ? 'next' : 'prev';
  const fwd = settings.invertTaps ? 'prev' : 'next';
  if (e.clientX < box.left) { clearSelection(); turn(back); post({ type: 'tap', zone: 'left' }); }
  else if (e.clientX > box.right) { clearSelection(); turn(fwd); post({ type: 'tap', zone: 'right' }); }
  else post({ type: 'tap', zone: 'center' });
});

// "Back to where you were": every jump pushes the current place, like browser history.
const places = [];
const backButton = document.createElement('button');
backButton.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:50;display:none;padding:8px 14px;border-radius:18px;border:0;background:#5B2A6E;color:#fff';
backButton.textContent = '↩ Back';
backButton.addEventListener('click', (e) => {
  e.stopPropagation();
  const cfi = places.pop();
  if (cfi) rendition.display(cfi);
  if (!places.length) backButton.style.display = 'none';
});
document.body.appendChild(backButton);

function rememberPlace() {
  const loc = rendition && rendition.currentLocation();
  if (!loc || !loc.start) return;
  places.push(loc.start.cfi);
  backButton.style.display = 'block';
}

// Full-screen panel for footnotes and pictures. It covers the page, so pages can't turn behind it.
function showPanel(node) {
  const panel = document.createElement('div');
  panel.style.cssText = `position:fixed;inset:0;z-index:100;overflow:auto;padding:24px;background:${settings.bg};color:${settings.color};touch-action:pinch-zoom pan-x pan-y`;
  const close = document.createElement('button');
  close.textContent = '✕ Close';
  close.style.cssText = 'position:sticky;top:0;left:0;padding:8px 14px';
  close.addEventListener('click', (e) => { e.stopPropagation(); panel.remove(); });
  panel.append(close, node);
  document.body.appendChild(panel);
}

function showImage(src) {
  const img = document.createElement('img');
  img.src = src;
  img.style.cssText = 'display:block;width:100%;margin-top:12px';
  let scale = 1;
  img.addEventListener('click', (e) => { e.stopPropagation(); scale = scale >= 3 ? 1 : scale + 1; img.style.width = scale * 100 + '%'; });
  showPanel(img);
}

function addExtras(contents) {
  const doc = contents.document;
  doc.addEventListener('click', (e) => {
    const img = e.target.closest && e.target.closest('img');
    const link = e.target.closest && e.target.closest('a[href]');
    const href = link ? link.getAttribute('href') : '';
    const isNote = link && (/noteref/.test(link.getAttribute('epub:type') || '') || /^\[?\d{1,3}\]?$/.test(link.textContent.trim()));
    const note = isNote && href.startsWith('#') && doc.getElementById(href.slice(1));
    if (/^https?:/i.test(href)) post({ type: 'link', url: href });
    else if (note) {
      const p = document.createElement('p');
      p.textContent = note.textContent;
      showPanel(p);
    } else if (img && !link) showImage(img.src);
    else { if (link) rememberPlace(); return; }
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}

post({ type: 'ready' });
