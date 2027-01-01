# REM Foundry

REM Foundry is the application discovery and release storefront for Royal Empire Management and RADARCharts by REM.

## Routes
- Storefront: `/foundry`
- Application detail: `/foundry/{slug}`
- Production destination: `https://foundry.remradar.com`

## Initial application catalogue
1. **remRADAR** — RADARCharts mobile-facing web/PWA experience (RADARSite repository).
2. **RADARMe** — Artist Success Operating System; mobile-first PWA prototype.
3. **reCODE** — Mobile-IDE Compiler; Android phone companion with device-native JavaScript runtime.
4. **iPMan** — Live global television experience; Android TV target and web application.

The catalogue is intentionally application-only. General projects, private agent infrastructure and non-app products are not included in this first shelf. New applications can be added by adding a catalogue record.

## App detail experience
Each application has an App Store-inspired product page:
- Repository social/hero artwork where available.
- Official repository app icon.
- Name and short subtitle.
- Ratings, age-rating and category information frame. No user ratings or age classification are invented.
- Repository-backed featured image gallery.
- README-grounded product description and feature list.
- Platform labels and release/download area.

Missing social images or screenshots remain visibly unpopulated until verified repository assets are supplied. Never substitute unrelated artwork or fabricate a screenshot.

## Release integrity
No package download is active unless a verified release artifact is attached. The authoritative registry is `src/lib/foundry-release-registry.ts`; its contract test is `scripts/foundry-release-registry-contract-test.ts`.

A verified record must include version, build date, full source commit, target platform/device matrix, an HTTPS GitHub release-download URL for the registered repository, a lowercase SHA-256 checksum, release notes, and verification timestamp. The registry rejects Actions artifact URLs, other repositories, non-HTTPS URLs, missing provenance, and malformed checksums. Checksum verification is available through `verifyFoundryArtifactChecksum` for release verification tooling.

All four application records are currently `NOT_PUBLISHED` with no artifacts. GitHub Releases for RADARMe, reCODE and iPMan were empty at the time of this update, so their package links remain inactive. remRADAR links to the live web experience; it does not imply a native APK exists. Temporary CI debug artifacts are not distribution releases and are not linked from the storefront.

## Asset sources
- remRADAR / RADARSite: `public/social/radarcharts-share.jpg` hero artwork and `public/radar-moon-logo.png` app icon.
- RADARMe: `public/media/radar-assets/radarme-featured.jpg`, `public/media/radar-assets/artist-spotlight.jpg`, `public/media/radar-assets/magazine-interview.jpg`, `public/media/brand/app-icon-512.png`.
- reCODE: `assets/branding/recode-splash*.png`, `assets/branding/recode-app-icon.png`.
- iPMan: `public/og-image.png`, `public/icon-512.png`.

Repository assets are referenced from their raw GitHub URLs. Add verified screenshots to `galleryImages` when they are present in the corresponding repository.

## Cloudflare deployment

- Production hostname: `https://foundry.remradar.com`.
- Runtime: dedicated Cloudflare Worker named `rem-foundry`, built with the repository's existing Vinext + Cloudflare Vite integration.
- Worker assets are served through Cloudflare Workers Static Assets; application/server routes execute in the Worker runtime.
- The Foundry deployment is isolated from the main `radarsite-staging` Worker. The deployment workflow sets `REM_FOUNDRY_DEPLOY=1` at build and deploy time to select the dedicated Worker name.
- GitHub Actions workflow: `.github/workflows/deploy-foundry-cloudflare.yml` (manual production dispatch from `main` only). It reuses the existing `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets.
- The dispatcher must type `REM-FOUNDRY-PROD` as the required confirmation. There is no push trigger and no automatic production deployment.
- `attach_custom_domain` defaults to false. Setting it true is a separate explicit custom-domain/DNS authorization and refuses to re-route a hostname already attached to another Worker.
- Cloudflare zone: `remradar.com`. When explicitly authorized, the workflow attaches `foundry.remradar.com` to `rem-foundry`; Cloudflare provisions DNS/TLS for the Worker custom domain.
- Do not change the primary `remradar.com` Worker, its routes, or its deployment workflow.

## Architecture
- Catalogue: `src/lib/foundry-catalog.ts`
- Release registry and verification: `src/lib/foundry-release-registry.ts`
- Shelf: `src/components/marketing/FoundryShelf.tsx`
- Product detail: `src/app/(marketing)/foundry/[slug]/page.tsx`
- Contract tests: `scripts/foundry-catalog-contract-test.ts`, `scripts/foundry-release-registry-contract-test.ts`
- Browser tests: `tests/e2e/foundry.spec.ts`

The storefront is public and read-only. Private repositories, credentials, founder admin controls and private release packages must not be exposed. Release publication and deployment remain separate actions requiring verified artifacts and owner approval.
