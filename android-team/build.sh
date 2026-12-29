#!/usr/bin/env bash
# Builds DEXA-Team.apk. Needs: aapt2, dalvik-exchange, zipalign, apksigner, android-sdk-platform-23, a JDK.
# KEYSTORE must point to the signing key and KEYPASS hold its password (updates must use the same key).
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KEYSTORE:?}" "${KEYPASS:?}"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
B=android-team/build; rm -rf "$B"; mkdir -p "$B/classes"
npx vite build --config vite.team.config.ts
aapt2 compile --dir android-team/res -o "$B/res.zip"
aapt2 link -o "$B/base.apk" -I "$JAR" --manifest android-team/AndroidManifest.xml -A dist-team --java "$B/gen" "$B/res.zip"
javac -source 8 -target 8 -cp "$JAR" -d "$B/classes" android-team/java/za/dexa/team/*.java "$B"/gen/za/dexa/team/R.java
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/classes"
(cd "$B" && zip -q base.apk classes.dex)
zipalign -f 4 "$B/base.apk" "$B/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$B/DEXA-Team.apk" "$B/aligned.apk"
apksigner verify "$B/DEXA-Team.apk"
echo "Built $B/DEXA-Team.apk"
