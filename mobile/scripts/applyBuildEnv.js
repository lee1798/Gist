// Fills app.json from the build environment, so the Build APK workflow stays short and this logic is tested.
//   node scripts/applyBuildEnv.js        (reads SERVER_URL, SENTRY_DSN, RUN_NUMBER, SHRINK from the environment)
// Every value is optional. A missing one leaves app.json as it is.

/** Pure: takes the parsed app.json and an env object, returns a new app.json. */
function applyBuildEnv(appJson, env) {
  const out = JSON.parse(JSON.stringify(appJson));
  const expo = out.expo;
  expo.extra = expo.extra || {};
  expo.android = expo.android || {};

  const serverUrl = (env.SERVER_URL || '').trim();
  if (serverUrl) expo.extra.apiUrl = serverUrl;

  const dsn = (env.SENTRY_DSN || '').trim();
  if (dsn) expo.extra.sentryDsn = dsn;

  // Android only installs an APK over an older one if its versionCode is higher. The GitHub run number only goes up.
  const run = parseInt((env.RUN_NUMBER || '').trim(), 10);
  if (Number.isInteger(run) && run > 0) expo.android.versionCode = run;

  // SHRINK=false builds without code shrinking, in case a release build misbehaves on a phone.
  if (String(env.SHRINK || '').trim().toLowerCase() === 'false') {
    expo.plugins = (expo.plugins || []).map((p) => {
      if (Array.isArray(p) && p[0] === 'expo-build-properties') {
        const android = { ...(p[1] && p[1].android), enableProguardInReleaseBuilds: false, enableShrinkResourcesInReleaseBuilds: false };
        return ['expo-build-properties', { ...p[1], android }];
      }
      return p;
    });
  }
  return out;
}

module.exports = { applyBuildEnv };

if (require.main === module) {
  const fs = require('fs');
  const path = require('path');
  const file = path.join(__dirname, '..', 'app.json');
  const next = applyBuildEnv(JSON.parse(fs.readFileSync(file, 'utf8')), process.env);
  fs.writeFileSync(file, JSON.stringify(next, null, 2) + '\n');
  console.log(`app.json: versionCode ${next.expo.android.versionCode}, apiUrl ${next.expo.extra.apiUrl ? 'set' : 'empty'}, sentryDsn ${next.expo.extra.sentryDsn ? 'set' : 'empty'}`);
}
