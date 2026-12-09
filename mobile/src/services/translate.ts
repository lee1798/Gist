import { api, serverConfigured } from '../api/session';
import { createTranslate, Translation } from './translateCore';

export type { Translation };

// Tiny demo dictionary. The real version calls your backend, which calls Gemini and caches results.
// Please have a Tamil speaker check these before using them.
const demoDictionary: Record<string, Omit<Translation, 'word'>> = {
  regret: { translation: 'வருத்தம்', meaning: 'A feeling of sadness about something that has happened or that you did.', pos: 'noun, verb' },
  harbour: { translation: 'துறைமுகம்', meaning: 'A sheltered place where ships and boats can stay safely.', pos: 'noun' },
  passenger: { translation: 'பயணி', meaning: 'A person who travels in a vehicle, boat or plane but does not drive or work on it.', pos: 'noun' },
  dawn: { translation: 'விடியல்', meaning: 'The first light of the day, just before sunrise.', pos: 'noun' },
  letter: { translation: 'கடிதம்', meaning: 'A written message that is sent to someone.', pos: 'noun' },
  lamp: { translation: 'விளக்கு', meaning: 'A device that gives light.', pos: 'noun' },
  water: { translation: 'தண்ணீர்', meaning: 'The clear liquid in seas, rivers and rain.', pos: 'noun' },
  face: { translation: 'முகம்', meaning: 'The front part of the head.', pos: 'noun' },
  boat: { translation: 'படகு', meaning: 'A small vessel that travels on water.', pos: 'noun' },
  morning: { translation: 'காலை', meaning: 'The early part of the day.', pos: 'noun' },
  light: { translation: 'ஒளி', meaning: 'Brightness that lets us see things.', pos: 'noun' },
  coast: { translation: 'கடற்கரை', meaning: 'The land next to the sea.', pos: 'noun' },
  home: { translation: 'வீடு', meaning: 'The place where a person lives.', pos: 'noun' },
  quiet: { translation: 'அமைதி', meaning: 'With little or no noise.', pos: 'adjective' },
  sea: { translation: 'கடல்', meaning: 'The large area of salt water that covers much of the Earth.', pos: 'noun' },
};

/** Asks the server when one is set up (offline: falls back to the small dictionary above). */
export const translateWord = createTranslate({
  api: serverConfigured ? api : null,
  demo: (w) => demoDictionary[w],
});
