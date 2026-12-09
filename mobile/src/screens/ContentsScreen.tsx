import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { ScreenHeader } from '../components/ScreenHeader';
import { sampleBooks } from '../data/sampleBooks';
import { sampleToc } from '../data/sampleChapter';
import { useLibrary } from '../library/LibraryProvider';
import { RootStackParamList } from '../navigation/types';
import { getToc } from '../reader/tocStore';
import { fonts, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Contents'>;

type Row = { title: string; right?: string; go: () => void };

export function ContentsScreen({ route, navigation }: Props) {
  const { bookId, current } = route.params;
  const { colors } = useTheme();
  const { books } = useLibrary();
  const book = books.find((b) => b.id === bookId) ?? sampleBooks.find((b) => b.id === bookId) ?? sampleBooks[0];

  // A real EPUB shows its own table of contents; the sample books show the sample one.
  const real = book.filePath ? getToc(bookId) : undefined;
  const rows: Row[] = real
    ? real.map((t) => ({ title: t.label || 'Untitled', go: () => navigation.navigate('Reader', { bookId, jumpToHref: t.href }) }))
    : sampleToc.map((c, i) => ({ title: c.title, right: `${Math.round(c.progress * 100)}%`, go: () => navigation.navigate('Reader', { bookId, chapter: i, jumpToParagraph: c.paragraph }) }));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Contents" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24 }}>
        <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 4 }}>
          <AppText variant="heading" style={{ fontSize: 22 }}>
            {book.title}
          </AppText>
          <AppText variant="caption" color="muted">
            {book.author}
          </AppText>
        </View>
        {rows.length === 0 && (
          <AppText color="muted" style={{ paddingHorizontal: 12 }}>
            This book has no table of contents.
          </AppText>
        )}
        {rows.map((c, i) => {
          const on = i === current;
          return (
            <Pressable
              key={`${i}-${c.title}`}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Chapter ${i + 1}, ${c.title}${on ? ', current chapter' : ''}`}
              onPress={c.go}
              style={{ minHeight: 60, paddingHorizontal: 12, marginBottom: 4, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: on ? colors.tint : 'transparent' }}
            >
              <View style={{ gap: 2, flex: 1 }}>
                <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
                  Chapter {i + 1}
                </AppText>
                <AppText style={{ fontFamily: on ? fonts.serifBold : fonts.serif, fontSize: 16, color: on ? colors.primaryText : colors.text }}>{c.title}</AppText>
              </View>
              {c.right ? (
                <AppText variant="caption" color="muted">
                  {c.right}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
