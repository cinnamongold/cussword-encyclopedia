# Branding assets

These files are the site's local brand set. The site never requests the artwork from an outside host.

## Original artwork

| File | Size | Notes |
| --- | --- | --- |
| `source/logo-source.png` | 1024×1024 PNG | Nico's logo: Earth, pixel stars, orbit ring and the words *shit*, *damn* and *fuck* in white labels. Source for the site logo and all favicons. |
| `source/banner-source.png` | 1600×520 PNG | Nico's banner wordmark: *THE CUSSWORD* over *ENCYCLOPEDIA*, in blue-to-magenta extruded letters around Earth. Source for the front-page hero. |

The source PNGs are kept in git but are not copied into `dist/`.

## Web files generated from the originals

| File | Use |
| --- | --- |
| `banner-1600.webp`, `banner-1200.webp`, `banner-800.webp`, `banner-480.webp` | Hero `srcset` shown to browsers that support WebP. 480 px is the smallest phone option; the browser picks 800 or 1200 px for high-density screens. The largest WebP is about 65 KB. |
| `banner-1200.png`, `banner-800.png`, `banner-480.png` | Fallback `srcset` for browsers without WebP. |
| `logo-96.webp`, `logo-192.webp`, `logo-96.png`, `logo-192.png` | Header and footer logo at 1× and 2× density. |
| `favicon.ico` | Browser tab icon with 16, 32 and 48 px sizes. |
| `favicon-32.png`, `favicon-192.png`, `apple-touch-icon.png` | PNG favicons and home-screen icon for phones. |
| `starfield.svg` | Small transparent pixel-star tile used behind the page, header and footer. It is a design helper, not part of Nico's source art. |

## Rebuilding the sizes

Normal site builds do not need Python. To regenerate the files from the source PNGs:

```bash
pip install Pillow
python3 scripts/make-branding.py
npm run build
```

The helper checks that the source images are still 1024×1024 and 1600×520 before it writes anything. See `CHANGELOG.md` for the rebrand note.
