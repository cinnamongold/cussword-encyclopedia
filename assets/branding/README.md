# Branding assets

These files are the site's local brand set. The site never requests the artwork from an outside host.

## Original artwork

| File | Size | Notes |
| --- | --- | --- |
| `source/logo-source.png` | 1024×1024 PNG | Nico's logo: Earth, pixel stars, orbit ring and the words *shit*, *damn* and *fuck* in white labels. Source for the site logo and all favicons. |
| `source/banner-source.png` | 1600×520 PNG | Nico's banner wordmark: *THE CUSSWORD* over *ENCYCLOPEDIA*, in blue-to-magenta extruded letters around Earth. Source for the front-page hero. |

The source PNGs stay in git and are not copied into `dist/`.

## Web files generated from the originals

| File | Use |
| --- | --- |
| `banner-1600.webp`, `banner-1200.webp`, `banner-800.webp`, `banner-480.webp` | Hero `srcset` for browsers that support WebP. 480 px is the phone option; high-density screens get 800 or 1200 px. The largest WebP is about 64 KB. |
| `banner-800.png` | Single fallback for browsers without WebP. |
| `logo-96.webp` | Header and footer logo (48 CSS px, served at 2× density). |
| `favicon.ico` | Browser tab icon with 16, 32 and 48 px sizes and the only favicon link in the page head. |
| `apple-touch-icon.png` | Home-screen icon for phones. |
| `starfield.svg` | Small transparent pixel-star tile behind the page, header and footer. It is a design helper, not part of Nico's source art. |

The size pass removed unused derivatives: `banner-480.png`, `banner-1200.png`, `logo-96.png`, `logo-192.png`, `logo-192.webp`, `favicon-32.png` and `favicon-192.png`. The site uses one CSS file (`assets/style.css`), which now holds the retro theme.

## Rebuilding the sizes

Normal site builds do not need Python. To regenerate the files from the source PNGs:

```bash
pip install Pillow
python3 scripts/make-branding.py
npm run build
```

The helper checks that the source images are still 1024×1024 and 1600×520 before it writes anything. It writes only the files the site uses: the four WebP banner sizes, `banner-800.png`, `logo-96.webp`, `apple-touch-icon.png`, `favicon.ico` and `starfield.svg`. See `CHANGELOG.md` for the history.
