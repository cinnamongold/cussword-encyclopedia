# Changelog

## 2026-12-21: Signal-based bulk ratings, sourced facts and 2,000 new entries

- Replaced the coarse tag mapping for 29,836 bulk entries with estimates built from every signal the cited Wiktionary entry gives: sense labels and wording, regions, part of speech, sense count, slur flag, compound or phrase status and examples. A strong sense sets a floor and gets a note when it is much stronger than general use. All 202 cited-source ratings stay unchanged.
- Filled bulk entries from the same cited Wiktionary pages through the cached Kaikki JSONL extract: 7,412 gained a date, 4,672 a region, 10,186 an example, 15,996 a short etymology and 1,066 of 1,579 slur entries a stated target. Entries whose source is silent keep the exact "Some information unavailable" notice.
- Added 2,000 cited entries: 1,204 core-tag entries across 100 added languages, plus 796 slang, informal or colloquial entries whose cited definition carries the profanity or insult signal. The corpus is now 32,100 entries in 194 languages and 30 language families, with 31,898 estimated ratings and 202 from cited sources.
- Built site size is now 424.9 MiB (445,574,243 bytes), below the 700 MiB stop point.

## 2026-12-21: Ratings for every entry, Browse filter links and plainer copy

- Every one of the 30,100 entries now has a strength rating from 1 to 5. Of those, 202 come from cited sources and 29,898 are marked Estimated. Bulk entries take their number from Wiktionary tags, and each strength note says so.
- Added `scripts/lib/ratings.js` with the standard scale and six smaller scales: word-part, expression, character, name, gesture and Japanese. Each word page shows the scale name beside its rating, and the Method page explains the scales in plain sentences.
- Replaced the pre-rendered category pages with Browse filter links. The 224 category tiles, word page chips and facts all open `browse.html?<field>=<value>`. Old `categories/<id>.html` and paginated `-pN.html` URLs stay as tiny redirect shells that forward to the matching Browse filter.
- Rewrote the home intro, Browse notes, word-page notes, Method and Sources pages, README, schema, fact-check doc, branding README and all 264 reviewed entry notes. The home intro is two sentences. The footer is one line. The mission cards, "How we work" footer block, static-site line, long Method tables and other filler are gone.
- Added `scripts/check-copy.js`. Both `npm run check` and `npm run build` now reject an em dash and flag any sentence opening with a dummy "It is" or "This is". The kept flagged list is empty.
- Built site size is now 384.0 MiB (402,603,593 bytes). The build still warns above 850 MiB and stops above 900 MiB.

## 2026-12-21: 30,100 entries, smaller pages and faster search

- Cut the built site from 840,649,024 bytes (801.7 MiB) to 631,655,179 bytes (602.4 MiB) while the corpus grew from 30,067 to 30,100 entries.
- Merged the retro stylesheet into `assets/style.css`, trimmed repeated markup and removed unused branding files. Pages use one logo, one banner fallback, a favicon and an apple-touch icon.
- Split search into 235 language chunks of 180 entries or fewer, with 64 trigram index buckets. A query loads only the buckets and chunks it needs, and a search result already carries the definition, first usage sentence and romanization.
- Added 45 reviewed entries for smaller language families and dialect forms, and promoted 12 matching bulk entries. The corpus reached 30,100 entries in 98 languages and 28 language families, with 30,371 sources, 1,593 slur entries and 21 archaic entries.
- Added the built-size guard and the plan to move category lists into Browse before adding more entries.

## Earlier passes

- Built the bulk corpus of 29,836 entries in 71 language files from Kaikki.org extracts of Wiktionary, keeping reviewed entries in `data/entries.json` on top.
- Added the retro 90s / vaporwave look with Nico's logo and banner, one shared stylesheet and system fonts.
- Published the source on `main` and the built site on `gh-pages` at <https://cinnamongold.github.io/cussword-encyclopedia/>. The build writes `dist/.nojekyll` so Pages serves the files as they are.
