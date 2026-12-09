import React, { useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { previewIntervals, Rating } from '../flashcards/scheduler';
import { RootStackParamList } from '../navigation/types';
import { fonts, radius, useTheme } from '../theme';
import { haptics } from '../ui/haptics';
import { useReduceMotion } from '../ui/useReduceMotion';

type Props = NativeStackScreenProps<RootStackParamList, 'Review'>;

const ratings: { key: Rating; label: string }[] = [
  { key: 'again', label: 'Again' },
  { key: 'hard', label: 'Hard' },
  { key: 'good', label: 'Good' },
  { key: 'easy', label: 'Easy' },
];

export function ReviewScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { due, state, review, streakDays } = useFlashcards();

  // The queue is fixed when the review starts, so rating a card doesn't shuffle the others.
  const [queue, setQueue] = useState<string[]>(() => due.map((c) => c.id));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [remembered, setRemembered] = useState(0);
  const reduce = useReduceMotion();
  const flip = useRef(new Animated.Value(1)).current; // 1 = card facing us, 0 = edge-on

  const reveal = () => {
    if (revealed) return;
    haptics.tap();
    if (reduce) {
      setRevealed(true);
      return;
    }
    Animated.timing(flip, { toValue: 0, duration: 110, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      setRevealed(true);
      Animated.timing(flip, { toValue: 1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    });
  };

  const card = state.cards.find((c) => c.id === queue[index]);
  const finished = index >= queue.length || !card;

  const rate = (rating: Rating) => {
    if (!card) return;
    review(card.id, rating);
    if (rating === 'again') haptics.warn();
    else haptics.select();
    if (rating === 'good' || rating === 'easy') setRemembered((n) => n + 1);
    setIndex((i) => i + 1);
    setRevealed(false);
  };

  const restart = () => {
    setQueue(due.map((c) => c.id));
    setIndex(0);
    setRemembered(0);
    setRevealed(false);
  };

  if (finished) {
    const n = queue.length;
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
          {n > 0 ? 'All done for today' : 'Nothing to review'}
        </AppText>
        <AppText color="muted" style={{ textAlign: 'center', maxWidth: 300 }}>
          {n > 0 ? `You reviewed ${n} ${n === 1 ? 'word' : 'words'}. Your next review is tomorrow.` : 'No words are due right now. Come back tomorrow.'}
        </AppText>
        {n > 0 && (
          <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
            {stat(String(n), 'Reviewed')}
            {stat(String(remembered), 'Remembered')}
            {stat(`${streakDays} ${streakDays === 1 ? 'day' : 'days'}`, 'Streak')}
          </View>
        )}
        <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 8 }}>
          <Button label="Back to cards" onPress={() => navigation.goBack()} />
          {due.length > 0 && <Button label="Review again" variant="secondary" onPress={restart} />}
        </View>
      </SafeAreaView>
    );
  }

  const preview = previewIntervals(card);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 12, gap: 16 }}>
        <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close review" onPress={() => navigation.goBack()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" color={colors.text} />
          </Pressable>
          <AppText variant="label" accessibilityRole="header">
            Review
          </AppText>
          <AppText variant="caption" color="muted" style={{ width: 44, textAlign: 'right' }}>
            {index + 1} / {queue.length}
          </AppText>
        </View>
        <ProgressBar value={index / queue.length} />

        <Animated.View style={{ transform: [{ scaleX: flip }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={revealed ? `${card.word}, answer shown` : `${card.word}. Tap to show the answer`}
          onPress={reveal}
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
                  accessibilityLabel={`${r.label}, next review in ${preview[r.key]}`}
                  onPress={() => rate(r.key)}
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
                    {preview[r.key]}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <Button label="Show answer" onPress={reveal} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
