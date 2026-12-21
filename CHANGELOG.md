# Changelog

## 2026-12-21: Lazy Browse chunks, a 30,067-entry corpus and reviewed dialect entries

- Split Browse data into lazy files. `assets/browse-index.js` holds the slim index of every entry (2.27 MB raw, 404 KB gzip). `assets/browse-chunks/<language>.js` holds the display fields for one language (97 files, 3.3 MB raw). `assets/browse-search/<family>.js` holds the search text for one language family (28 files, 16.9 MB raw, 1.16 MB gzip in total). Browse loads the index first, then only the display chunks for the languages on the visible page. Focus on the search box starts loading the search chunks, and search waits for all of them so it covers every entry.
- Old `assets/browse-data.js` is no longer written. README layout, file table and page-weight notes now describe the chunk files.
- Measured on the throttled phone profile: 390x844, 4x CPU slowdown, 1.6 Mbps download, 150 ms latency, cache disabled. Before chunking (15,069 entries): load event about 7.4 s, cards about 8.2 s, 1,231,994 bytes transferred on first load, first search 842 ms. After chunking (30,067 entries): load event 5,755 ms, cards 6,573 ms, 855,677 bytes on first load, index chunk 403,937 bytes, 15 display chunks, 0 search chunks. First search for `cocksucker` took 7,810 ms while 28 search chunks loaded and found 45 results. Total transfer after that search was 2,162,530 bytes.
- Re-ran expansion with the `derogatory` tag and four more configured languages (Serbo-Croatian, Slovene, Sanskrit, Bashkir). The corpus is now 30,067 entries in 97 languages and 28 language families, with 30,335 sources. Bulk entries: 29,848 in 71 language files. Missing-info entries: 29,876. Slur entries: 1,593. Unrated entries: 29,865.
- Added nine language families to the controlled list and the corpus: Mayan, Tupian, Aymaran, Siouan, Algonquian, Iroquoian, Eskimo-Aleut, Nilo-Saharan and Pama-Nyungan. Populated Quechuan, Uto-Aztecan and Na-Dene. All 28 families now have at least one entry.
- Added or promoted 39 reviewed entries, bringing `data/entries.json` to 219. Sixteen promoted bulk entries keep their original IDs and URLs. Twenty-three new entries cover regional and dialect forms: feck and eejit (Irish English), galah (Australian English), güey (Mexican Spanish), 屌你老母 (Cantonese), あほ (Kansai Japanese), ابن الشرموطة (Egyptian Arabic), ابن القحبة (Levantine Arabic), raka and ullu (Quechua), cuitlatl and tzopīlōcuitlatl (Nahuatl), chąąʼ (Navajo), tembo (Guaraní), jamarara (Aymara), joykep and box-it (Yucatec Maya), šą (Lakota), takay (Plains Cree), ᎠᏍᎦᏏᏘ (Cherokee), qanerluni (Alutiiq), kuna (Warlpiri) and ther meru (Dholuo).
- Filled cited details such as region, strength, era, etymology and examples where sources state them. Kept "Some information unavailable" where a source is silent, and added the checked URLs to `data/verification.md`.
- Removed inline SVG icons from the fact list on word pages to save about 4.5 KB per page. The built site is 801.7 MiB (840,649,024 bytes), under the GitHub Pages 1 GB limit.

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
