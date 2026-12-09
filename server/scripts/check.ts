// Run once after filling in server/.env:  npm run check
// It tries each service for real and says what works. It prints no keys.
import mongoose from 'mongoose';
import { loadConfig } from '../src/config';
import { createGeminiTranslator } from '../src/services/gemini';

const line = (ok: boolean, name: string, detail = '') => console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`);
const why = (e: unknown) => (e instanceof Error ? e.message.slice(0, 200) : String(e));

async function main() {
  let config;
  try {
    config = loadConfig(process.env);
    line(true, 'Settings', 'all required values present');
  } catch (e) {
    line(false, 'Settings', why(e));
    return;
  }
  try {
    await mongoose.connect(config.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    await mongoose.connection.db!.admin().ping();
    line(true, 'MongoDB', 'connected');
  } catch (e) {
    line(false, 'MongoDB', `${why(e)} (check the connection string, the password, and Network Access in Atlas)`);
  }
  if (!config.GEMINI_API_KEY) line(false, 'Gemini', 'GEMINI_API_KEY is not set');
  else {
    try {
      const r = await createGeminiTranslator({ apiKey: config.GEMINI_API_KEY, model: config.GEMINI_MODEL }).translate('harbour');
      line(true, 'Gemini', `${config.GEMINI_MODEL} answered: ${r.translation}`);
    } catch (e) {
      line(false, 'Gemini', `${why(e)} (check the key and GEMINI_MODEL)`);
    }
  }
  line(!!(config.RESEND_API_KEY && config.MAIL_FROM), 'Reset emails', config.RESEND_API_KEY && config.MAIL_FROM ? 'configured (not sent)' : 'not configured; the app will say reset is unavailable');
}

main().finally(() => mongoose.disconnect().then(() => process.exit(0)));
