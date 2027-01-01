#!/usr/bin/env bash
#
# Build the signed Android APKs (mobile + tv flavours) for RADARSite.
# Release builds also produce the matching AABs; debug builds produce APKs only.
#
# This is the ONLY supported way to produce a release artifact (invariant I8:
# artifacts are derived, not hand-edited).
#
# Prerequisites: JDK 21, Android SDK (platforms;android-36, build-tools;36.0.0).
# Run from the repository root:  ./scripts/build-apk.sh [--debug-only]
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

DEBUG_ONLY="${1:-}"
OUT="$ROOT/evidence/build-output"
mkdir -p "$OUT"

log() { printf '\n\033[1;32m==>\033[0m %s\n' "$*"; }
die() { printf '\n\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

# --------------------------------------------------------------- preflight
command -v java >/dev/null || die "java not found. Install JDK 21."
JAVA_MAJOR="$(java -version 2>&1 | head -1 | sed -E 's/.*version "([0-9]+).*/\1/')"
[ "${JAVA_MAJOR:-0}" -ge 21 ] || die "JDK 21+ required, found ${JAVA_MAJOR:-unknown}."

[ -n "${ANDROID_HOME:-}${ANDROID_SDK_ROOT:-}" ] || die \
  "ANDROID_HOME / ANDROID_SDK_ROOT not set. Install the Android SDK command-line tools."

log "Synchronizing Capacitor Android assets and plugins"
mkdir -p "$ROOT/android/app/src/main/assets/public"
( cd "$ROOT" && npx cap sync android ) || die "Capacitor sync failed."

log "Syncing the TV navigation bundle into the shell assets"
if [ -f "$ROOT/node_modules/.bin/esbuild" ] && [ -d "$ROOT/tv-nav" ]; then
  ( cd "$ROOT" && node_modules/.bin/esbuild tv-nav/src/tv-nav.ts --bundle --format=iife \
      --global-name=TvNav --target=es2019 \
      --outfile=android/app/src/main/assets/public/tv-nav.bundle.js )
else
  die "esbuild is required to produce the TV navigation bundle."
fi

log "Injecting the shell entry point (offline fallback handled natively by MainActivity)"
cat > "$ROOT/android/app/src/main/assets/public/offline.html" <<'HTML'
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RADARCharts unavailable</title><style>html,body{height:100%;margin:0;background:#050505;color:#f7f7f2;font:16px system-ui,sans-serif;display:grid;place-items:center;text-align:center}main{max-width:32rem;padding:2rem}h1{font-size:1.4rem}p{color:#a7a7a0;line-height:1.6}</style></head><body><main><h1>RADARCharts is temporarily unavailable</h1><p>Check the TV connection and try again.</p></main></body></html>
HTML

# --------------------------------------------------------------- signing
if [ "$DEBUG_ONLY" != "--debug-only" ]; then
  if [ ! -f "$ROOT/android/keystore.properties" ]; then
    cat >&2 <<'MSG'
keystore.properties is missing — a RELEASE APK must be signed.

Generate one first (the owner must keep the .jks and the password safe;
losing it means you can never update the app on Play again):

  ./scripts/gen-keystore.sh

Then re-run ./scripts/build-apk.sh
MSG
    die "release build aborted: no signing config"
  fi
fi

# --------------------------------------------------------------- build
cd "$ROOT/android"

if [ "$DEBUG_ONLY" = "--debug-only" ]; then
  log "Building DEBUG APKs (unsigned-by-release-standard, installable for testing)"
  ./gradlew --no-daemon assembleMobileDebug assembleTvDebug
  TASKS_DONE=1
else
  log "Building RELEASE APKs and AABs for both flavours"
  ./gradlew --no-daemon assembleMobileRelease assembleTvRelease bundleMobileRelease bundleTvRelease
  TASKS_DONE=1
fi

# --------------------------------------------------------------- collect
log "Collecting artifacts"
shopt -s nullglob
found=0
for f in "$ROOT"/android/app/build/outputs/apk/*/*/*.apk "$ROOT"/android/app/build/outputs/bundle/*/*/*.aab; do
  base="$(basename "$f")"
  cp "$f" "$OUT/$base"
  found=$((found + 1))
done
[ "$found" -gt 0 ] || die "no APK/AAB produced — check the Gradle output above."

# Contract: one module, two flavours (ADR-004 / I6). Debug produces exactly the
# two APKs; release produces the two APKs plus the two AABs. Anything else is a
# broken flavour configuration, not a shippable artifact set.
APK_COUNT="$(find "$OUT" -maxdepth 1 -type f -name '*.apk' | wc -l)"
AAB_COUNT="$(find "$OUT" -maxdepth 1 -type f -name '*.aab' | wc -l)"
if [ "$DEBUG_ONLY" = "--debug-only" ]; then
  [ "$APK_COUNT" -eq 2 ] && [ "$AAB_COUNT" -eq 0 ] || die \
    "debug expects exactly 2 APKs (mobile+tv) and no AABs, found $APK_COUNT APKs and $AAB_COUNT AABs"
else
  [ "$APK_COUNT" -eq 2 ] && [ "$AAB_COUNT" -eq 2 ] || die \
    "release expects exactly 2 APKs + 2 AABs (mobile+tv), found $APK_COUNT APKs and $AAB_COUNT AABs"
fi

log "SHA-256 checksums"
# Emit a NORMALIZED checksum list: bare filenames, no "./" prefix, sorted by
# name, so the file is byte-identical regardless of the shell's glob order and
# can be verified from any directory with `sha256sum -c SHA256SUMS`.
# `sha256sum ./*.apk` would otherwise write "./radarsite-mobile.apk", which
# breaks consumers that compare the recorded path to a bare filename.
# nullglob drops ./*.aab for debug builds, which produce APKs only.
( cd "$OUT" && sha256sum ./*.apk ./*.aab | sed 's| \./| |' | LC_ALL=C sort -k2 > SHA256SUMS && cat SHA256SUMS )

# Machine-readable manifest, with the git state the artifact came from.
GIT_SHA="$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo unknown)"
GIT_BRANCH="$(git -C "$ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
GIT_DIRTY="$(git -C "$ROOT" status --porcelain 2>/dev/null | wc -l | tr -d ' ')"

cat > "$OUT/build-manifest.json" <<EOF
{
  "builtAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "gitSha": "$GIT_SHA",
  "gitBranch": "$GIT_BRANCH",
  "dirtyFiles": $GIT_DIRTY,
  "minSdk": 24,
  "targetSdk": 36,
  "compileSdk": 36,
  "flavours": ["mobile", "tv"],
  "apks": [
$(cd "$OUT" && for f in ./*.apk; do
  printf '    {"file":"%s","bytes":%s,"sha256":"%s"}' \
    "$(basename "$f")" "$(stat -c%s "$f")" "$(sha256sum "$f" | cut -d' ' -f1)"
  [ "$f" != "$(ls ./*.apk | tail -1)" ] && printf ','
  printf '\n'
done)
  ]$(if [ "$DEBUG_ONLY" != "--debug-only" ]; then
  printf ',\n  "bundles": [\n'
  (cd "$OUT" && for f in ./*.aab; do
    printf '    {"file":"%s","bytes":%s,"sha256":"%s"}' \
      "$(basename "$f")" "$(stat -c%s "$f")" "$(sha256sum "$f" | cut -d' ' -f1)"
    [ "$f" != "$(ls ./*.aab | tail -1)" ] && printf ','
    printf '\n'
  done)
  printf '  ]\n'
else
  printf '\n'
fi)
}
EOF

log "Done. Artifacts in evidence/build-output/"
ls -la "$OUT"
