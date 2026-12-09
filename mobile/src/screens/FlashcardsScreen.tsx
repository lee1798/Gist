import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { fonts, radius, useTheme } from '../theme';

type Props = { onStartReview?: () => void; onOpenLibrary?: () => void };

export function FlashcardsScreen({ onStartReview = () => {}, onOpenLibrary = () => {} }: Props) {
  const { colors } = useTheme();
  const { due, stats, streakDays, recent, state } = useFlashcards();

  if (state.cards.length === 0) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg, paddingHorizontal: 24 }}>
        <View style={{ height: 68, justifyContent: 'center' }}>
          <AppText variant="title" accessibilityRole="header">
            Flashcards
          </AppText>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingBottom: 24 }}>
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
            <Icon name="cards" size={44} color={colors.primaryText} />
          </View>
          <AppText variant="title" style={{ fontSize: 24, textAlign: 'center' }}>
            No words saved yet
          </AppText>
          <AppText color="muted" style={{ textAlign: 'center', maxWidth: 300 }}>
            While reading, tap a word and choose Save to flashcards. Your words will show up here.
          </AppText>
          <Button label="Open a book" onPress={onOpenLibrary} style={{ marginTop: 8, minWidth: 260 }} />
        </View>
      </SafeAreaView>
    );
  }

  const minutes = Math.max(1, Math.ceil(due.length / 3));
  const stat = (n: number, label: string) => (
    <View key={label} style={{ flex: 1, padding: 14, gap: 2, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
      <AppText variant="title" style={{ fontSize: 24 }}>
        {n}
      </AppText>
      <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
        {label}
      </AppText>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
        <View style={{ height: 44, justifyContent: 'center' }}>
          <AppText variant="title" accessibilityRole="header">
            Flashcards
          </AppText>
        </View>

        <View style={{ padding: 20, gap: 8, borderRadius: 20, backgroundColor: colors.primary }}>
          <AppText variant="overline" color="onPrimary" style={{ opacity: 0.85 }}>
            TODAY
          </AppText>
          <AppText variant="title" color="onPrimary">
            {due.length > 0 ? `${due.length} ${due.length === 1 ? 'word' : 'words'} due` : 'All caught up'}
          </AppText>
          <AppText color="onPrimary" style={{ opacity: 0.9, fontSize: 14 }}>
            {due.length > 0 ? `About ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}` : 'Come back tomorrow'}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Start review"
            accessibilityState={{ disabled: due.length === 0 }}
            disabled={due.length === 0}
            onPress={onStartReview}
            style={({ pressed }) => ({
              height: 48,
              marginTop: 4,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.surface,
              opacity: due.length === 0 ? 0.5 : pressed ? 0.85 : 1,
            })}
          >
            <AppText variant="label" color="primaryText">
              Start review
            </AppText>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {stat(stats.new, 'New')}
          {stat(stats.learning, 'Learning')}
          {stat(stats.known, 'Known')}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 14, backgroundColor: colors.tint }}>
          <AppText variant="label" style={{ fontSize: 14 }}>
            {streakDays > 0 ? `${streakDays}-day review streak` : 'Start a streak today'}
          </AppText>
          <AppText variant="caption" color="muted">
            {streakDays > 0 ? 'Keep it going' : 'Review one word'}
          </AppText>
        </View>

        <AppText variant="label">Recent words</AppText>
        <View style={{ borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          {recent.map((c, i) => (
            <View
              key={c.id}
              style={{
                minHeight: 56,
                paddingHorizontal: 16,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: colors.border,
              }}
            >
              <AppText variant="subtitle">{c.word}</AppText>
              <AppText style={{ fontFamily: fonts.tamil, fontSize: 16, lineHeight: 26 }} color="primaryText">
                {c.translation}
              </AppText>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
