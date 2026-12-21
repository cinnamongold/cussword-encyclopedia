# Changelog

## 2026-12-21: Plain copy and a much larger corpus

- Rewrote every page, card, button, filter label, sort label, Method page, footer, README and doc in plain active English. Removed em dashes from the site, scripts, data and docs.
- Rewrote the home card called "What this is, and what it is not" into "What is in this list", with copy that no longer uses "sourced selection" or other stock phrasing.
- Added `data/lexicon/` with one JSON file per language and a new `scripts/expand.js` pipeline. It reads `data/languages.json`, fetches Wiktionary tag lists from Kaikki.org, caches pages in `.cache/kaikki/`, and writes entries with a real citation for each word.
- Added 67 bulk language files with 14,889 entries, which brings the site to 15,069 entries in 79 languages and 16 language families. Reviewed entries stay in `data/entries.json` and are not overwritten.
- Bulk entries use the exact notice "Some information unavailable" for missing history, date, region, strength and example fields. Their strength is unrated (`null`). Slur entries get a neutral harm note and a missing-target notice.
- New controlled values: language families Mongolic, Kartvelian and Constructed; region Not recorded; era Not dated; types Vulgar, Offensive and Taboo; more parts of speech and scripts.
- New paging: Browse shows 48 results at a time from a separate `assets/browse-data.js` file, category pages hold 80 entries per file, and Sources holds 150 per file. Category pages use lighter row markup and word pages use a compact See also list so the larger site stays smaller.
- README counts now update from the build between `stats` markers.

## 2026-12-21: Published on GitHub Pages

- Published the source on `main` and the built site on `gh-pages` at <https://github.com/cinnamongold/cussword-encyclopedia>.
- GitHub Pages serves the site from the `gh-pages` branch at <https://cinnamongold.github.io/cussword-encyclopedia/>. All links and assets are relative, so the site works under the `/cussword-encyclopedia/` path.
- Added `dist/.nojekyll` to the build so Pages serves the generated files as-is, and added live-site notes to `README.md`.

## 2026-12-21: Retro 90s / vaporwave rebrand

- Saved Nico's logo (`logo-source.png`, 1024×1024) and banner (`banner-source.png`, 1600×520) under `assets/branding/source/`. Both stay in the repo and the site loads only local copies.
- Added WebP banner sizes (480, 800, 1200 and 1600 px wide) with PNG fallbacks (480, 800 and 1200 px). Small screens get a 480 px WebP option; high-density phones get 800 or 1200 px. The largest WebP is about 65 KB.
- Added WebP and PNG logo sizes for the header and footer, and made `favicon.ico`, `favicon-32.png`, `favicon-192.png` and `apple-touch-icon.png` from the logo.
- Added `assets/retro.css`: black space background with a tiling pixel-star pattern, neon cyan-to-magenta palette, extruded display lettering, beveled gradient buttons, neon badges and category chips, and dark high-contrast reading panels.
- Rebuilt the front-page hero around the banner. The banner is the page `h1` image with descriptive alternative text; the short explanation, buttons and site stats sit below it.
- Added a small local `starfield.svg` tile and an optional `scripts/make-branding.py` helper that makes the image sizes again. The normal site build still needs only Node.js and no dependencies.
- Updated the build to copy nested asset folders and leave the large source PNGs out of `dist/`.
- Re-checked the site at desktop width and at 375 px width, then re-ran the search, filter, sort, internal-link and data checks. The site had 180 entries, 50 languages, 13 filter groups, 10 sort modes and 135 category pages at that point.
