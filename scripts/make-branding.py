#!/usr/bin/env python3
"""Build the web-sized versions of Nico's logo and banner.

The original artwork lives in assets/branding/source/ and is never changed.
Run this only when the source artwork changes:

    pip install Pillow
    python3 scripts/make-branding.py

The normal site build does not need Python or Pillow. It copies the files in
assets/branding/ as they are.
"""

from pathlib import Path
import random

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "assets" / "branding"
SOURCE = BRAND / "source"


def resized(image, width):
    height = round(image.height * width / image.width)
    return image.resize((width, height), Image.Resampling.LANCZOS)


def save_webp(image, width, quality):
    target = BRAND / f"{image.filename_stem}-{width}.webp"
    resized(image, width).save(target, "WEBP", quality=quality, method=6)


def save_png(image, width):
    target = BRAND / f"{image.filename_stem}-{width}.png"
    resized(image, width).save(target, "PNG", optimize=True)


def make_starfield():
    """A small transparent tile of crisp pixel stars for the site background."""
    rng = random.Random(1994)
    size = 360
    colours = ["#ffffff", "#ffffff", "#ffffff", "#a9ecff", "#ffb9f1", "#cabaff"]
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
        f'viewBox="0 0 {size} {size}" shape-rendering="crispEdges">',
        "<title>Pixel starfield tile</title>",
    ]

    # Small square stars, kept sparse so long text stays easy to read.
    for _ in range(44):
        x = rng.randrange(0, size - 4)
        y = rng.randrange(0, size - 4)
        side = rng.choice([1, 2, 2, 2, 3])
        colour = rng.choice(colours)
        opacity = rng.choice([0.34, 0.45, 0.55, 0.68, 0.82])
        parts.append(
            f'<rect x="{x}" y="{y}" width="{side}" height="{side}" '
            f'fill="{colour}" opacity="{opacity}"/>'
        )

    # A few 90s pixel sparkles built from three rectangles.
    for _ in range(7):
        x = rng.randrange(8, size - 10)
        y = rng.randrange(8, size - 10)
        colour = rng.choice(["#ffffff", "#9feaff", "#ffb3f0"])
        opacity = rng.choice([0.55, 0.7, 0.88])
        parts.append(
            f'<rect x="{x}" y="{y}" width="2" height="8" fill="{colour}" opacity="{opacity}"/>'
            f'<rect x="{x - 3}" y="{y + 3}" width="8" height="2" fill="{colour}" opacity="{opacity}"/>'
        )

    parts.append("</svg>")
    (BRAND / "starfield.svg").write_text("\n".join(parts) + "\n", encoding="utf-8")


def main():
    brand = Image.open(SOURCE / "banner-source.png").convert("RGB")
    logo = Image.open(SOURCE / "logo-source.png").convert("RGB")
    if brand.size != (1600, 520):
        raise SystemExit(f"Unexpected banner size: {brand.size}")
    if logo.size != (1024, 1024):
        raise SystemExit(f"Unexpected logo size: {logo.size}")

    brand.filename_stem = "banner"
    logo.filename_stem = "logo"

    # The banner is the largest thing on the front page. Serve WebP first and
    # keep PNG fallbacks for browsers that cannot read WebP.
    for width, quality in ((480, 84), (800, 84), (1200, 84), (1600, 82)):
        save_webp(brand, width, quality)
    for width in (480, 800, 1200):
        save_png(brand, width)

    # Header and footer logo at 1x/2x sizes.
    for width in (96, 192):
        save_webp(logo, width, 86)
        save_png(logo, width)

    # Favicons come from the logo, as Nico asked.
    resized(logo, 32).save(BRAND / "favicon-32.png", "PNG", optimize=True)
    resized(logo, 180).save(BRAND / "apple-touch-icon.png", "PNG", optimize=True)
    resized(logo, 192).save(BRAND / "favicon-192.png", "PNG", optimize=True)
    resized(logo, 256).save(
        BRAND / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)]
    )

    make_starfield()

    print("Branding derivatives written to assets/branding/")


if __name__ == "__main__":
    main()
