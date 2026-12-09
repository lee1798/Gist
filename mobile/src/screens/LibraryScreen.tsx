import React, { useMemo } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { BookCover } from '../components/BookCover';
import { BookRow } from '../components/BookRow';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { Book, sampleBooks } from '../data/sampleBooks';
import { isMissingFile } from '../library/missingFile';
import { radius, useTheme } from '../theme';

type Props = {
  books?: Book[];
  onOpenBook?: (book: Book) => void;
  onAddBook?: () => void;
  onSearch?: () => void;
  onScan?: () => void;
  onBookLongPress?: (book: Book) => void;
  banner?: string | null;
};

export function LibraryScreen({
  books = sampleBooks,
  onOpenBook = () => {},
  onAddBook = () => {},
  onSearch = () => {},
  onScan = () => {},
  onBookLongPress = () => {},
  banner = null,
}: Props) {
  const { colors } = useTheme();

  // The most recently read book is shown as "Continue reading".
  const { current, others } = useMemo(() => {
    const sorted = [...books].sort((a, b) => (b.lastReadAt ?? '').localeCompare(a.lastReadAt ?? ''));
    const first = sorted.find((b) => b.progress > 0 && !isMissingFile(b)) ?? null;
    return { current: first, others: sorted.filter((b) => b.id !== first?.id) };
  }, [books]);

  if (books.length === 0) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
        {banner ? <Banner message={banner} /> : null}
        <View style={{ height: 68, paddingHorizontal: 24, justifyContent: 'center' }}>
          <AppText variant="title" accessibilityRole="header">
            Library
          </AppText>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingBottom: 24, paddingHorizontal: 24 }}>
          <View
            style={{
              width: 96,
              height: 96,
              borderRadius: 48,
              backgroundColor: colors.tint,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 8,
            }}
          >
            <Icon name="book" size={44} color={colors.primaryText} />
          </View>
          <AppText variant="title" style={{ fontSize: 24, textAlign: 'center' }}>
            Your library is empty
          </AppText>
          <AppText color="muted" style={{ textAlign: 'center', maxWidth: 300 }}>
            Add an EPUB or PDF from your phone to start reading. Tap any word to see its Tamil meaning.
          </AppText>
          <Button label="Add your first book" onPress={onAddBook} style={{ marginTop: 8, minWidth: 260 }} />
          <Pressable accessibilityRole="button" onPress={onScan} style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText variant="caption" color="primaryText" style={{ fontFamily: 'Inter_500Medium', fontSize: 14 }}>
              or scan a printed page
            </AppText>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const header = (
    <View style={{ gap: 16, paddingBottom: 8 }}>
      <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText variant="title" accessibilityRole="header">
          Library
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search books"
          onPress={onSearch}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.hair,
          }}
        >
          <Icon name="search" color={colors.text} />
        </Pressable>
      </View>

      {current && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Continue reading ${current.title}`}
          onPress={() => onOpenBook(current)}
          onLongPress={() => onBookLongPress(current)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            gap: 16,
            padding: 12,
            borderRadius: radius.lg,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            opacity: pressed ? 0.9 : 1,
          })}
        >
          <BookCover title={current.title} color={current.coverColor} coverUri={current.coverUri} width={84} height={120} showTitle />
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <View style={{ gap: 6 }}>
              <AppText variant="overline" color="muted">
                CONTINUE READING
              </AppText>
              <AppText variant="heading" numberOfLines={2}>
                {current.title}
              </AppText>
              <AppText variant="caption" color="muted">
                {current.author}
              </AppText>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ProgressBar value={current.progress} style={{ flex: 1 }} />
              <AppText variant="caption" color="muted">
                {Math.round(current.progress * 100)}%
              </AppText>
            </View>
          </View>
        </Pressable>
      )}

      {others.length > 0 && (
        <AppText variant="label" style={{ marginTop: 12 }}>
          All books
        </AppText>
      )}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      {banner ? <Banner message={banner} /> : null}
      <FlatList
        data={others}
        keyExtractor={(b) => b.id}
        ListHeaderComponent={header}
        renderItem={({ item }) => <BookRow book={item} onPress={onOpenBook} onLongPress={onBookLongPress} />}
        ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 110 }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add book"
        onPress={onAddBook}
        style={({ pressed }) => ({
          position: 'absolute',
          right: 24,
          bottom: 24,
          width: 56,
          height: 56,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primary,
          opacity: pressed ? 0.9 : 1,
          elevation: 6,
          shadowColor: colors.primary,
          shadowOpacity: 0.35,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
        })}
      >
        <Icon name="plus" color={colors.onPrimary} />
      </Pressable>
    </SafeAreaView>
  );
}
