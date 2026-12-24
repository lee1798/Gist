import { cardFromTranslation } from './cards';

it('keeps the word, Tamil, meaning, book and sentence', () => {
  expect(cardFromTranslation({ word: 'harbour', translation: 'துறைமுகம்', meaning: 'a port', pos: 'noun' }, 'The Quiet Harbour', 'The harbour was quiet.')).toEqual({
    word: 'harbour', translation: 'துறைமுகம்', meaning: 'a port', book: 'The Quiet Harbour', sentence: 'The harbour was quiet.',
  });
});

it('allows a card with no sentence', () => {
  expect(cardFromTranslation({ word: 'a', translation: 'b', meaning: 'c' }, 'Book', undefined).sentence).toBeUndefined();
});
