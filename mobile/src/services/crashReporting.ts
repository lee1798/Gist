import type React from 'react';
import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import { SENTRY_DSN } from '../config';
import { isEnabled, releaseName, scrubBreadcrumb, scrubEvent } from './crashReportingCore';

const enabled = isEnabled(SENTRY_DSN, __DEV__);

/** Starts crash reporting. Call once, before the app renders. Does nothing without a DSN or in development. */
export function initCrashReporting(): void {
  if (!enabled) return;
  const cfg = Constants.expoConfig;
  Sentry.init({
    dsn: SENTRY_DSN,
    release: releaseName({ slug: cfg?.slug ?? 'gist', version: cfg?.version ?? '0.0.0', versionCode: cfg?.android?.versionCode }),
    environment: 'production',
    // Crashes only. Gist has no ads and no usage tracking, so everything else stays off.
    sendDefaultPii: false,
    tracesSampleRate: 0,
    enableAutoSessionTracking: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (crumb) => scrubBreadcrumb(crumb),
  });
}

/** Sends a handled error (for example a failed import) with a short place name. Never pass book text here. */
export function reportError(error: unknown, where: string): void {
  if (!enabled) return;
  Sentry.captureException(error, { tags: { where } });
}

/** Wraps the root component so crashes in any screen are caught. A plain pass-through when reporting is off. */
export function wrapRoot<P extends Record<string, unknown>>(component: React.ComponentType<P>): React.ComponentType<P> {
  return enabled ? Sentry.wrap(component) : component;
}
