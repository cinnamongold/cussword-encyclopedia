# Changelog

## 2026-12-21 — Published on GitHub Pages

- Published the source on `main` and the built site on `gh-pages` at <https://github.com/cinnamongold/cussword-encyclopedia>.
- GitHub Pages serves the site from the `gh-pages` branch at <https://cinnamongold.github.io/cussword-encyclopedia/>. All links and assets are relative, so the site works under the `/cussword-encyclopedia/` subpath.
- Added `dist/.nojekyll` to the build so Pages serves the generated files as-is, and added live-site notes to `README.md`.

## 2026-12-21 — Retro 90s / vaporwave rebrand

- Saved Nico's logo (`logo-source.png`, 1024×1024) and banner (`banner-source.png`, 1600×520) under `assets/branding/source/`. Both are kept in the repo and the site loads only local copies.
- Added responsive WebP banner sizes (480, 800, 1200 and 1600 px wide) with PNG fallbacks (480, 800 and 1200 px). Small screens have a 480 px WebP option; high-density phones get 800 or 1200 px. The largest WebP is about 65 KB.
- Added WebP and PNG logo sizes for the header and footer, and generated `favicon.ico`, `favicon-32.png`, `favicon-192.png` and `apple-touch-icon.png` from the logo.
- Added `assets/retro.css`: black space background with a tiling pixel-star pattern, neon cyan-to-magenta palette, extruded italic display lettering, beveled gradient buttons, neon badges and category chips, and dark high-contrast reading panels.
- Rebuilt the front-page hero around the banner. The banner is the page `h1` image with descriptive alternative text; the short explanation, buttons and edition stats sit below it.
- Added a small local `starfield.svg` tile and an optional `scripts/make-branding.py` helper that regenerates the image sizes. The normal site build still needs only Node.js and no dependencies.
- Updated the build to copy nested asset folders while leaving the large source PNGs out of `dist/`.
- Re-checked the site at desktop width and at a 375 px content width, then re-ran the search, filter, sort, internal-link and data checks. All 180 entries, 50 languages, 13 filter groups, 10 sort modes and 135 category pages are unchanged.
