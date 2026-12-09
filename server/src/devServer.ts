// For trying the API on your own computer without MongoDB or a Gemini key.
// Data is kept in memory and disappears when you stop it.  Run: npm run dev:memory
import { createApp } from './app';
import { MemoryRepo } from './repo/memory';
import { Translator, TranslatorError } from './services/translator';

const demo: Record<string, { translation: string; meaning: string; pos: string }> = {
  regret: { translation: 'வருத்தம்', meaning: 'A feeling of sadness about something that has happened.', pos: 'noun' },
  harbour: { translation: 'துறைமுகம்', meaning: 'A sheltered place where ships and boats can stay safely.', pos: 'noun' },
  passenger: { translation: 'பயணி', meaning: 'A person who travels in a vehicle, boat or plane.', pos: 'noun' },
  dawn: { translation: 'விடியல்', meaning: 'The first light of the day.', pos: 'noun' },
};

const translator: Translator = {
  async translate(word: string) {
    const hit = demo[word];
    if (!hit) throw new TranslatorError('No demo translation for this word.');
    return hit;
  },
};

const port = Number(process.env.PORT ?? 3000);
createApp({ repo: new MemoryRepo(), translator, jwtSecret: 'dev-only-secret-dev-only-secret-0001', bcryptCost: 4 }).listen(port, () => {
  console.log(`Gist dev server (in-memory) on http://localhost:${port}`);
});
