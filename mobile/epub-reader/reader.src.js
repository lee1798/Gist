import ePub from 'epubjs';
import lora from '@expo-google-fonts/lora/400Regular/Lora_400Regular.ttf';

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
};

const viewer = () => document.getElementById('viewer');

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
  const hy = s.align === 'justify' ? 'auto' : 'manual';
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
  const isLetter = (c) => /[A-Za-z\u2019'-]/.test(c);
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
  if (found) {
    const cfi = contents.cfiFromRange(found.range);
    setSelection(cfi);
    const sentence = (found.range.startContainer.textContent || '').trim().slice(0, 240);
    post({ type: 'word', word: found.word, cfi, sentence });
  } else {
    clearSelection();
    post({ type: 'tap', zone: 'center' });
  }
}

async function load(msg) {
  settings = { ...settings, ...(msg.settings || {}) };
  try {
    const bytes = Uint8Array.from(atob(msg.data), (c) => c.charCodeAt(0));
    book = ePub();
    await book.open(bytes.buffer, 'binary');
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
    rendition.on('click', handleClick);
    // Swipe left or right to turn pages.
    let sx = 0;
    let sy = 0;
    rendition.on('touchstart', (e) => { const t = e.changedTouches[0]; sx = t.screenX; sy = t.screenY; });
    rendition.on('touchend', (e) => {
      const t = e.changedTouches[0];
      const dx = t.screenX - sx;
      const dy = t.screenY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        clearSelection();
        if (dx < 0) rendition.next(); else rendition.prev();
        post({ type: 'swipe', direction: dx < 0 ? 'next' : 'prev' });
      }
    });
    rendition.on('relocated', (loc) => {
      let pct = null;
      if (book.locations && book.locations.length()) pct = book.locations.percentageFromCfi(loc.start.cfi);
      post({
        type: 'relocated',
        cfi: loc.start.cfi,
        percentage: pct,
        chapter: chapterFor(loc.start.href),
        atStart: !!loc.atStart,
        atEnd: !!loc.atEnd,
      });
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
    book.locations.generate(1200).then(() => {
      post({ type: 'locations' });
      const cur = rendition.currentLocation();
      if (cur && cur.start) {
        post({ type: 'relocated', cfi: cur.start.cfi, percentage: book.locations.percentageFromCfi(cur.start.cfi), chapter: chapterFor(cur.start.href), atStart: !!cur.atStart, atEnd: !!cur.atEnd });
      }
    });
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

window.__fromRN = function (msg) {
  switch (msg.type) {
    case 'load': load(msg); break;
    case 'settings':
      settings = { ...settings, ...msg.settings };
      applyLayout();
      applyTheme();
      break;
    case 'next': if (rendition) rendition.next(); break;
    case 'prev': if (rendition) rendition.prev(); break;
    case 'goto': if (rendition) rendition.display(msg.cfi || msg.href); break;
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
  if (e.clientX < box.left) { clearSelection(); rendition.prev(); post({ type: 'tap', zone: 'left' }); }
  else if (e.clientX > box.right) { clearSelection(); rendition.next(); post({ type: 'tap', zone: 'right' }); }
  else post({ type: 'tap', zone: 'center' });
});

post({ type: 'ready' });
