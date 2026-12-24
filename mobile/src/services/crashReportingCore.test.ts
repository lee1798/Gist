import { isEnabled, releaseName, scrubBreadcrumb, scrubEvent, stripQuery } from './crashReportingCore';

describe('scrubEvent', () => {
  it('removes user, request and server name', () => {
    const event = { user: { email: 'a@b.c' }, request: { url: 'x', data: 'secret' }, server_name: 'phone', message: 'boom' };
    expect(scrubEvent(event)).toEqual({ message: 'boom' });
  });

  it('drops console breadcrumbs and keeps the rest', () => {
    const out = scrubEvent({ breadcrumbs: [{ category: 'console', message: 'chapter text…' }, { category: 'navigation', message: 'Reader' }] });
    expect(out.breadcrumbs).toEqual([{ category: 'navigation', message: 'Reader' }]);
  });

  it('works when there are no breadcrumbs', () => {
    const event: { message: string; breadcrumbs?: undefined } = { message: 'x' };
    expect(scrubEvent(event)).toEqual({ message: 'x' });
  });
});

describe('scrubBreadcrumb', () => {
  it('drops console output', () => {
    expect(scrubBreadcrumb({ category: 'console' })).toBeNull();
  });

  it('strips the query and fragment from request urls', () => {
    const out = scrubBreadcrumb({ category: 'fetch', data: { url: 'https://api.example.com/translate?word=secret#x', method: 'POST' } });
    expect(out?.data).toEqual({ url: 'https://api.example.com/translate', method: 'POST' });
  });

  it('removes the request body size', () => {
    const out = scrubBreadcrumb({ category: 'xhr', data: { url: 'https://a.b/c', request_body_size: 120, status_code: 200 } });
    expect(out?.data).toEqual({ url: 'https://a.b/c', status_code: 200 });
  });

  it('leaves a breadcrumb without data alone', () => {
    expect(scrubBreadcrumb({ category: 'navigation' })).toEqual({ category: 'navigation' });
  });
});

describe('stripQuery', () => {
  it.each([
    ['https://a.b/c?x=1', 'https://a.b/c'],
    ['https://a.b/c#top', 'https://a.b/c'],
    ['https://a.b/c', 'https://a.b/c'],
  ])('%s -> %s', (input, expected) => expect(stripQuery(input)).toBe(expected));
});

describe('releaseName', () => {
  it('includes the version code after a plus sign', () => {
    expect(releaseName({ slug: 'gist', version: '1.0.0', versionCode: 57 })).toBe('gist@1.0.0+57');
  });
  it('leaves it out when there is none', () => {
    expect(releaseName({ slug: 'gist', version: '1.0.0', versionCode: undefined })).toBe('gist@1.0.0');
  });
});

describe('isEnabled', () => {
  it('is off with no address', () => expect(isEnabled('', false)).toBe(false));
  it('is off with only spaces', () => expect(isEnabled('   ', false)).toBe(false));
  it('is off in development', () => expect(isEnabled('https://k@o.ingest.sentry.io/1', true)).toBe(false));
  it('is on with an address in a release build', () => expect(isEnabled('https://k@o.ingest.sentry.io/1', false)).toBe(true));
});
