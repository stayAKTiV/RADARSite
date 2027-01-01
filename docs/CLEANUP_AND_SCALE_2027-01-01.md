# RADARSite cleanup + scale hardening — 2027-01-01

## What was done

### PR consolidation (36 open → merged / closed)
- **Merged cleanly (21):** #149, #150, #158, #162, #168, #170, #171, #172,
  #91, #93, #113, #118, #141, #143, #154, #155, #163, #164, #165, #166, #167.
- **Cherry-picked unique files:** #161 Foundry (`/foundry` route, catalog,
  `proxy.ts` host rewrite) and #142 Windsor (`windsor-social.ts`,
  `/api/social-story/[slug]`, article-routing dispatch) — self-contained
  new files only; their conflicting hunks in shared files were not forced.
- **Closed as superseded (15):** #92, #97, #102, #105, #112, #117, #122,
  #131, #137, #139, #144, #145, #160 (+ #161/#142 closed after cherry-pick).
  Reasons per PR are recorded in the closing comments. In short: hero/
  carousel work was superseded by #141/#155/#166, the remradar.com domain
  migration (#144/#145) is already on `main` (`src/lib/seo.ts`), Christmas
  ticker work (#137/#139) conflicts with the merged North Pole work, and
  the stack-modernisation branch (#131) rewrites files already modernised.

### Dead code removed (pre-November, unreferenced)
`PLAN.md`, `plan.md` (duplicate), `DESIGN_BRIEF.md`, `DESIGN_SPEC.md`,
`CLAUDE.md` (all 2026-09-03), `HANDOFF.md`, `DEVELOPMENT_HANDOFF.md`.
Zero references from `src/`, `scripts/`, CI, or configs (verified by grep).
Also fixed two pre-existing `main` breakages found by typecheck:
duplicate `randomUUID` import in `src/app/api/studio/route.ts`, and a
stray `u` + undefined `originalFetch` in
`scripts/release-link-state-contract-test.ts`.

### Database — one primary, built for scale
Production already runs **Cloudflare D1** (`DATABASE_PROVIDER=d1`,
binding `RADAR_DB` in `cloudflare.config.ts`, migrations 0001–0005).
Neon Postgres (`src/lib/database.ts`) is kept only as a legacy fallback
for non-Cloudflare environments; `databaseSql()` throws when D1 is
configured so the two paths can never silently diverge.

New `migrations/0006_scale_hardening.sql` adds:
- List/sweep indexes: `release_links(status, release_date, updated_at)`,
  `content_media(migration_status, created_at)`, ledger retry index
  `(status, next_attempt_at)`, invoice `(status, created_at)`.
- Relationship indexes on `content_media_relationships(content_key, media_id)`.
- Durable `edge_rate_limits` table for cross-isolate rate limiting.

**Apply it:** `npx wrangler d1 migrations apply radarsite-studio --remote`
(or via the Vinext/CF deploy pipeline). It is additive and idempotent
(`CREATE INDEX/TABLE IF NOT EXISTS`).

**Honest scale note:** D1 (SQLite) comfortably serves a content site at
1M registered users for reads/auth-profile rows, but it is a single
primary with a 10 GB plan cap and no read replicas. If you outgrow it,
the migration path is: keep D1 for edge/session data, move the hot
relational tables to Neon Postgres (the fallback code path already
exists), and put a CDN cache in front (already configured via Workers
Cache + `next.config.ts` headers). Do not split writes across both.

### Router / traffic hardening
- `proxy.ts` (Next 16 edge router): Foundry host rewrite, www→apex 308,
  `x-request-id`, HSTS/nosniff/referrer headers, static-asset bypass.
- `rateLimitDurable()` in `src/lib/request-security.ts`: D1-backed
  counters (`edge_rate_limits`) so limits hold across Worker isolates.
  Existing sync `rateLimit()` callers are unchanged; migrate write/
  auth/payment routes to the durable variant incrementally.
- Existing protections kept: CSP/HSTS in `next.config.ts`, same-origin
  mutation check, proxy-aware client-IP (`RADAR_TRUSTED_PROXY_HOPS`),
  idempotent article-routing ledger, webhook dedupe table.

## Verification
- `npm run typecheck` — passes (Node 26.15.1, `--legacy-peer-deps`).
- `npm run build` (`RADAR_SKIP_DATABASE=1`) — passes, `/foundry` builds.
- `foundry:contract-test`, `article-routing:contract-test` (12 groups),
  `test:csp` — pass.
- Known unrelated issue: `npm run lint` fails on `main` too because
  typescript-eslint does not yet support TypeScript 7.1 (pinned in
  `package.json`). Fix separately by pinning TS ~6 or upgrading
  typescript-eslint when it supports TS7 — not a regression from this change.

## Remaining manual steps for the owner
1. Apply migration 0006 to the remote D1 database (command above).
2. Set Worker secrets if enabling Windsor: `WINDSOR_API_KEY`,
   `RADAR_SOCIAL_PUBLISHING_ENABLED=true` (keep `false` until ready).
3. Delete the 132 stale remote branches after confirming nothing is
   needed from them (branches were left intact; PRs are closed).
4. Rotate any tokens that were ever committed to PR branches.
