# Windsor.ai social publishing

RADARSite's article-routing pipeline publishes approved article highlights through Windsor.ai. The adapter is server-only and must never expose the Windsor API key to the browser.

## Destinations

| RADARSite channel | Windsor connector | Account |
| --- | --- | --- |
| Instagram Story | `instagram` / `create_story` | `remradar` |
| Facebook Story | `facebook_organic` / `create_photo_story` | RADARCharts by REM |
| Facebook Page image post | `facebook_organic` / `create_photo_post` | RADARCharts by REM |
| LinkedIn Page image post | `linkedin_organic` / `create_image_post` | RADARCharts by REM |
| TikTok video | `tiktok_organic` / `create_video_post` | THE RADARCharts by REM |

Instagram feed and X are intentionally excluded. TikTok Stories are not supported by the TikTok publishing API.

## Creative generation

- `/api/social-card/[slug]` returns the landscape article card used for Facebook Page and LinkedIn image posts.
- `/api/social-story/[slug]` returns a 1080×1920 vertical Story creative. It uses the article's featured image as the atmospheric background and repeats it in a prominent framed inner panel.
- TikTok requires a separate renderer that returns a publicly accessible direct MP4 URL. A renderer request must accept the article slug, title, excerpt, canonical URL, Story image URL, a 9:16 format and an 8-second target duration. It must return JSON with a `videoUrl` HTTPS URL. The TikTok action is deferred until this renderer is configured; a still image is never sent as a video.

## Worker configuration

On the production-serving Cloudflare Worker, `radarsite-staging`:

1. Add `WINDSOR_API_KEY` as a **Secret**, not a plain-text variable.
2. Keep `RADAR_SOCIAL_PUBLISHING_ENABLED=false` (or unset) while validating.
3. Configure `RADAR_TIKTOK_RENDERER_URL` and `RADAR_TIKTOK_RENDERER_SECRET` only after a real MP4 renderer is available. Store the renderer token as a Worker Secret.
4. Do not enable live publishing until the secret, media URLs, and destination permissions have been verified.

The feature flag is deliberately fail-closed. No external posts are sent while it is not exactly `true`.

## Delivery and duplicate protection

The existing article ledger records one outcome per article/channel. Successful deliveries are not repeated on ordinary re-routes. A request that ends with an ambiguous provider response is left `in_flight` and is not automatically retried, because Windsor actions do not provide an idempotency key and an automatic retry could create a duplicate post. Check the destination first; only then use the authenticated internal routing endpoint with `force=true` to retry deliberately.

The internal route supports a dry run:
- `POST /api/internal/routing` with `{ "slug": "article-slug", "dryRun": true }`
- `GET /api/internal/routing?slug=article-slug` to verify owned-site reachability and read the social delivery ledger.

Both endpoints require the existing `RADAR_NOTION_SYNC_SECRET` bearer authorization. Never put that secret or the Windsor API key in client-side code.

## Publish triggers

- Notion-approved publishing already calls the shared article router.
- A first-time publish through the single-article Studio save route also calls the shared router.
- Editing an already-published article does not automatically re-announce it.
- Bulk publish and the full JSON CMS save path still need a durable background dispatch queue before they can safely fan out large batches. Do not use them as a substitute for the single-article trigger when live social publishing is enabled.

## Safety

Automated posting is a public external side effect. Keep the feature flag off until the destination accounts and creative URLs are confirmed. The implementation does not post a test article during build or CI.
