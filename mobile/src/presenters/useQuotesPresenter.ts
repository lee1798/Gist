import { useEffect, useMemo, useRef, useState } from 'react';
import { Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { todayISO } from '../flashcards/scheduler';
import { buildQuotes, cannotOpenMessage, filterQuotes, jumpParams, QuoteItem, quoteBooks, quotesCountLabel, quotesToText, quoteShareText } from '../interactors/quotes/quotes';
import { useLibrary } from '../library/LibraryProvider';
import { RootStackParamList } from '../navigation/types';

type Nav = Pick<NativeStackNavigationProp<RootStackParamList>, 'navigate' | 'goBack'>;

/** Everything the Quotes screen knows and does, apart from drawing it. Decisions live in src/interactors/quotes. */
export function useQuotesPresenter(navigation: Nav) {
  const { state } = useAnnotations();
  const { books } = useLibrary();
  const [query, setQuery] = useState('');
  const [bookId, setBookId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const all = useMemo(() => buildQuotes(state.highlights, books), [state.highlights, books]);
  const shown = useMemo(() => filterQuotes(all, query, bookId), [all, query, bookId]);

  const say = (text: string) => {
    clearTimeout(timer.current);
    setNotice(text);
    timer.current = setTimeout(() => setNotice(null), 2500);
  };

  return {
    quotes: shown,
    hasQuotes: all.length > 0,
    countLabel: quotesCountLabel(shown.length, all.length),
    bookChips: quoteBooks(all),
    query,
    bookId,
    notice,
    setQuery,
    chooseBook: (id: string | null) => setBookId((cur) => (cur === id ? null : id)),
    clearFilters: () => {
      setQuery('');
      setBookId(null);
    },
    open: (q: QuoteItem) => (q.canOpen ? navigation.navigate('Reader', { bookId: q.bookId, ...jumpParams(q.locationKey) }) : say(cannotOpenMessage(q))),
    copy: (q: QuoteItem) => {
      Clipboard.setStringAsync(quoteShareText(q)).catch(() => undefined);
      say('Copied');
    },
    share: (q: QuoteItem) => {
      Share.share({ message: quoteShareText(q) }).catch(() => undefined);
    },
    exportText: () => {
      if (shown.length === 0) return say('No quotes to export.');
      Share.share({ message: quotesToText(shown, todayISO()), title: 'Quotes from Gist' }).catch(() => undefined);
    },
    close: () => navigation.goBack(),
  };
}
