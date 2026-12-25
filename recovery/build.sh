#!/bin/bash
set -eu
sdk=${SDK:-/tmp/sdk}
tools=${TOOLS:-$sdk/android-15}
jar=${JAR:-$sdk/android-35/android.jar}
mkdir -p out/classes out/dex
java -jar "$sdk/ecj-3.38.0.jar" -warn:none -proc:none -1.8 -bootclasspath "$jar:$tools/core-lambda-stubs.jar" -d out/classes android/src/*.java
"$tools/d8" --min-api 26 --lib "$jar" --output out/dex out/classes/app/afterglow/privacy/*.class
"$tools/aapt" package -f -M android/AndroidManifest.xml -I "$jar" -A android/assets -S android/res -F out/unsigned.apk
(cd out/dex && zip -q -0 ../unsigned.apk classes.dex)
"$tools/zipalign" -f 4 out/unsigned.apk out/aligned.apk
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:PASS --v4-signing-enabled false --out Afterglow-2.1.2-recovery.apk out/aligned.apk
"$tools/apksigner" verify --verbose --print-certs Afterglow-2.1.2-recovery.apk
"$tools/aapt" dump permissions Afterglow-2.1.2-recovery.apk
