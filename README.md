# RADARSite

Official site: https://remradar.com

RADARSite is the web experience for RADARCharts by REM — built with TypeScript and Tailwind CSS, using Neon Postgres for content storage, Cloudflare R2 for media, and Sentry for monitoring.

## Android TV app

RADARSite also ships an Android TV application. The TV APK opens the RADARSite experience in a native Android shell, with TV navigation support.

**Download the latest signed Android TV release:**  
[GitHub Releases — RADARSite Android TV](https://github.com/stayAKTiV/RADARSite/releases/latest)

Each tagged release publishes the signed `*-tv-release.apk` together with a SHA-256 checksum file and build manifest. Download the APK asset from the latest release page; verify it with the published `SHA256SUMS` file before installation.

### Release process

A version tag matching `v*` (for example, `v1.0.1`) triggers the Android release workflow. It builds the mobile and TV release variants, then attaches the Android TV APK and build evidence to a GitHub Release.

Release signing is required. The repository does not store the signing keystore or passwords. Configure these GitHub Actions repository secrets before creating a release tag:

| Secret | Value |
| --- | --- |
| `RADARSITE_KEYSTORE_BASE64` | Base64-encoded contents of the release `.jks` keystore |
| `RADARSITE_KEYSTORE_PASSWORD` | Keystore password |
| `RADARSITE_KEY_ALIAS` | Signing key alias |
| `RADARSITE_KEY_PASSWORD` | Signing key password |

Keep the original keystore and its credentials in a secure, backed-up password manager. **Never regenerate or replace the signing identity for an existing app**: future updates must use the same key. Do not commit the keystore, `keystore.properties`, or signing credentials.

Pull requests and ordinary `main` pushes continue to produce debug APK artifacts for testing; version tags produce signed release APKs.

## Getting started

```bash
npm install
cp .env.local.example .env.local   # then fill in values
npm run dev
```

Requires Node 20+.

## Environment variables

See `.env.local.example` for the full list. Key groups:

- **Database** — Neon/Postgres connection settings
- **Media (R2)** — Cloudflare R2 bucket credentials and `R2_PUBLIC_BASE_URL`
- **Spotify (RADARCharts)** — `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` for the official playlist synchronisation, and `RADAR_PLAYLIST_SYNC_TOKEN` for the cron Worker (`cloudflare/spotify-playlist-sync-worker`); all server-only
- **Monitoring** — Sentry DSNs (client/server/edge)
- **Analytics** — Google Analytics / Tag Manager IDs

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | Production build (skips database via `RADAR_SKIP_DATABASE=1`) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Lint + typecheck |
| `npm run test:e2e` | Playwright end-to-end tests |
| `npm run test:a11y` | Accessibility checks |
| `npm run test:csp` | Content-Security-Policy contract test |
| `npm run cms:*` | CMS diagnostic / reconciliation / contract-test tools |
| `npm run media*` | WordPress media migration contract tests |
| `npm run verify:live-routes` | Verify live editorial routes |

## Project structure

- `src/app` — App Router pages, route groups (`(marketing)`, `(platform)`), admin, API routes
- `src/components` — UI, marketing, platform, and motion components
- `src/lib` — Database, content, media, SEO, and security helpers
- `scripts/` — Contract tests and operational scripts
- `cloudflare/` — Cloudflare configuration
- `docs/`, `reports/`, `qa-artifacts/` — Reference documentation and audit output

## Notes

- Production builds intentionally skip database access (`RADAR_SKIP_DATABASE=1`); database-backed behavior is validated by the contract-test scripts.
- Many root-level `*.md` files are one-time migration/audit reports kept for historical reference.
