# Branding assets

Local artwork and icons for the site. The logo and banner are Nico's originals.

## Original artwork

| File | Size | Notes |
| --- | --- | --- |
| `source/logo-source.png` | 1024×1024 PNG | Nico's logo: Earth, pixel stars, an orbit ring and the words *shit*, *damn* and *fuck* in white labels. Source for the site logo and favicons. |
| `source/banner-source.png` | 1600×520 PNG | Nico's banner wordmark: *THE CUSSWORD* over *ENCYCLOPEDIA*, in blue-to-magenta extruded letters around Earth. Source for the home page hero. |

The source PNGs stay in git and aren't copied into `dist/`.

## Web files made from the originals

| File | Use |
| --- | --- |
| `banner-1600.webp`, `banner-1200.webp`, `banner-800.webp`, `banner-480.webp` | Hero `srcset` for browsers that support WebP. Phones get 480 px; high-density screens get 800 or 1200 px. The largest WebP is about 64 KB. |
| `banner-800.png` | Fallback for browsers without WebP. |
| `logo-96.webp` | Header and footer logo (48 CSS px, served at 2× density). |
| `favicon.ico` | Browser tab icon with 16, 32 and 48 px sizes. It's the only favicon link in the page head. |
| `apple-touch-icon.png` | Home-screen icon for phones. |
| `starfield.svg` | Small transparent pixel-star tile behind the page, header and footer. It's a design helper, not part of Nico's source art. |

Unused derivatives were removed in the size pass: `banner-480.png`, `banner-1200.png`, `logo-96.png`, `logo-192.png`, `logo-192.webp`, `favicon-32.png` and `favicon-192.png`. The site uses one stylesheet, `assets/style.css`, which holds the retro theme too.

## Rebuild the sizes

Normal site builds don't need Python. To regenerate the files from the source PNGs:

```bash
pip install Pillow
python3 scripts/make-branding.py
npm run build
```

The helper checks that the source images are still 1024×1024 and 1600×520 before it writes anything. It writes the four WebP banner sizes, `banner-800.png`, `logo-96.webp`, `apple-touch-icon.png`, `favicon.ico` and `starfield.svg`. See `CHANGELOG.md` for the history.
