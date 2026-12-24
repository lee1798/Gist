const { applyBuildEnv } = require('./applyBuildEnv');

const base = () => ({
  expo: {
    android: { versionCode: 1 },
    plugins: ['expo-font', ['expo-build-properties', { android: { enableProguardInReleaseBuilds: true, enableShrinkResourcesInReleaseBuilds: true } }]],
    extra: { apiUrl: '' },
  },
});

test('changes nothing when the environment is empty', () => {
  expect(applyBuildEnv(base(), {})).toEqual(base());
});

test('does not change the object it was given', () => {
  const input = base();
  applyBuildEnv(input, { RUN_NUMBER: '9' });
  expect(input).toEqual(base());
});

test('sets the version code from the run number', () => {
  expect(applyBuildEnv(base(), { RUN_NUMBER: '57' }).expo.android.versionCode).toBe(57);
});

test.each(['', 'abc', '0', '-3'])('ignores a bad run number (%p)', (n) => {
  expect(applyBuildEnv(base(), { RUN_NUMBER: n }).expo.android.versionCode).toBe(1);
});

test('sets the server address and the Sentry address, trimmed', () => {
  const out = applyBuildEnv(base(), { SERVER_URL: ' https://gist.example.com ', SENTRY_DSN: ' https://k@o.ingest.sentry.io/1 ' });
  expect(out.expo.extra).toEqual({ apiUrl: 'https://gist.example.com', sentryDsn: 'https://k@o.ingest.sentry.io/1' });
});

test('keeps code shrinking on by default and for SHRINK=true', () => {
  for (const env of [{}, { SHRINK: 'true' }]) {
    const p = applyBuildEnv(base(), env).expo.plugins[1];
    expect(p[1].android.enableProguardInReleaseBuilds).toBe(true);
  }
});

test('SHRINK=false turns code shrinking off and keeps the other plugins', () => {
  const out = applyBuildEnv(base(), { SHRINK: 'False' });
  expect(out.expo.plugins[0]).toBe('expo-font');
  expect(out.expo.plugins[1][1].android).toEqual({ enableProguardInReleaseBuilds: false, enableShrinkResourcesInReleaseBuilds: false });
});

test('creates missing sections', () => {
  const out = applyBuildEnv({ expo: {} }, { RUN_NUMBER: '3', SERVER_URL: 'https://x.y' });
  expect(out.expo.android.versionCode).toBe(3);
  expect(out.expo.extra.apiUrl).toBe('https://x.y');
});
