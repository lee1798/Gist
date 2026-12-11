#!/usr/bin/env bash
# Makes the key that signs your APK. Run it ONCE, in your Codespace terminal:   bash scripts/make-signing-key.sh
# The key is written OUTSIDE the project (in your home folder), so it can never be committed.
# Nothing is uploaded anywhere. It prints the 4 values to copy into GitHub:
#   Settings > Secrets and variables > Actions > New repository secret
set -euo pipefail
command -v keytool >/dev/null || { echo "keytool (Java) is not installed here."; exit 1; }
KEY="$HOME/gist.keystore"
[ -e "$KEY" ] && { echo "$KEY already exists. Not overwriting it. Move it away if you really want a new key."; exit 1; }
PASS=$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')
keytool -genkeypair -keystore "$KEY" -alias gist -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" -dname "CN=Gist, O=Gist, C=LK" >/dev/null 2>&1
echo
echo "Key saved to $KEY"
echo "Keep a private backup of that file. If it is lost, new APKs cannot update the installed app."
echo
echo "Make these 4 secrets in GitHub (name, then value):"
echo "  GIST_KEY_ALIAS         gist"
echo "  GIST_KEYSTORE_PASSWORD $PASS"
echo "  GIST_KEY_PASSWORD      $PASS"
echo "  GIST_KEYSTORE_BASE64   (the long text below)"
echo
base64 -w0 "$KEY"; echo
echo
echo "Then clear this terminal (type: clear) so the values do not stay on screen."
