import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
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
};

export type TocItem = { label: string; href: string };

export type EpubViewHandle = {
  next: () => void;
  prev: () => void;
  goTo: (target: string) => void; // an EPUB CFI or a chapter href
  clearSelection: () => void;
  showHighlights: (items: { cfi: string; color: string }[]) => void;
  search: (query: string, id: number) => void;
  cancelSearch: () => void;
};

type Props = {
  base64: string; // the .epub file, base64 encoded
  initialCfi?: string;
  settings: EpubSettings;
  onLoaded?: (info: { title: string; author: string; toc: TocItem[] }) => void;
  onRelocated?: (info: { cfi: string; percentage: number | null; chapter: string; atStart: boolean; atEnd: boolean }) => void;
  onWord?: (info: { word: string; cfi: string; sentence: string }) => void;
  onSelected?: (info: { text: string; cfi: string }) => void;
  onSearchResults?: (info: { id: number; results: { cfi: string; excerpt: string; chapter: string }[] }) => void;
  onSearchDone?: (info: { id: number; total: number }) => void;
  onTap?: (zone: 'left' | 'center' | 'right') => void;
  onError?: (message: string) => void;
};

/**
 * Shows a real EPUB using epub.js inside a WebView.
 * Tap a word: onWord. Tap blank space: onTap('center'). Tap the side margins or swipe: turns the page.
 */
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
        send({ type: 'load', data: props.base64, cfi: props.initialCfi, settings: props.settings });
        break;
      case 'loaded':
        loaded.current = true;
        props.onLoaded?.({ title: m.title, author: m.author, toc: m.toc });
        break;
      case 'relocated':
        props.onRelocated?.({ cfi: m.cfi, percentage: m.percentage, chapter: m.chapter, atStart: m.atStart, atEnd: m.atEnd });
        break;
      case 'word':
        props.onWord?.({ word: m.word, cfi: m.cfi, sentence: m.sentence });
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
