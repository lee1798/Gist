import React from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { cardLabel, ratingLabel, ratings } from '../interactors/review/session';
import { RootStackParamList } from '../navigation/types';
import { useReviewPresenter } from '../presenters/useReviewPresenter';
import { fonts, radius, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Review'>;

/** Reviews due flashcards. This file only draws; the logic is in useReviewPresenter. */
export function ReviewScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const p = useReviewPresenter(navigation);
  const { card, revealed, preview, summary } = p;

  if (p.finished || !card) {
    const stat = (value: string, label: string) => (
      <View key={label} style={{ flex: 1, padding: 14, gap: 2, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
        <AppText variant="title" style={{ fontSize: 22 }}>
          {value}
        </AppText>
        <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
          {label}
        </AppText>
      </View>
    );
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={44} color={colors.primaryText} />
        </View>
        <AppText variant="title" style={{ textAlign: 'center' }} accessibilityRole="header">
          {summary.title}
        </AppText>
        <AppText color="muted" style={{ textAlign: 'center', maxWidth: 300 }}>
          {summary.message}
        </AppText>
        {summary.stats.length > 0 && <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>{summary.stats.map((s) => stat(s.value, s.label))}</View>}
        <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 8 }}>
          <Button label="Back to cards" onPress={p.close} />
          {p.canReviewAgain && <Button label="Review again" variant="secondary" onPress={p.restart} />}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 12, gap: 16 }}>
        <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close review" onPress={p.close} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" color={colors.text} />
          </Pressable>
          <AppText variant="label" accessibilityRole="header">
            Review
          </AppText>
          <AppText variant="caption" color="muted" style={{ width: 44, textAlign: 'right' }}>
            {p.position} / {p.total}
          </AppText>
        </View>
        <ProgressBar value={p.progress} />

        <Animated.View style={{ transform: [{ scaleX: p.flip }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cardLabel(card.word, revealed)}
          onPress={p.reveal}
          style={{
            marginTop: 16,
            minHeight: 420,
            padding: 24,
            gap: 12,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.xl,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <AppText variant="overline" color="muted">
            ENGLISH
          </AppText>
          <AppText variant="title" style={{ fontSize: 44, lineHeight: 54, textAlign: 'center' }}>
            {card.word}
          </AppText>
          {revealed ? (
            <>
              <View style={{ width: 48, height: 2, backgroundColor: colors.border, marginVertical: 12 }} />
              <AppText variant="overline" color="muted">
                TAMIL
              </AppText>
              <AppText color="primaryText" style={{ fontFamily: fonts.tamil, fontSize: 34, lineHeight: 50, textAlign: 'center' }}>
                {card.translation}
              </AppText>
              <AppText color="muted" style={{ textAlign: 'center', marginTop: 8 }}>
                {card.meaning}
              </AppText>
              {card.book ? (
                <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
                  From {card.book}
                </AppText>
              ) : null}
            </>
          ) : (
            <AppText variant="caption" color="muted" style={{ marginTop: 16 }}>
              Tap to show the answer
            </AppText>
          )}
        </Pressable>
        </Animated.View>

        {revealed ? (
          <>
            <AppText variant="caption" style={{ textAlign: 'center', fontSize: 14 }} color="muted">
              How well did you remember it?
            </AppText>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {ratings.map((r) => (
                <Pressable
                  key={r.key}
                  accessibilityRole="button"
                  accessibilityLabel={ratingLabel(r.label, preview![r.key])}
                  onPress={() => p.rate(r.key)}
                  style={({ pressed }) => ({
                    flex: 1,
                    minHeight: 60,
                    borderRadius: radius.md,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                    backgroundColor: colors.rating[r.key].bg,
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <AppText variant="label" style={{ fontSize: 14, color: colors.rating[r.key].fg }}>
                    {r.label}
                  </AppText>
                  <AppText variant="caption" style={{ fontSize: 11, color: colors.rating[r.key].fg }}>
                    {preview![r.key]}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <Button label="Show answer" onPress={p.reveal} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
