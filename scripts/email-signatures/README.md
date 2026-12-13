# Email signatures

Builds the two RADARCharts email signatures (founder + brand) as email-safe
HTML, dressed in the SiteFooter design system: Living Sky banner, remRADAR
ticker strip, mono "(label)" sections, 2px hard borders, and the flare sign-off.

## Why the motion is baked

Email clients (Gmail in particular) strip `<style>` blocks, CSS animations,
and JavaScript, so the live footer components cannot run inside an email:

| Footer component | Signature equivalent |
| --- | --- |
| `LivingSky` time-of-day phases | sky banners routed through `cloudflare/email-sky-worker`: the worker reads the viewer's timezone and redirects to the matching phase banner (re-syncs on every direct image load; Gmail's proxy freezes it per region). Set `SIGNATURE_STATIC_SKY=1` when building to bake static per-phase banners instead |
| `FounderLanyard` (Kern pass card) | `founder-pass.png`, a static pass-card rendition |
| `stayaktiv-mark.webp` + current-flow CSS | `stayaktiv-current.gif`, pre-rendered current animation |
| `Marquee` / `BrandTicker` | `ticker-strip.png` band |
| `SocialLogoCarousel` | mono text links (email-safe, matches footer type) |

## Build

```bash
python3 scripts/email-signatures/build_assets.py       # requires pillow + numpy
python3 scripts/email-signatures/build_signatures.py
```

Output lands in `public/email-signatures/` and is served at
`https://radarcharts.net/email-signatures/` once deployed. The HTML references
assets by absolute URL, so the signature keeps working from any mail client.

## Install into Gmail

1. Open the variant that matches the sender's local time of day
   (`founder-night.html`, `brand-afternoon.html`, ...).
2. Select all, copy.
3. Gmail → Settings → See all settings → General → Signature → Create new,
   paste, set as default for New emails / Replies.
