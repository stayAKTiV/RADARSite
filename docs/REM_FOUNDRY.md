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
No package download is active unless a verified release artifact is attached. A release record should include version, build date, source commit, target platform/device matrix, artifact URL, SHA-256 checksum, release notes and verification status. GitHub Releases for RADARMe, reCODE and iPMan were empty at the time of this update, so their package links remain inactive. remRADAR links to the live web experience; it does not imply a native APK exists.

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
- GitHub Actions workflow: `.github/workflows/deploy-foundry-cloudflare.yml` (manual production dispatch from `main`). It reuses the existing `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets and attaches the custom domain after deployment.
- Cloudflare zone: `remradar.com`. The workflow attaches `foundry.remradar.com` to `rem-foundry`; Cloudflare provisions DNS/TLS for the Worker custom domain.
- Do not change the primary `remradar.com` Worker, its routes, or its deployment workflow.

## Architecture
- Catalogue: `src/lib/foundry-catalog.ts`
- Shelf: `src/components/marketing/FoundryShelf.tsx`
- Product detail: `src/app/(marketing)/foundry/[slug]/page.tsx`
- Contract test: `scripts/foundry-catalog-contract-test.ts`
- Browser tests: `tests/e2e/foundry.spec.ts`

The storefront is public and read-only. Private repositories, credentials, founder admin controls and private release packages must not be exposed. Release publication and deployment remain separate actions requiring verified artifacts and owner approval.
