import mongoose from 'mongoose';
import { createApp } from './app';
import { loadConfig } from './config';
import { MongoRepo } from './repo/mongo';
import { createResendMailer } from './services/mailer';
import { createGeminiTranslator } from './services/gemini';
import { unavailableTranslator } from './services/translator';

async function main() {
  const config = loadConfig(process.env);
  await mongoose.connect(config.MONGODB_URI);

  const translator = config.GEMINI_API_KEY ? createGeminiTranslator({ apiKey: config.GEMINI_API_KEY, model: config.GEMINI_MODEL }) : unavailableTranslator;
  if (!config.GEMINI_API_KEY) console.warn('GEMINI_API_KEY is not set: /translate will answer with an error.');

  const app = createApp({
    repo: new MongoRepo(),
    translator,
    mailer: config.RESEND_API_KEY && config.MAIL_FROM ? createResendMailer(config.RESEND_API_KEY, config.MAIL_FROM) : undefined,
    jwtSecret: config.JWT_SECRET,
    bcryptCost: config.BCRYPT_COST,
    trustProxy: config.TRUST_PROXY ? Number(config.TRUST_PROXY) : undefined,
  });

  app.listen(config.PORT, () => console.log(`Gist server listening on port ${config.PORT}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
