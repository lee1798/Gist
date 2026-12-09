import { addDays, Card, newCard, nextReview, todayISO } from '../flashcards/scheduler';
import { FlashState } from '../flashcards/reducer';

// Demo data so the screens show something. Remove when real saving is added.
export function demoState(today: string = todayISO()): FlashState {
  const base = [
    { word: 'regret', translation: 'வருத்தம்', meaning: 'A feeling of sadness about something that has happened or that you did.', sentence: 'Everything had already come to this, and he told himself there was no use in regret.', book: 'The Quiet Harbour' },
    { word: 'harbour', translation: 'துறைமுகம்', meaning: 'A sheltered place where ships and boats can stay safely.', book: 'The Quiet Harbour' },
    { word: 'passenger', translation: 'பயணி', meaning: 'A person who travels in a vehicle, boat or plane but does not drive or work on it.', book: 'Letters from Galle' },
    { word: 'dawn', translation: 'விடியல்', meaning: 'The first light of the day, just before sunrise.', book: 'The Quiet Harbour' },
    { word: 'letter', translation: 'கடிதம்', meaning: 'A written message that is sent to someone.', book: 'Letters from Galle' },
    { word: 'lamp', translation: 'விளக்கு', meaning: 'A device that gives light.', book: 'The Quiet Harbour' },
  ];
  const cards: Card[] = base.map((b, i) => {
    let c = newCard(b, addDays(today, -i), `${b.word}-demo`);
    // Give some cards a history so the deck shows new, learning and known words.
    if (i >= 3) c = nextReview(c, 'good', addDays(today, -10));
    if (i >= 4) c = nextReview(c, 'easy', addDays(today, -6));
    if (i === 5) c = { ...c, intervalDays: 30, dueDate: addDays(today, 12), repetitions: 5 };
    return c;
  });
  return { cards, reviewDates: [addDays(today, -1), addDays(today, -2), addDays(today, -3)] };
}
