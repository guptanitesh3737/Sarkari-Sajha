#!/bin/bash
# Publish the built Android APK as a GitHub release (the website's download button points at
# .../releases/latest/download/SarkariSajha.apk) and refresh the Cloudflare R2 mirror.
# Usage: scripts/release-apk.sh   (after building and copying the APK to public/downloads/)
set -euo pipefail
cd "$(dirname "$0")/.."
APK=public/downloads/SarkariSajha.apk
VERSION=$(grep '^version:' mobile/pubspec.yaml | awk '{print $2}' | cut -d+ -f1)
TAG="app-v$VERSION"
[ -f "$APK" ] || { echo "Missing $APK"; exit 1; }
gh release create "$TAG" "$APK" -R guptanitesh3737/Sarkari-Sajha \
  --title "SarkariSajha Android app $VERSION" \
  --notes "Android app $VERSION. Install: download SarkariSajha.apk, open it, allow \"Install unknown apps\" if asked." \
  --latest
npm run upload:apk
