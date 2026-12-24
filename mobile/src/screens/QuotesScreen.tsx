import React from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import { Snackbar } from '../components/Snackbar';
import { RootStackParamList } from '../navigation/types';
import { useQuotesPresenter } from '../presenters/useQuotesPresenter';
import { fonts, radius, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Quotes'>;

/** Every highlight from every book in one place. This file only draws; the logic is in useQuotesPresenter. */
export function QuotesScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const p = useQuotesPresenter(navigation);

  if (!p.hasQuotes) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScreenHeader title="Quotes" onBack={p.close} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 32 }}>
          <AppText variant="heading" style={{ textAlign: 'center' }}>
            No quotes yet
          </AppText>
          <AppText color="muted" style={{ textAlign: 'center', maxWidth: 280 }}>
            Press and hold a word while reading, then choose a colour to highlight it. Your highlights from every book appear here.
          </AppText>
        </View>
      </SafeAreaView>
    );
  }

  const chip = (label: string, on: boolean, onPress: () => void, key: string) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', backgroundColor: on ? colors.primary : colors.surface, borderWidth: 1, borderColor: on ? colors.primary : colors.hair }}
    >
      <AppText variant="caption" style={{ color: on ? colors.onPrimary : colors.text }} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Quotes" onBack={p.close} />
      <View style={{ paddingHorizontal: 24, gap: 10 }}>
        <TextInput
          accessibilityLabel="Search quotes"
          placeholder="Search quotes, notes and books"
          placeholderTextColor={colors.muted}
          value={p.query}
          onChangeText={p.setQuery}
          autoCorrect={false}
          style={{ minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, color: colors.text }}
        />
        {p.bookChips.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Book" contentContainerStyle={{ gap: 8 }}>
            {p.bookChips.map((b) => chip(`${b.title} ${b.count}`, p.bookId === b.bookId, () => p.chooseBook(b.bookId), b.bookId))}
          </ScrollView>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText variant="caption" color="muted">
            {p.countLabel}
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Export quotes as text" onPress={p.exportText} style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText variant="label">Export as text</AppText>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={p.quotes}
        keyExtractor={(q) => q.id}
        contentContainerStyle={{ padding: 24, paddingTop: 4, gap: 12 }}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', gap: 12, paddingTop: 24 }}>
            <AppText color="muted" style={{ textAlign: 'center' }}>
              No quotes match.
            </AppText>
            <Button label="Clear search" variant="secondary" onPress={p.clearFilters} />
          </View>
        }
        renderItem={({ item: q }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Quote from ${q.bookTitle}: ${q.text}${q.note ? `. Note: ${q.note}` : ''}`}
            onPress={() => p.open(q)}
            style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
          >
            <View style={{ width: 4, borderRadius: 2, backgroundColor: q.color }} />
            <View style={{ flex: 1, gap: 6 }}>
              <AppText style={{ fontFamily: fonts.serif, fontSize: 16, lineHeight: 24 }}>{q.text}</AppText>
              {q.note ? (
                <AppText variant="caption" color="muted">
                  Note: {q.note}
                </AppText>
              ) : null}
              <AppText variant="caption" color="muted" style={{ fontSize: 12 }} numberOfLines={1}>
                {q.bookTitle} · {q.createdAt}
              </AppText>
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Copy quote" onPress={() => p.copy(q)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <AppText variant="label">Copy</AppText>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Share quote" onPress={() => p.share(q)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <AppText variant="label">Share</AppText>
                </Pressable>
              </View>
            </View>
          </Pressable>
        )}
      />
      {p.notice && <Snackbar message={p.notice} bottom={24} />}
    </SafeAreaView>
  );
}
