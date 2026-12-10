#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_SDK_ROOT:?Ruta al SDK Android (plataforma 36 y build-tools 36.0.0)}"
: "${JAVA_HOME:?Ruta al JDK 21}"
export PATH="$JAVA_HOME/bin:$PATH"
bt="$ANDROID_SDK_ROOT/build-tools/36.0.0"
jar="$ANDROID_SDK_ROOT/platforms/android-36/android.jar"
mkdir -p out/classes out/dex
rm -f out/resources.zip out/raw.apk out/aligned.apk out/Gota_Vector_0.9_Android.apk out/Gota_Vector_0.9_Android.apk.idsig
"$bt/aapt2" compile --dir res -o out/resources.zip
"$bt/aapt2" link -I "$jar" --manifest src/main/AndroidManifest.xml -A src/main/assets out/resources.zip -o out/raw.apk
javac -encoding UTF-8 --release 8 -classpath "$jar" -d out/classes $(find src/main/java -name '*.java')
"$bt/d8" --release --min-api 26 --lib "$jar" --output out/dex $(find out/classes -name '*.class')
(cd out/dex && zip -q -0 ../raw.apk classes.dex)
"$bt/zipalign" -p -f 4 out/raw.apk out/aligned.apk
key="${VECTOR_TEST_KEYSTORE:-out/vector-test.jks}"
if [ ! -f "$key" ]; then
 keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Gota Vector Test,O=Android,C=US' >/dev/null
fi
"$bt/apksigner" sign --ks "$key" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --v4-signing-enabled false --out out/Gota_Vector_0.9_Android.apk out/aligned.apk
"$bt/apksigner" verify --verbose out/Gota_Vector_0.9_Android.apk
"$bt/zipalign" -c -v 4 out/Gota_Vector_0.9_Android.apk
