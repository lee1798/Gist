/**
 * Pure rules for what a crash report may contain. No Sentry import here, so it is easy to unit test.
 * Gist sends crashes only: no user, no request bodies, no console output, no usage tracking.
 */

type Crumb = { category?: string; data?: { [key: string]: any } };
type EventLike = { user?: unknown; request?: unknown; server_name?: string; breadcrumbs?: any };

/** Drops anything that could identify the reader or carry book text. */
export function scrubEvent<T extends EventLike>(event: T): T {
  delete event.user;
  delete event.request;
  delete event.server_name;
  if (Array.isArray(event.breadcrumbs)) {
    event.breadcrumbs = (event.breadcrumbs as Crumb[]).map((b) => scrubBreadcrumb(b)).filter((b) => b !== null);
  }
  return event;
}

/** Returns null to drop the breadcrumb. Console lines can hold book text, so they never leave the phone. */
export function scrubBreadcrumb<B extends Crumb>(crumb: B): B | null {
  if (crumb.category === 'console') return null;
  if (crumb.data && typeof crumb.data.url === 'string') {
    crumb.data = { ...crumb.data, url: stripQuery(crumb.data.url) };
  }
  if (crumb.data && 'request_body_size' in crumb.data) {
    const { request_body_size: _drop, ...rest } = crumb.data;
    crumb.data = rest;
  }
  return crumb;
}

export function stripQuery(url: string): string {
  const i = url.search(/[?#]/);
  return i === -1 ? url : url.slice(0, i);
}

export type ReleaseInfo = { slug: string; version: string; versionCode: number | string | undefined };

/** "gist@1.0.0+57": the number after + is the GitHub run number (see scripts/applyBuildEnv.js). */
export function releaseName({ slug, version, versionCode }: ReleaseInfo): string {
  return `${slug}@${version}${versionCode === undefined ? '' : `+${versionCode}`}`;
}

/** Sentry is on only when a DSN is set. With no DSN nothing is sent and nothing is loaded. */
export function isEnabled(dsn: string, isDev: boolean): boolean {
  return dsn.trim() !== '' && !isDev;
}
