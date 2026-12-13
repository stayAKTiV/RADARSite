# ADR-005: Android listing model

## Decision

RADARCharts ships one shared `applicationId` (`net.radarcharts.app`) with two
product flavours: `mobile` and `tv`. The TV flavour declares Android Leanback
support and uses the TV launcher banner while sharing the same web origin,
Capacitor bridge, signing configuration, and release versioning.

This keeps the mobile and Android TV applications on one Play listing and
avoids divergent content or authentication behavior. A separate package can
be introduced later only if store policy or product requirements make the
shared listing unsuitable.

## Consequences

- `tv` must remain installable on touchscreen-free Android TV hardware.
- The TV WebView adds the `RADAR-TV` user-agent marker and enables the spatial
  D-pad runtime exposed by `TVNavigation`.
- Release artifacts are produced only by `scripts/build-apk.sh`, which records
  the source commit and SHA-256 checksums.
