import React, { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { AppText } from '../components/AppText';
import { BookCover } from '../components/BookCover';
import { Icon } from '../components/Icon';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { useLibrary } from '../library/LibraryProvider';
import { RootStackParamList } from '../navigation/types';
import { filterByText, splitMatches } from '../search/searchText';
import { fonts, radius, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'LibrarySearch'>;

function Highlighted({ text, query, style }: { text: string; query: string; style?: object }) {
  const { colors } = useTheme();
  return (
    <AppText style={style}>
      {splitMatches(text, query).map((p, i) =>
        p.match ? (
          <AppText key={i} style={[style, { color: colors.primaryText, fontFamily: fonts.serifBold }]}>
            {p.text}
          </AppText>
        ) : (
          p.text
        ),
      )}
    </AppText>
  );
}

export function LibrarySearchScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { books } = useLibrary();
  const { state } = useFlashcards();
  const { state: notes } = useAnnotations();
  const [query, setQuery] = useState('');

  const bookHits = filterByText(books, query, (b) => [b.title, b.author]);
  const wordHits = filterByText(state.cards, query, (c) => [c.word, c.translation]);
  const noteHits = filterByText(notes.highlights, query, (h) => [h.text, h.note ?? '']);
  const none = query.trim() && !bookHits.length && !wordHits.length && !noteHits.length;

  const label = (t: string) => (
    <AppText variant="overline" color="muted" style={{ marginTop: 8 }}>
      {t}
    </AppText>
  );
  const card = { padding: 12, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
        <View style={{ flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.primary }}>
          <Icon name="search" size={18} color={colors.muted} />
          <TextInput
            autoFocus
            accessibilityLabel="Search your library"
            value={query}
            onChangeText={setQuery}
            placeholder="Search books, words and notes"
            placeholderTextColor={colors.muted}
            style={{ flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.text, outlineStyle: 'none' } as any}
          />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel search" onPress={() => navigation.goBack()} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText color="primaryText" style={{ fontFamily: fonts.sansMedium, fontSize: 14 }}>
            Cancel
          </AppText>
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, gap: 10 }}>
        {!query.trim() && (
          <AppText color="muted" style={{ marginTop: 16 }}>
            Type a title, an author, a word you saved, or something from your notes.
          </AppText>
        )}
        {none ? (
          <AppText color="muted" style={{ marginTop: 16 }} accessibilityLiveRegion="polite">
            Nothing found for “{query.trim()}”.
          </AppText>
        ) : null}

        {bookHits.length > 0 && label('BOOKS')}
        {bookHits.map((b) => (
          <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={`${b.title} by ${b.author}`} onPress={() => navigation.navigate('Reader', { bookId: b.id })} style={[card, { flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
            <BookCover title={b.title} color={b.coverColor} coverUri={b.coverUri} width={40} height={56} />
            <View style={{ flex: 1, gap: 4 }}>
              <Highlighted text={b.title} query={query} style={{ fontFamily: fonts.serif, fontSize: 16 }} />
              <AppText variant="caption" color="muted">
                {b.author}
              </AppText>
            </View>
          </Pressable>
        ))}

        {wordHits.length > 0 && label('SAVED WORDS')}
        {wordHits.map((c) => (
          <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.word}, ${c.translation}`} onPress={() => navigation.navigate('Tabs', { screen: 'Cards' })} style={[card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 }]}>
            <Highlighted text={c.word} query={query} style={{ fontFamily: fonts.serif, fontSize: 16 }} />
            <AppText color="primaryText" style={{ fontFamily: fonts.tamil, fontSize: 16, lineHeight: 26 }}>
              {c.translation}
            </AppText>
          </Pressable>
        ))}

        {noteHits.length > 0 && label('IN YOUR NOTES')}
        {noteHits.map((h) => (
          <Pressable key={h.id} accessibilityRole="button" onPress={() => navigation.navigate('Notes', { bookId: h.bookId })} style={[card, { gap: 4 }]}>
            <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
              {h.label}
            </AppText>
            <Highlighted text={h.text} query={query} style={{ fontFamily: fonts.serif, fontSize: 15, lineHeight: 22 }} />
            {h.note ? <Highlighted text={h.note} query={query} style={{ fontSize: 13 }} /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
