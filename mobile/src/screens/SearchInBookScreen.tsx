import React, { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { sampleChapter, sampleToc } from '../data/sampleChapter';
import { useLibrary } from '../library/LibraryProvider';
import { RootStackParamList } from '../navigation/types';
import { EpubSearchScreen } from './EpubSearchScreen';
import { findMatches, splitMatches } from '../search/searchText';
import { fonts, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'SearchInBook'>;

/** Searches the sample chapter, used for the built-in sample books. */
function SampleSearch({ route, navigation }: Props) {
  const { bookId } = route.params;
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const results = findMatches(sampleChapter, query);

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
            style={{ flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.text, outlineStyle: 'none' } as any}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={{ width: 28, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, gap: 12 }}>
        {query.trim().length >= 2 && (
          <AppText variant="caption" color="muted" accessibilityLiveRegion="polite">
            {results.length === 0 ? `No results for “${query.trim()}”` : `${results.length} ${results.length === 1 ? 'result' : 'results'} in this book`}
          </AppText>
        )}
        {results.map((m) => (
          <Pressable
            key={m.paragraph}
            accessibilityRole="button"
            accessibilityLabel={`Result in ${sampleToc[Math.min(m.paragraph, sampleToc.length - 1)].title}: ${m.text}`}
            onPress={() => navigation.navigate('Reader', { bookId, jumpToParagraph: m.paragraph })}
            style={{ padding: 14, gap: 6, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
          >
            <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
              Chapter {Math.min(m.paragraph, sampleToc.length - 1) + 1} · {sampleToc[Math.min(m.paragraph, sampleToc.length - 1)].title}
            </AppText>
            <AppText style={{ fontFamily: fonts.serif, fontSize: 15, lineHeight: 23 }}>
              {splitMatches(m.text, query).map((p, i) =>
                p.match ? (
                  <AppText key={i} style={{ fontFamily: fonts.serifBold, color: colors.primaryText, fontSize: 15, lineHeight: 23, textDecorationLine: 'underline' }}>
                    {p.text}
                  </AppText>
                ) : (
                  p.text
                ),
              )}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Real EPUB books are searched by the reader engine; sample books use the sample text. */
export function SearchInBookScreen(props: Props) {
  const { books } = useLibrary();
  const book = books.find((b) => b.id === props.route.params.bookId);
  if (book?.filePath) return <EpubSearchScreen {...props} />;
  return <SampleSearch {...props} />;
}
