#!/usr/bin/env python3
"""Build the email-signature image assets from RADARSite master assets.

Outputs into public/email-signatures/assets/:
  sky-{morning,afternoon,evening,night}.jpg  Living Sky phase banners
  founder-pass.png                           static FounderLanyard pass card
  stayaktiv-current.gif                      stayAKTiV mark with current-flow
  ticker-strip.png                           remRADAR + moon ticker band

Run from the repository root:  python3 scripts/email-signatures/build_assets.py
Requires: pillow, numpy.
"""

from __future__ import annotations

import colorsys
import hashlib
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "email-signatures", "assets")

PAPER = (5, 5, 5)
INK = (247, 247, 242)
CARD = (19, 20, 23)
LIME = (201, 255, 51)
CURRENT_LIME = (168, 229, 31)

import matplotlib

FONTS = os.path.join(os.path.dirname(matplotlib.__file__), "mpl-data", "fonts", "ttf")


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(os.path.join(FONTS, name), size)


MONO = "DejaVuSansMono.ttf"
MONO_B = "DejaVuSansMono-Bold.ttf"
SANS_B = "DejaVuSans-Bold.ttf"


def radial(size, cx, cy, rx, ry, color, alpha):
    """RGBA layer with a smooth elliptical falloff. Coordinates in fractions."""
    w, h = size
    y, x = np.mgrid[0:h, 0:w]
    nx = (x / w - cx) / max(rx, 1e-6)
    ny = (y / h - cy) / max(ry, 1e-6)
    d = np.sqrt(nx * nx + ny * ny)
    a = np.clip(1.0 - d, 0.0, 1.0) ** 1.6 * alpha
    layer = np.zeros((h, w, 4), dtype=np.float32)
    layer[..., 0], layer[..., 1], layer[..., 2] = color
    layer[..., 3] = a * 255
    return Image.fromarray(layer.astype(np.uint8), "RGBA")


def vlinear(size, color_top, alpha_top, color_bottom, alpha_bottom):
    """Vertical linear-gradient RGBA layer."""
    w, h = size
    t = np.linspace(0.0, 1.0, h)[:, None]
    a = (alpha_top * (1 - t) + alpha_bottom * t)[..., None]
    layer = np.zeros((h, w, 4), dtype=np.float32)
    layer[..., 0] = color_top[0] * (1 - t) + color_bottom[0] * t
    layer[..., 1] = color_top[1] * (1 - t) + color_bottom[1] * t
    layer[..., 2] = color_top[2] * (1 - t) + color_bottom[2] * t
    layer[..., 3] = a[..., 0] * 255
    return Image.fromarray(layer.astype(np.uint8), "RGBA")


TINTS = {
    "morning": [
        ("radial", 0.00, 0.36, 0.66, 0.58, (255, 176, 92), 0.56),
        ("radial", 0.94, 0.02, 0.90, 0.54, (64, 96, 144), 0.24),
        ("linear", (255, 200, 132), 0.16, (255, 200, 132), 0.0),
    ],
    "afternoon": [
        ("radial", 0.44, -0.16, 1.20, 0.86, (176, 216, 255), 0.58),
        ("radial", 0.82, 0.16, 0.80, 0.46, (236, 250, 255), 0.18),
        ("linear", (108, 168, 214), 0.26, (214, 242, 255), 0.06),
    ],
    "evening": [
        ("radial", 0.00, 0.38, 0.62, 0.56, (255, 128, 34), 0.50),
        ("radial", 0.74, 0.00, 1.16, 0.66, (156, 48, 140), 0.48),
        ("linear", (28, 12, 52), 0.32, (255, 100, 38), 0.16),
    ],
    "night": [
        ("radial", 0.50, 0.00, 1.20, 0.76, (22, 54, 120), 0.52),
        ("radial", 0.50, 0.56, 0.58, 0.38, (255, 176, 92), 0.10),
        ("linear", (1, 5, 22), 0.48, (2, 6, 18), 0.38),
    ],
}


def build_sky_banners():
    scene = Image.open(os.path.join(ROOT, "public", "media", "living-sky", "scene-desktop.webp")).convert("RGB")
    w, h = 1200, 420
    base = scene.crop((0, 30, scene.width, 30 + int(scene.width * h / w))).resize((w, h), Image.LANCZOS)
    size = (w, h)
    for phase, layers in TINTS.items():
        img = base.convert("RGBA")
        for spec in layers:
            if spec[0] == "radial":
                _, cx, cy, rx, ry, color, alpha = spec
                img.alpha_composite(radial(size, cx, cy, rx, ry, color, alpha))
            else:
                _, top, at, bottom, ab = spec
                img.alpha_composite(vlinear(size, top, at, bottom, ab))
        img = img.convert("RGB")
        scrim = vlinear(size, PAPER, 0.0, PAPER, 0.55)
        img = Image.alpha_composite(img.convert("RGBA"), scrim).convert("RGB")
        img.save(os.path.join(OUT, f"sky-{phase}.jpg"), quality=82, optimize=True)
        print("sky-" + phase)


def rounded(draw: ImageDraw.ImageDraw, box, radius, **kw):
    draw.rounded_rectangle(box, radius=radius, **kw)


def build_founder_pass():
    scale = 2
    cw, ch = 320 * scale, 380 * scale
    card = Image.new("RGBA", (cw, ch), PAPER + (255,))
    draw = ImageDraw.Draw(card)
    margin = 26 * scale
    box = (margin, margin + 8 * scale, cw - margin, ch - margin)
    rounded(draw, box, 22 * scale, fill=CARD + (255,), outline=(42, 43, 47, 255), width=scale)

    # lanyard slot
    slot_w, slot_h = 64 * scale, 10 * scale
    sx = (cw - slot_w) // 2
    rounded(draw, (sx, box[1] + 10 * scale, sx + slot_w, box[1] + 10 * scale + slot_h), slot_h // 2, fill=PAPER + (255,))

    # portrait inset
    portrait = Image.open(os.path.join(ROOT, "public", "images", "founder", "cza-of-rem-wide.png")).convert("RGB")
    pw = box[2] - box[0] - 24 * scale
    ph = int(pw * 0.56)
    src = portrait.crop((0, int(portrait.height * 0.18), portrait.width, int(portrait.height * 0.18 + portrait.width * ph / pw)))
    src = src.resize((pw, ph), Image.LANCZOS)
    px, py = box[0] + 12 * scale, box[1] + 34 * scale
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw, ph), 14 * scale, fill=255)
    card.paste(src, (px, py), mask)
    draw = ImageDraw.Draw(card)

    ink65 = (155, 155, 150)
    y = py + ph + 16 * scale
    draw.text((px, y), "CZA OF REM", font=font(MONO_B, 15 * scale), fill=LIME + (255,))
    y += 26 * scale
    draw.text((px, y), "Tarzaa Gerald Caesar", font=font(SANS_B, 26 * scale), fill=(242, 241, 236, 255))
    y += 40 * scale
    draw.text((px, y), "FOUNDER / REM", font=font(MONO, 12 * scale), fill=ink65 + (255,))
    y += 20 * scale
    draw.text((px, y), "RADARCharts by REM", font=font(MONO, 12 * scale), fill=ink65 + (255,))

    # barcode from the pass number
    by = box[3] - 46 * scale
    digest = hashlib.sha256(b"REMFOUNDER").digest()
    x = px
    for i in range(46):
        bw = 1 + (digest[i % len(digest)] >> (i % 4)) % 3
        if i % 2 == 0:
            draw.rectangle((x, by, x + bw * scale, by + 26 * scale), fill=(242, 241, 236, 255))
        x += (bw + 1) * scale
        if x > box[2] - 12 * scale:
            break
    draw.text((px, by + 30 * scale), "REMFOUNDER", font=font(MONO, 9 * scale), fill=ink65 + (255,))
    card.save(os.path.join(OUT, "founder-pass.png"), optimize=True)
    print("founder-pass")


def build_stayaktiv_gif():
    mark = Image.open(os.path.join(ROOT, "public", "stayaktiv", "stayaktiv-mark.webp")).convert("RGBA")
    fw, fh = 320, 340
    pad = 14
    mw = fw - pad * 2
    mh = int(mark.height * mw / mark.width)
    mark = mark.resize((mw, mh), Image.LANCZOS)
    canvas = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    canvas.paste(mark, ((fw - mw) // 2, (fh - mh) // 2), mark)
    alpha = np.asarray(canvas.getchannel("A")).astype(np.float32) / 255.0
    rgb = np.asarray(canvas.convert("RGB")).astype(np.float32)

    frames = []
    n = 10
    for i in range(n):
        t = i / n
        base = np.zeros((fh, fw, 3), dtype=np.float32)
        base[..., 0], base[..., 1], base[..., 2] = PAPER

        flicker = 0.94 + 0.06 * np.sin(2 * np.pi * t)
        lit = rgb * flicker

        # diagonal current: gradient along direction 115deg travelling across
        yy, xx = np.mgrid[0:fh, 0:fw]
        proj = (xx * np.cos(np.radians(25)) + yy * np.sin(np.radians(25))) / (fw * 2.6)
        pos = (proj - t) % 1.0
        d = np.abs(pos - 0.5) * 2  # 0 at band centre
        band = np.clip(1.0 - d / 0.20, 0.0, 1.0) ** 1.5
        hot = band * 0.95
        glow = band * 0.55

        out = base.copy()
        m = alpha[..., None]
        out = out * (1 - m) + lit * m
        lime_glow = np.zeros_like(out)
        lime_glow[..., 0], lime_glow[..., 1], lime_glow[..., 2] = CURRENT_LIME
        out = 1 - (1 - out) * (1 - lime_glow * glow[..., None] * m)  # screen blend glow
        white = np.zeros_like(out) + 255.0
        out = 1 - (1 - out) * (1 - white * hot[..., None] * m)  # screen blend hot band
        frames.append(Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB"))

    frames[0].save(
        os.path.join(OUT, "stayaktiv-current.gif"),
        save_all=True,
        append_images=frames[1:],
        duration=240,
        loop=0,
        optimize=True,
    )
    print("stayaktiv-current")


def build_ticker_strip():
    w, h = 1200, 120
    strip = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(strip)
    moon = Image.open(os.path.join(ROOT, "public", "media", "radar-moon-ticker.png")).convert("RGBA")
    mh = 84
    moon = moon.resize((int(moon.width * mh / moon.height), mh), Image.LANCZOS)
    f = font(SANS_B, 72)
    seg = "remRADAR"
    seg_w = draw.textlength(seg, font=f)
    moon_w = moon.width
    step = seg_w + 96 + moon_w + 96
    x = 24
    i = 0
    while x < w:
        draw.text((x, (h - 72) // 2 - 8), seg, font=f, fill=INK + (255,))
        strip.alpha_composite(moon, (int(x + seg_w + 96), (h - mh) // 2))
        x += int(step)
        i += 1
    strip.save(os.path.join(OUT, "ticker-strip.png"), optimize=True)
    print("ticker-strip")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    build_sky_banners()
    build_founder_pass()
    build_stayaktiv_gif()
    build_ticker_strip()
