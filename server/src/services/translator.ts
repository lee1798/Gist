import { z } from 'zod';

export type TranslationResult = { translation: string; meaning: string; pos?: string };

export interface Translator {
  translate(word: string, sentence?: string): Promise<TranslationResult>;
}

export class TranslatorError extends Error {}

export const resultSchema = z.object({
  translation: z.string().trim().min(1).max(100),
  meaning: z.string().trim().min(1).max(300),
  pos: z.string().trim().max(40).optional(),
});

/** Used when no Gemini key is set, so the API still starts and clearly says translation is off. */
export const unavailableTranslator: Translator = {
  async translate() {
    throw new TranslatorError('Translation is not configured on this server.');
  },
};
