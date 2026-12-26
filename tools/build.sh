#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK="${ANDROID_HOME:-$ROOT/sdk}"
BT="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"

if [ ! -f "$PLATFORM" ]; then
  echo "找不到 $PLATFORM。请安装 Android SDK platform 34 和 build-tools 34.0.0，或设置 ANDROID_HOME。" >&2
  exit 1
fi

# Linux arm64 上 Google SDK 自带的 aapt2/zipalign 无法运行，优先用系统版本；
# 其他平台没有系统版本时回退到 SDK 自带工具。d8 是 Java 程序，直接用 SDK 里的。
AAPT2="$(command -v aapt2 || true)"; [ -n "$AAPT2" ] || AAPT2="$BT/aapt2"
ZIPALIGN="$(command -v zipalign || true)"; [ -n "$ZIPALIGN" ] || ZIPALIGN="$BT/zipalign"
APKSIGNER="$(command -v apksigner || true)"; [ -n "$APKSIGNER" ] || APKSIGNER="$BT/apksigner"
D8="$BT/d8"

if [ -z "${JAVA_HOME:-}" ] && command -v javac >/dev/null 2>&1; then
  JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")"
fi
if [ -n "${JAVA_HOME:-}" ]; then
  export JAVA_HOME
  export PATH="$JAVA_HOME/bin:$PATH"
fi

for tool in "$AAPT2" "$ZIPALIGN" "$APKSIGNER" "$D8"; do
  if [ ! -x "$tool" ]; then
    echo "缺少构建工具：$tool（请安装 Android SDK build-tools 34.0.0 / aapt2 / zipalign / apksigner）" >&2
    exit 1
  fi
done

OUT="$ROOT/build"
DIST="$ROOT/dist"
VERSION="${REYIN_VERSION:-1.0.3}"
KEYSTORE="${REYIN_KEYSTORE:-$DIST/reyin-local.jks}"
KEY_ALIAS="${REYIN_KEY_ALIAS:-reyin}"
if [ -z "${REYIN_KEY_PASS:-}" ]; then
  KEY_PASS="reyin-local-only-change-me"
  echo "提示：未设置 REYIN_KEY_PASS，只适合本地测试；正式发布请自行设置签名。"
else
  KEY_PASS="$REYIN_KEY_PASS"
fi
APK_NAME="Reyin-v${VERSION}.apk"

cd "$ROOT"

echo "== 1/6 生成单文件页面"
node tools/build_assets.mjs

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex" "$DIST"

echo "== 2/6 aapt2 compile"
"$AAPT2" compile --dir android/res -o "$OUT/res.zip"

echo "== 3/6 aapt2 link"
"$AAPT2" link \
  -o "$OUT/base.apk" \
  -I "$PLATFORM" \
  --manifest android/AndroidManifest.xml \
  -R "$OUT/res.zip" \
  --java "$OUT/gen" \
  --auto-add-overlay \
  -A android/assets \
  --min-sdk-version 29 \
  --target-sdk-version 34

echo "== 4/6 javac + d8"
JAVA_SOURCES=$(find "$OUT/gen" android/src -name '*.java')
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PLATFORM" -d "$OUT/classes" $JAVA_SOURCES
CLASS_FILES=$(find "$OUT/classes" -name '*.class')
"$D8" --lib "$PLATFORM" --min-api 29 --output "$OUT/dex" $CLASS_FILES

echo "== 5/6 组装 APK"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -qj "$OUT/unsigned.apk" classes.dex)

if [ ! -f "$KEYSTORE" ]; then
  echo "生成签名密钥：$KEYSTORE"
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KEY_PASS" -keypass "$KEY_PASS" \
    -dname "CN=Reyin, OU=Personal, O=Reyin, L=Unknown, ST=Unknown, C=CN" >/dev/null 2>&1
fi

"$ZIPALIGN" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
"$APKSIGNER" sign \
  --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEY_PASS" --key-pass "pass:$KEY_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT/$APK_NAME" "$OUT/aligned.apk"

echo "== 6/6 校验"
"$APKSIGNER" verify --verbose "$OUT/$APK_NAME"
cp "$OUT/$APK_NAME" "$DIST/$APK_NAME"
ls -la "$DIST/$APK_NAME"
