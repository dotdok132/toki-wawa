#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT_DIR/android"
BUILD_DIR="$ANDROID_DIR/build"
ASSETS_WWW="$ANDROID_DIR/assets/www"
DIST_DIR="$ROOT_DIR/dist"

SDK_ROOT="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$SDK_ROOT/build-tools/35.0.0"
PLATFORM_JAR="$SDK_ROOT/platforms/android-35/android.jar"

AAPT2="$BUILD_TOOLS/aapt2"
D8="$BUILD_TOOLS/d8"
ZIPALIGN="$BUILD_TOOLS/zipalign"
APKSIGNER="$BUILD_TOOLS/apksigner"

KEYSTORE="$ANDROID_DIR/toki-wawa-release.keystore"
KEY_ALIAS="tokiwawa"
KEY_PASS="tokiwawa123"

echo "==> Preparing web assets..."
rm -rf "$BUILD_DIR" "$ASSETS_WWW"
mkdir -p "$BUILD_DIR/res_compiled" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$ASSETS_WWW" "$DIST_DIR"

cp "$ROOT_DIR/index.html" "$ROOT_DIR/styles.css" "$ROOT_DIR/manifest.json" "$ASSETS_WWW/"
cp -r "$ROOT_DIR/js" "$ASSETS_WWW/"
if [ -d "$ROOT_DIR/assets" ]; then
  cp -r "$ROOT_DIR/assets" "$ASSETS_WWW/"
fi

echo "==> Compiling Android resources with aapt2..."
"$AAPT2" compile --dir "$ANDROID_DIR/res" -o "$BUILD_DIR/res_compiled/resources.zip"

echo "==> Linking resources & assets..."
"$AAPT2" link \
  -o "$BUILD_DIR/unaligned.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  -A "$ANDROID_DIR/assets" \
  --java "$BUILD_DIR/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --auto-add-overlay \
  "$BUILD_DIR/res_compiled/resources.zip"

echo "==> Compiling Java sources..."
javac --release 11 \
  -classpath "$PLATFORM_JAR" \
  -d "$BUILD_DIR/classes" \
  "$BUILD_DIR/gen/com/tokiwawa/game/R.java" \
  "$ANDROID_DIR/src/com/tokiwawa/game/MainActivity.java"

echo "==> Dexing bytecode with d8..."
CLASS_FILES=()
while IFS= read -r -d '' f; do
  CLASS_FILES+=("$f")
done < <(find "$BUILD_DIR/classes" -name '*.class' -print0)

"$D8" \
  --min-api 24 \
  --lib "$PLATFORM_JAR" \
  --output "$BUILD_DIR/dex" \
  "${CLASS_FILES[@]}"

echo "==> Adding classes.dex to APK..."
(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/unaligned.apk" classes.dex)

echo "==> Aligning APK..."
"$ZIPALIGN" -f -p 4 "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  echo "==> Generating signing keystore..."
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass "$KEY_PASS" \
    -keypass "$KEY_PASS" \
    -dname "CN=TOKI WAWA, OU=Game, O=TokiWawa, L=Internet, S=NA, C=RU"
fi

echo "==> Signing APK..."
OUT_APK="$DIST_DIR/toki-wawa.apk"
"$APKSIGNER" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEY_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

echo "==> Verifying APK signature..."
"$APKSIGNER" verify --verbose "$OUT_APK"

ls -lh "$OUT_APK"
echo "==> Done! APK built at: $OUT_APK"
