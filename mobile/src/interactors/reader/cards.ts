import type { CardInput } from '../../flashcards/scheduler';
import type { Translation } from '../../services/translateCore';

/** The flashcard to save from a translation, with the book and the sentence it was read in. */
export function cardFromTranslation(data: Translation, bookTitle: string, sentence: string | undefined): CardInput {
  return { word: data.word, translation: data.translation, meaning: data.meaning, book: bookTitle, sentence };
}
