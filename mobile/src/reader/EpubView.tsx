import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { Linking } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { readerHtml } from './readerHtml';

export type EpubSettings = {
  fontFamily: string; // CSS font stack
  fontSize: number; // px
  lineHeight: number; // ratio, e.g. 1.7
  margin: number; // px, left and right
  align: 'left' | 'justify';
  color: string;
  bg: string;
  flow: 'pages' | 'scroll';
  insetTop: number;
  insetBottom: number;
  highlight: string;
  reduceMotion?: boolean;
  invertTaps?: boolean;
  twoColumns?: boolean;
  hyphenate?: boolean;
  pageAnimation?: 'slide' | 'reveal' | 'fade' | 'none';
};

export type TocItem = { label: string; href: string };

export type EpubViewHandle = {
  next: () => void;
  prev: () => void;
  goToPlace: (place: number) => void; // a 0-based page of the whole book
  goTo: (target: string) => void; // an EPUB CFI or a chapter href
  clearSelection: () => void;
  showHighlights: (items: { cfi: string; color: string }[]) => void;
  search: (query: string, id: number) => void;
  cancelSearch: () => void;
};

type Props = {
  base64?: string; // small books: the whole .epub file, base64 encoded
  lazy?: { size: number; read: (offset: number, length: number) => Promise<string> }; // big books: read in pieces
  initialCfi?: string;
  savedLocations?: { key: string; json: string }; // page numbers saved from last time
  onLocationsReady?: (value: { key: string; json: string }) => void;
  settings: EpubSettings;
  onLoaded?: (info: { title: string; author: string; toc: TocItem[] }) => void;
  onRelocated?: (info: { cfi: string; percentage: number | null; chapter: string; atStart: boolean; atEnd: boolean; page: number | null; pages: number | null; place: number | null; places: number | null }) => void;
  onWord?: (info: { word: string; cfi: string; sentence: string }) => void;
  onSelected?: (info: { text: string; cfi: string }) => void;
  onSearchResults?: (info: { id: number; results: { cfi: string; excerpt: string; chapter: string }[] }) => void;
  onSearchDone?: (info: { id: number; total: number }) => void;
  onForeignWord?: (word: string) => void;
  onTap?: (zone: 'left' | 'center' | 'right') => void;
  onError?: (message: string) => void;
};

/**
 * Shows a real EPUB using epub.js inside a WebView.
 * Tap a word: onWord. Tap blank space: onTap('center'). Tap the side margins or swipe: turns the page.
 */
const CHUNK = 384 * 1024; // a multiple of 4, so every piece is valid base64 on its own

export const EpubView = forwardRef<EpubViewHandle, Props>(function EpubView(props, ref) {
  const web = useRef<WebView<object>>(null);
  const loaded = useRef(false);

  const send = useCallback((msg: object) => {
    web.current?.injectJavaScript(`window.__fromRN(${JSON.stringify(msg)});true;`);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      next: () => send({ type: 'next' }),
      prev: () => send({ type: 'prev' }),
      goToPlace: (place: number) => send({ type: 'gotoPlace', place }),
      goTo: (target: string) => send({ type: 'goto', cfi: target }),
      clearSelection: () => send({ type: 'clearSelection' }),
      showHighlights: (items) => send({ type: 'highlights', items }),
      search: (query, id) => send({ type: 'search', query, id }),
      cancelSearch: () => send({ type: 'cancelSearch' }),
    }),
    [send],
  );

  // Push changed settings (theme, font, size, alignment...) once the book is open.
  useEffect(() => {
    if (loaded.current) send({ type: 'settings', settings: props.settings });
  }, [props.settings, send]);

  const onMessage = (e: WebViewMessageEvent) => {
    let m: any;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    switch (m.type) {
      case 'ready':
        // Send the file in pieces (about 384 KB each). One huge message can freeze or crash the WebView on big books.
        if (props.lazy) {
          send({ type: 'loadLazy', size: props.lazy.size, cfi: props.initialCfi, settings: props.settings, locations: props.savedLocations });
          break;
        }
        const b64 = props.base64 ?? '';
        send({ type: 'loadStart', length: b64.length, pad: b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0 });
        for (let i = 0; i < b64.length; i += CHUNK) send({ type: 'loadChunk', data: b64.slice(i, i + CHUNK) });
        send({ type: 'loadEnd', cfi: props.initialCfi, settings: props.settings, locations: props.savedLocations });
        break;
      case 'readRange':
        // The page asks for a piece of the big book file.
        props.lazy
          ?.read(m.offset, m.length)
          .then((data) => send({ type: 'range', id: m.id, data }))
          .catch(() => send({ type: 'range', id: m.id, error: 'read failed' }));
        break;
      case 'locationsReady':
        props.onLocationsReady?.({ key: m.key, json: m.json });
        break;
      case 'loaded':
        loaded.current = true;
        props.onLoaded?.({ title: m.title, author: m.author, toc: m.toc });
        break;
      case 'relocated':
        props.onRelocated?.({ cfi: m.cfi, percentage: m.percentage, chapter: m.chapter, atStart: m.atStart, atEnd: m.atEnd, page: m.page ?? null, pages: m.pages ?? null, place: m.place ?? null, places: m.places ?? null });
        break;
      case 'word':
        props.onWord?.({ word: m.word, cfi: m.cfi, sentence: m.sentence });
        break;
      case 'foreignWord':
        props.onForeignWord?.(m.word);
        break;
      case 'selected':
        props.onSelected?.({ text: m.text, cfi: m.cfi });
        break;
      case 'searchResults':
        props.onSearchResults?.({ id: m.id, results: m.results });
        break;
      case 'searchDone':
        props.onSearchDone?.({ id: m.id, total: m.total });
        break;
      case 'tap':
        props.onTap?.(m.zone);
        break;
      case 'link':
        if (/^https?:\/\//i.test(m.url)) Linking.openURL(m.url).catch(() => props.onError?.('That link can’t be opened.'));
        break;
      case 'error':
        props.onError?.(m.message);
        break;
      default:
        break;
    }
  };

  return (
    <WebView<object>
      ref={web}
      source={{ html: readerHtml }}
      originWhitelist={['*']}
      onMessage={onMessage}
      javaScriptEnabled
      domStorageEnabled={false}
      allowFileAccess={false}
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      setSupportMultipleWindows={false}
      style={{ flex: 1, backgroundColor: props.settings.bg }}
    />
  );
});
