# REM Foundry

REM Foundry is the product shelf and release directory for applications built across Royal Empire Management and RADARCharts by REM.

## Public route

- Storefront: `/foundry`
- Product files: `/foundry/{slug}`
- Production domain: `https://remradar.com/foundry`

## First catalogue

The initial catalogue is deliberately limited to the five products approved for the first shelf:

1. RADARSite
2. RADARMatrix
3. Cineman
4. RADARMe
5. dUMb

The shelf is a CSS 3D book/folder interaction. Selecting an item flips the object to reveal its reverse cover and updates the selected-build panel. The product file is a separate route with a release record, capabilities and supported surfaces.

## Release integrity

The catalogue is not allowed to invent a version, package, compatibility claim or download URL. Only a product with a verified public destination is given an active outbound link. RADARMatrix is explicitly marked private preview; other products remain in development until their release artifacts and device checks are verified.

A future release record should include:

- Product name and stable slug
- Semantic version or explicit release label
- Build date and source commit
- Supported platform/device matrix
- Download URL and artifact checksum
- Release notes and verification status
- Screenshots captured from the actual build

Do not publish a download button until the corresponding artifact has been uploaded and its checksum and compatibility evidence have been checked.

## Visual assets

The first implementation uses authored 3D cover artwork rather than fabricated product screenshots. Add product screenshots only from verified current builds. This keeps the product directory honest while the release capture pipeline is completed.

## Architecture

- Product metadata: `src/lib/foundry-catalog.ts`
- Shelf interaction: `src/components/marketing/FoundryShelf.tsx`
- Shelf styling and 3D reveal: `src/components/marketing/FoundryShelf.module.css`
- Storefront: `src/app/(marketing)/foundry/page.tsx`
- Product files: `src/app/(marketing)/foundry/[slug]/page.tsx`
- Contract check: `scripts/foundry-catalog-contract-test.ts`

The shelf is implemented with CSS 3D transforms and React state. The existing Framer-related files in RADARSite are chart-specific shims/components, not a reusable bookshelf, so this implementation does not introduce an unrelated animation dependency.

## Security and operations

The storefront is public and read-only. It does not expose private repositories, credentials, Matrix admin controls, or private release packages. Founder-only tools remain behind their own authentication boundaries. Release publication and deployment are separate actions requiring verified artifacts and owner approval.
