#!/bin/bash
# Builds auri-tv.apk with the plain SDK tools (no Gradle).
set -e
cd "$(dirname "$0")"
SDK=D:/src/android-sdk; BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-36/android.jar
rm -rf out assets && mkdir -p out/classes out/res assets
for f in $(cat assets-copy.txt); do cp ../renderer/$f assets/; done
cp tv.html tv-bridge.js assets/
"$BT/aapt2.exe" compile --dir res -o out/res.zip
"$BT/aapt2.exe" link -o out/base.apk -I "$JAR" --manifest AndroidManifest.xml -A assets out/res.zip --min-sdk-version 22 --target-sdk-version 28
javac -source 8 -target 8 -classpath "$JAR" -d out/classes $(find src -name '*.java') 2>&1 | grep -v "warning\|^Note" || true
"$BT/d8.bat" --release --min-api 22 --lib "$JAR" --output out $(find out/classes -name '*.class')
python -c "import zipfile,shutil;shutil.copy('out/base.apk','out/app.apk');z=zipfile.ZipFile('out/app.apk','a');z.write('out/classes.dex','classes.dex');z.close()"
"$BT/zipalign.exe" -f 4 out/app.apk out/aligned.apk
"$BT/apksigner.bat" sign --ks ~/.android/debug.keystore --ks-pass pass:android --out auri-tv.apk out/aligned.apk
ls -la auri-tv.apk
