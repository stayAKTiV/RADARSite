# Android Build and Release Pipeline

One Capacitor module, two flavours (`mobile`, `tv`), one shared `applicationId`
(`net.radarcharts.app`) and one signing identity — see ADR-005. All artifacts are
derived exclusively by `scripts/build-apk.sh` (invariant I8).

## Workflows

| Workflow | Trigger | Build | Destination |
|---|---|---|---|
| `android-tv-apk.yml` (Android TV APK) | PR, push to `main`, manual | Debug APKs for both flavours | Temporary Actions artifact (14-day evidence, not distribution) |
| `android-release.yml` (Android Release (signed)) | Manual `workflow_dispatch` only | Signed release APKs + AABs for both flavours | Draft GitHub Release |

The debug workflow verifies flavour counts and `aapt` badging (package
`net.radarcharts.app.debug`, versionCode, minSdk 24, targetSdk 36, launchable
activity) before uploading. The workflow and job names are kept stable so
required status checks are not broken by scope changes.

## Cutting a release

1. Bump `versionCode` / `versionName` in `android/app/build.gradle`. The git tag
   is derived from `versionName` (`v<versionName>`); an existing tag aborts the run.
2. Ensure the repository secrets exist:
   - `ANDROID_KEYSTORE_BASE64` — base64 of the release `.jks` from `scripts/gen-keystore.sh`.
   - `ANDROID_KEYSTORE_PROPERTIES` — the contents of `android/keystore.properties`
     (with `storeFile=radarsite-release.jks`).
3. Run **Android Release (signed)** manually from `main`.
4. The run executes `scripts/verify.sh`, lint, typecheck, the signed build,
   `sha256sum -c`, manifest JSON parsing, `aapt` badging and `apksigner verify`.
5. Open the **draft** GitHub Release, review the artifacts, then publish it.
   Publishing is a deliberate manual step; nothing is released automatically.

## Artifact set per release

- `*-mobile-release.apk`, `*-tv-release.apk`
- `*-mobile-release.aab`, `*-tv-release.aab`
- `SHA256SUMS` — normalized, sorted checksums; verify with `sha256sum -c SHA256SUMS`
- `build-manifest.json` — source commit, SDK levels and per-artifact size/SHA-256

## Foundry registry verification

After a signed build, verify the actual files in `evidence/build-output` against `build-manifest.json` and generate a draft Foundry registry record:

```bash
npm run foundry:android-release:verify -- evidence/build-output/build-manifest.json evidence/build-output <version> <release-tag>
```

The command verifies source provenance and every APK/AAB SHA-256 checksum, then prints a `DRAFT_NOT_PUBLISHED` record. It does not create or publish a GitHub Release. Review the record and complete the separate founder approval steps before marking it verified in `src/lib/foundry-release-registry.ts`.

## Security invariants

- `android/keystore.properties` and `*.jks` are git-ignored; CI materializes them
  from secrets only inside the release job.
- Gradle refuses `assembleRelease`/`bundleRelease` without signing config, and
  `build-apk.sh` refuses to run a release build without `keystore.properties`.
- Release APKs must keep the shared `applicationId` (checked by `aapt`); debug
  suffixes must never appear in release artifacts.
