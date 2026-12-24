import { useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { previewIntervals, Rating } from '../flashcards/scheduler';
import { currentCard, isFinished, progressFraction, ratingEffect, startQueue } from '../interactors/review/session';
import { reviewSummary } from '../interactors/review/summary';
import { haptics } from '../ui/haptics';
import { useReduceMotion } from '../ui/useReduceMotion';

/** Everything the Review screen knows and does, apart from drawing it. Decisions live in src/interactors/review. */
export function useReviewPresenter(navigation: { goBack: () => void }) {
  const { due, state, review, streakDays } = useFlashcards();

  // The queue is fixed when the review starts, so rating a card doesn't shuffle the others.
  const [queue, setQueue] = useState<string[]>(() => startQueue(due));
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

  const card = currentCard(state.cards, queue, index);
  const finished = isFinished(queue, index, card);

  const rate = (rating: Rating) => {
    if (!card) return;
    review(card.id, rating);
    const effect = ratingEffect(rating);
    haptics[effect.haptic]();
    if (effect.remembered) setRemembered((n) => n + 1);
    setIndex((i) => i + 1);
    setRevealed(false);
  };

  const restart = () => {
    setQueue(startQueue(due));
    setIndex(0);
    setRemembered(0);
    setRevealed(false);
  };

  return {
    finished,
    card: finished ? undefined : card,
    revealed,
    position: index + 1,
    total: queue.length,
    progress: progressFraction(index, queue.length),
    preview: !finished && card ? previewIntervals(card) : undefined,
    summary: reviewSummary({ reviewed: queue.length, remembered, streakDays }),
    canReviewAgain: due.length > 0,
    flip,
    reveal,
    rate,
    restart,
    close: () => navigation.goBack(),
  };
}
