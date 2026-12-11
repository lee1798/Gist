// Signs the release APK with OUR key (read from environment variables) instead of the throw-away debug key.
// With the same key every time, a new APK installs over the old app and keeps your imported books.
// Without the variables (for example on your own computer) it falls back to the debug key, so local builds still work.
const { withAppBuildGradle } = require('@expo/config-plugins');

const MARK = 'GIST_KEYSTORE_FILE';

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents;
    if (g.includes(MARK)) return c;

    // 1. A "release" signing config next to the debug one.
    g = g.replace(
      /signingConfigs \{\s*debug \{/,
      `signingConfigs {
        release {
            if (System.getenv('${MARK}')) {
                storeFile file(System.getenv('${MARK}'))
                storePassword System.getenv('GIST_KEYSTORE_PASSWORD')
                keyAlias System.getenv('GIST_KEY_ALIAS')
                keyPassword System.getenv('GIST_KEY_PASSWORD')
            }
        }
        debug {`,
    );

    // 2. The release build type uses it when the variables are set.
    g = g.replace(
      /(release \{[^}]*?)signingConfig signingConfigs\.debug/s,
      `$1signingConfig System.getenv('${MARK}') ? signingConfigs.release : signingConfigs.debug`,
    );

    if (!g.includes('signingConfigs.release')) throw new Error('withReleaseSigning: could not patch android/app/build.gradle');
    c.modResults.contents = g;
    return c;
  });
};
