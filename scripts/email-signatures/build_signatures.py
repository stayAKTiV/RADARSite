#!/usr/bin/env python3
"""Render the RADARCharts email signatures as email-safe HTML.

Produces public/email-signatures/{founder,brand}-{phase}.html for the four
Living Sky phases (morning / afternoon / evening / night), plus an index.html
preview gallery. Everything is table layout with inline styles: Gmail strips
<style> blocks, CSS animations and JavaScript, so the footer's Living Sky
phase becomes a per-variant banner and the SocialLogoCarousel / Marquee /
FounderLanyard motion becomes baked imagery (stayaktiv-current.gif,
founder-pass.png, ticker-strip.png).

Run from the repository root:  python3 scripts/email-signatures/build_signatures.py
"""

from __future__ import annotations

import datetime
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "email-signatures")

ASSET_BASE = "https://radarcharts.net/email-signatures/assets"

# Live Living Sky router: a Cloudflare Worker that reads the viewer's timezone
# (request.cf.timezone) and redirects to the matching phase banner, so the sky
# re-syncs to the reader's local time on every direct image load (Apple Mail,
# Outlook, ...). Gmail's image proxy caches per region, freezing the phase at
# first render. Set SIGNATURE_STATIC_SKY=1 to bake static banners instead.
LIVE_SKY_URL = "https://email-sky-worker.radarcharts-cache.workers.dev/sky.jpg"
STATIC_SKY = os.environ.get("SIGNATURE_STATIC_SKY") == "1"

PAPER = "#050505"
INK = "#f7f7f2"
MUTED = "#a2a29e"
LIME = "#c9ff33"
HARD = "#f7f7f2"

PHASES = {
    "morning": "05 — 10",
    "afternoon": "11 — 15",
    "evening": "16 — 18",
    "night": "19 — 04",
}

SOCIALS = [
    ("INSTAGRAM", "https://www.instagram.com/remradar/"),
    ("X", "https://x.com/RADARCharts"),
    ("FACEBOOK", "https://www.facebook.com/radarcharts/"),
    ("THREADS", "https://www.threads.com/@remradar"),
    ("LINKEDIN", "https://www.linkedin.com/company/radarcharts/"),
    ("YOUTUBE", "https://www.youtube.com/@remradar"),
    ("TIKTOK", "https://www.tiktok.com/@radarcharts"),
]

FOUNDERS_EMAILS = [
    ("submissions@radarcharts.net", "submissions@radarcharts.net"),
    ("music@radarcharts.net", "music@radarcharts.net"),
]

BRAND = {
    "kind": "brand",
    "eyebrow": "(RADARCharts by REM)",
    "eyebrow_color": INK,
    "name": 'RADARCharts <span style="color:{accent}">by REM.</span>',
    "bio": "A music ecosystem for artists, releases, stories, projects, and the people moving culture forward.",
    "link_label": "RADARCHARTS.NET",
    "link_href": "https://radarcharts.net",
    "media": ("stayaktiv-current.gif", "stayAKTiV — animated brand mark by RADARCharts", 170, 181),
    "media_label": "(stayAKTiV)",
}

FOUNDER = {
    "kind": "founder",
    "eyebrow": "(02 / Founder highlight)",
    "eyebrow_color": LIME,
    "name": 'Tarzaa Gerald <span style="color:{accent}">Caesar</span>',
    "bio": "Founder of REM — known as CZA OF REM. Represents the Adhoc web team for remRADAR.",
    "link_label": "RADARCHARTS.NET/REM",
    "link_href": "https://radarcharts.net/rem",
    "media": ("founder-pass.png", "Founder pass — Tarzaa Gerald Caesar, CZA OF REM, FOUNDER / REM", 180, 214),
    "media_label": "(Founder pass)",
}

BORDER = f"border-bottom:2px solid {HARD};"
LABEL = (
    "font-family:'Courier New',Courier,monospace;font-size:10px;font-weight:bold;"
    "letter-spacing:2px;text-transform:uppercase;color:{color};"
)
BODY = "font-family:'Courier New',Courier,monospace;font-size:12px;line-height:1.6;color:#d8d8d2;"
LINK = "font-family:'Courier New',Courier,monospace;font-size:10px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:{color};text-decoration:none;"


def mono(text: str, size=10, color=MUTED, bold=True, spacing=2):
    weight = "bold" if bold else "normal"
    return (
        f'<span style="font-family:\'Courier New\',Courier,monospace;font-size:{size}px;'
        f'font-weight:{weight};letter-spacing:{spacing}px;text-transform:uppercase;color:{color};">{text}</span>'
    )


def render(kind: str, phase: str) -> str:
    spec = FOUNDER if kind == "founder" else BRAND
    accent = LIME if kind == "founder" else INK
    year = datetime.date.today().year
    media_src, media_alt, media_w, media_h = spec["media"]
    name = spec["name"].format(accent=accent)
    sky_src = f"{ASSET_BASE}/sky-{phase}.jpg" if STATIC_SKY else LIVE_SKY_URL

    social_links = " &nbsp;·&nbsp; ".join(
        f'<a href="{href}" style="{LINK.format(color=MUTED)}">{label}</a>' for label, href in SOCIALS
    )
    contact_links = "<br>".join(
        f'<a href="mailto:{addr}" style="{LINK.format(color=INK)}">{addr}</a>' for _, addr in FOUNDERS_EMAILS
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{'CZA OF REM — Founder' if kind == 'founder' else 'RADARCharts by REM'} — {phase} signature</title>
</head>
<body style="margin:0;padding:0;background:{PAPER};">
<!-- RADARCharts by REM — {kind} email signature, Living Sky phase: {phase}.
     Install: Gmail Settings > General > Signature > Create new, then paste
     this file's rendered content (open in a browser, select all, copy). -->
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:{PAPER};border:2px solid {HARD};">
  <tr>
    <td style="background:{PAPER};">
      <img src="{sky_src}" width="600" height="210" alt="Living Sky over RADARCharts — {phase}" style="display:block;width:100%;max-width:600px;height:auto;border:0;">
    </td>
  </tr>
  <tr>
    <td style="background:{PAPER};padding:10px 16px 8px 16px;{BORDER.replace('bottom','top')}{BORDER}">
      {mono(f'(Living Sky / {phase} {PHASES[phase]})')}
    </td>
  </tr>
  <tr>
    <td style="background:{PAPER};padding:0 0 6px 0;{BORDER}">
      <img src="{ASSET_BASE}/ticker-strip.png" width="600" height="60" alt="remRADAR ticker" style="display:block;width:100%;max-width:600px;height:auto;border:0;">
    </td>
  </tr>
  <tr>
    <td style="background:{PAPER};padding:20px 16px;{BORDER}">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="200" valign="top" style="width:200px;vertical-align:top;padding-right:16px;">
            {mono(spec['media_label'], size=9)}
            <div style="margin-top:8px;">
              <a href="{spec['link_href']}" style="text-decoration:none;"><img src="{ASSET_BASE}/{media_src}" width="{media_w}" height="{media_h}" alt="{media_alt}" style="display:block;width:{media_w}px;max-width:200px;height:auto;border:0;"></a>
            </div>
          </td>
          <td valign="top" style="vertical-align:top;">
            <p style="margin:0;{LABEL.format(color=spec['eyebrow_color'])}">{spec['eyebrow']}</p>
            <p style="margin:10px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:bold;line-height:1.0;letter-spacing:-0.5px;color:{INK};">{name}</p>
            <p style="margin:12px 0 0 0;{BODY}">{spec['bio']}</p>
            <p style="margin:14px 0 0 0;">
              <a href="{spec['link_href']}" style="{LINK.format(color=accent)}">{spec['link_label']} ↗</a>
            </p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="background:{PAPER};padding:16px;{BORDER}">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="55%" valign="top" style="width:55%;vertical-align:top;">
            {mono('(Contact)')}
            <p style="margin:8px 0 0 0;">{contact_links}</p>
          </td>
          <td valign="top" style="vertical-align:top;">
            {mono('(Social)')}
            <p style="margin:8px 0 0 0;line-height:2.0;">{social_links}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="background:{PAPER};padding:14px 16px;{BORDER}">
      <span style="font-family:'Courier New',Courier,monospace;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:{accent};">Protect the music. Protect the fans.</span>
    </td>
  </tr>
  <tr>
    <td style="background:{PAPER};padding:12px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td style="{LABEL.format(color=MUTED)}">© REM {year}</td>
          <td align="right" style="{LABEL.format(color=MUTED)}">All rights reserved</td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>
"""


def build_index():
    year = datetime.date.today().year
    items = []
    for kind in ("founder", "brand"):
        for phase in PHASES:
            items.append(
                f'<li><a href="{kind}-{phase}.html">{kind} — {phase}</a></li>'
            )
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>RADARCharts email signatures</title></head>
<body style="background:#050505;color:#f7f7f2;font-family:monospace;padding:24px;">
<h1 style="font-size:16px;letter-spacing:2px;text-transform:uppercase;">Email signatures / {year}</h1>
<ul>{''.join(items)}</ul>
<p>Install: open a variant in the browser, select all, copy, paste into the Gmail signature editor.</p>
</body></html>
"""


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for kind in ("founder", "brand"):
        for phase in PHASES:
            path = os.path.join(OUT, f"{kind}-{phase}.html")
            with open(path, "w") as fh:
                fh.write(render(kind, phase))
            print(os.path.relpath(path, ROOT))
    with open(os.path.join(OUT, "index.html"), "w") as fh:
        fh.write(build_index())
    print("index.html")
