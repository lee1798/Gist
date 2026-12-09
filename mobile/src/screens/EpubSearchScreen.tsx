import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { getSearcher, SearchHit, subscribeSearch } from '../reader/searchBridge';
import { RootStackParamList } from '../navigation/types';
import { centerExcerpt } from '../search/excerpt';
import { splitMatches } from '../search/searchText';
import { fonts, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'SearchInBook'>;
type Status = 'idle' | 'searching' | 'done' | 'unavailable' | 'noReply';

/** Searches inside a real EPUB. The reader below this screen does the work, chapter by chapter. */
export function EpubSearchScreen({ route, navigation }: Props) {
  const { bookId } = route.params;
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [total, setTotal] = useState(0);
  const currentId = useRef(0);
  const waitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopWaiting = () => {
    if (waitTimer.current) clearTimeout(waitTimer.current);
    waitTimer.current = null;
  };

  useEffect(
    () =>
      subscribeSearch(bookId, (e) => {
        if (e.id !== currentId.current) return; // an older search
        stopWaiting();
        if (e.type === 'results') setHits((h) => [...h, ...e.results].slice(0, 300));
        else {
          setTotal(e.total);
          setStatus('done');
        }
      }),
    [bookId],
  );

  // Start a search shortly after typing stops.
  useEffect(() => {
    const q = query.trim();
    const searcher = getSearcher(bookId);
    searcher?.cancel();
    stopWaiting();
    setHits([]);
    setTotal(0);
    if (q.length < 2) {
      setStatus('idle');
      return;
    }
    if (!searcher) {
      setStatus('unavailable');
      return;
    }
    const t = setTimeout(() => {
      const id = ++currentId.current;
      setStatus('searching');
      searcher.start(q, id);
      // An old reader build never answers: say so instead of searching forever.
      waitTimer.current = setTimeout(() => setStatus((s) => (s === 'searching' ? 'noReply' : s)), 10000);
    }, 400);
    return () => clearTimeout(t);
  }, [query, bookId]);

  useEffect(
    () => () => {
      stopWaiting();
      getSearcher(bookId)?.cancel();
    },
    [bookId],
  );

  const open = useCallback((cfi: string) => navigation.navigate('Reader', { bookId, jumpToCfi: cfi }), [navigation, bookId]);
  const q = query.trim();

  const message =
    status === 'unavailable'
      ? 'The book is not open yet. Go back to the reader and try again.'
      : status === 'noReply'
      ? 'Search did not respond. The reader needs to be rebuilt with search (see the README).'
      : q.length < 2
      ? null
      : status === 'searching' && hits.length === 0
      ? 'Searching…'
      : hits.length === 0 && status === 'done'
      ? `No results for “${q}”`
      : `${hits.length}${total > hits.length || hits.length >= 300 ? '+' : ''} ${hits.length === 1 ? 'result' : 'results'}${status === 'searching' ? ' so far…' : ' in this book'}`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="back" color={colors.text} />
        </Pressable>
        <View style={{ flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hair, marginRight: 8 }}>
          <Icon name="search" size={18} color={colors.muted} />
          <TextInput
            autoFocus
            accessibilityLabel="Search in this book"
            value={query}
            onChangeText={setQuery}
            placeholder="Search in this book"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            style={{ flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.text }}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={{ width: 28, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, gap: 12 }}>
        {message && (
          <AppText variant="caption" color="muted" accessibilityLiveRegion="polite">
            {message}
          </AppText>
        )}
        {hits.map((h, i) => (
          <Pressable
            key={`${i}-${h.cfi}`}
            accessibilityRole="button"
            accessibilityLabel={`Result${h.chapter ? ` in ${h.chapter}` : ''}: ${centerExcerpt(h.excerpt, q)}`}
            onPress={() => open(h.cfi)}
            style={{ padding: 14, gap: 6, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
          >
            {h.chapter ? (
              <AppText variant="caption" color="muted" style={{ fontSize: 12 }} numberOfLines={1}>
                {h.chapter}
              </AppText>
            ) : null}
            <AppText style={{ fontFamily: fonts.serif, fontSize: 15, lineHeight: 22 }}>
              {splitMatches(centerExcerpt(h.excerpt, q), q).map((part, j) => (
                <AppText key={j} style={{ fontFamily: part.match ? fonts.serifBold : fonts.serif, backgroundColor: part.match ? colors.tint : undefined }}>
                  {part.text}
                </AppText>
              ))}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
