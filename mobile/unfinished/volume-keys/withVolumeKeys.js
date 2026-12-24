// Lets the reader turn pages with the volume buttons: MainActivity asks the local gist-volume-keys module
// about each volume key before the phone changes the volume. If the module folder is not there (the Build APK
// workflow removes it when "volume_keys" is false) this does nothing, so the app builds without the feature.
const fs = require('fs');
const path = require('path');
const { withMainActivity } = require('@expo/config-plugins');

const BEGIN = '// @gist begin volume-keys';
const END = '// @gist end volume-keys';

const METHOD = `  ${BEGIN}
  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (GistVolumeKeys.handle(event)) return true
    return super.dispatchKeyEvent(event)
  }
  ${END}
`;

/** Pure: takes MainActivity.kt as text and returns it with the volume-key hook added (once). */
function patchMainActivity(src) {
  if (src.includes(BEGIN)) return src; // already patched
  if (/fun\s+dispatchKeyEvent/.test(src)) throw new Error('MainActivity already overrides dispatchKeyEvent; withVolumeKeys needs updating.');
  let out = src;
  for (const imp of ['import android.view.KeyEvent', 'import expo.modules.gistvolumekeys.GistVolumeKeys']) {
    if (!out.includes(imp)) {
      const anchor = out.match(/^import .*$/m);
      if (!anchor) throw new Error('MainActivity has no imports to attach to.');
      out = out.replace(anchor[0], `${anchor[0]}\n${imp}`);
    }
  }
  const close = out.lastIndexOf('}');
  if (close === -1 || !/class\s+MainActivity/.test(out)) throw new Error('MainActivity is not shaped as expected.');
  return `${out.slice(0, close).replace(/\s*$/, '\n')}\n${METHOD}${out.slice(close)}`;
}

const withVolumeKeys = (config) => {
  if (!fs.existsSync(path.join(__dirname, '..', '..', 'modules', 'gist-volume-keys'))) return config;
  return withMainActivity(config, (c) => {
    if (c.modResults.language !== 'kt') throw new Error('withVolumeKeys supports a Kotlin MainActivity only.');
    c.modResults.contents = patchMainActivity(c.modResults.contents);
    return c;
  });
};

module.exports = withVolumeKeys;
module.exports.patchMainActivity = patchMainActivity;
