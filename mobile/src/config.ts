import Constants from 'expo-constants';

/**
 * Address of the Gist server. Set it in app.json:  "extra": { "apiUrl": "https://your-server.example.com" }
 * Leave it empty to run the app with the built-in demo sign-in and demo dictionary.
 */
export const API_URL: string = ((Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? '').trim();

/**
 * Sentry address for crash reports, set in app.json under extra.sentryDsn (the Build APK workflow fills it from the SENTRY_DSN variable).
 * Leave it empty and nothing is sent.
 */
export const SENTRY_DSN: string = ((Constants.expoConfig?.extra as { sentryDsn?: string } | undefined)?.sentryDsn ?? '').trim();
