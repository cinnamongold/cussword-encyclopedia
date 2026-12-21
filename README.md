# THE CUSSWORD ENCYCLOPEDIA

A static reference wiki for profanity, insults, oaths, slurs and vulgar phrases across languages. Every entry has a source. Where a fact is missing, the page says **"Some information unavailable"** instead of guessing.

The site is plain HTML, CSS and JavaScript built from JSON files. There is no database, no login, no backend, no framework and no third-party request at runtime.

## Live site

- Site: <https://cinnamongold.github.io/cussword-encyclopedia/>
- Repository: <https://github.com/cinnamongold/cussword-encyclopedia>

The `main` branch holds the source: data, scripts, assets and docs. The built site is published from the `gh-pages` branch, and GitHub Pages serves that branch from its root. Every link is relative, so the site works under the `/cussword-encyclopedia/` path.

## Current corpus

<!-- stats:start -->
- **30100 entries** in **98 languages** and **28 language families**
- **225 categories** across **13 filter fields**
- **30371 sources**
- **202 documented**, **29898 limited**, **0 folklore**
- **1593 slur entries**, each with a target and harm note
- **21 archaic entries**
- **29909 entries** with at least one "Some information unavailable" field
- **29898 entries** with no strength rating yet
<!-- stats:end -->

The counts come from the data. Run `npm run check` to print them without building.

## What is on the site

- A **word page** for every entry, with meaning, usage, strength, date, region, grammar, sources and links to nearby entries.
- **Browse** with full-text search, 13 filter groups, 10 sort modes and paging at 48 results per page.
- **Categories** for every filter value. Large categories split into pages of 80 entries.
- A **Method** page that explains the evidence labels, the strength scale, the limits and how to add words.
- A **Sources** page that lists every cited reference and links to the entries that use it. It splits into pages of 150 sources when needed.

### Evidence labels and missing facts

- **Documented** means standard dictionaries or scholarly references record the word and give enough detail to describe it.
- **Limited** means a dictionary records the word, but history, region, strength or examples are thin or not researched yet.
- **Folklore** means a popular claim that reliable sources do not support.
- **Some information unavailable** is the exact notice on any field we have not researched yet. It is not a guess and not a placeholder for a made-up fact.

Reviewed entries live in `data/entries.json`. Bulk entries live in `data/lexicon/<language-code>.json`. The build reads both and treats every entry the same way.

### Bulk entries

`npm run expand` builds the language files from [Kaikki.org](https://kaikki.org/dictionary/), which publishes structured extracts of English Wiktionary. It reads the sense tags listed in `data/languages.json` (currently `vulgar`, `offensive`, `slur` and `taboo`), merges senses for each headword, and cites the Wiktionary page for that word.

Bulk entries are marked `limited` because only the dictionary tag and definition are checked. They show **"Some information unavailable"** for etymology, first date, period, region, area, strength, strength notes and example sentences. Their strength is `null`, shown as unrated. Slur entries get a harm note and start with the notice above because the source does not state a specific target group.

Reviewed entries that already cover a word are not overwritten. The expand script skips any bulk word whose language and headword match a reviewed entry.

## Branding: retro 90s / vaporwave

The site uses the logo and banner made by Nico. Both source PNGs stay in the repo at `assets/branding/source/logo-source.png` (1024×1024) and `assets/branding/source/banner-source.png` (1600×520). The site only loads local copies.

- The header and footer show the logo from `logo-96.webp`. `favicon.ico` and `apple-touch-icon.png` come from the same logo.
- The home page hero uses the banner. Browsers pick a WebP image at 480, 800, 1200 or 1600 px wide. Browsers without WebP get the single `banner-800.png` fallback.
- Every page shares one CSS file, `assets/style.css`. It holds the layout, components and the retro theme: black starfield, neon cyan-to-magenta palette, extruded display lettering, beveled buttons, chips and dark reading panels. The old `assets/retro.css` file is gone, so there is no second stylesheet request.
- Unused image derivatives were removed: `banner-480.png`, `banner-1200.png`, `logo-96.png`, `logo-192.png`, `logo-192.webp`, `favicon-32.png` and `favicon-192.png`.
- No web fonts, trackers or outside requests are added.

See `assets/branding/README.md` for the image list and the rebuild command.

## Run it

You need Node.js 18 or newer. There are **no dependencies to install**.

```bash
# Validate the data and build dist/
npm run build

# Validate only and print counts
npm run check

# Open the built site, either directly in a browser
# or with any static file server:
python3 -m http.server 8000 -d dist
# then visit http://localhost:8000/
```

The build deletes `dist/` first, so removed entries cannot leave stale pages behind. It copies `assets/` into `dist/assets/`, writes the Browse index and lazy chunks under `dist/assets/`, writes `dist/build-info.json` and an empty `.nojekyll` file, and updates the count block near the top of this README.

The site works from the local filesystem too, because every link is relative.

## Expansion commands

```bash
npm run expand                         # rebuild every language from cached pages
node scripts/expand.js --refresh       # download every source page again
node scripts/expand.js --only=en,fr    # rebuild only chosen language codes
node scripts/expand.js --list          # show configured languages and tags
```

Source pages are cached in `.cache/kaikki/` (ignored by git). Writes one file per language into `data/lexicon/` plus `data/lexicon-summary.json`. To add a language, add an object to `data/languages.json` with its Kaikki dictionary name, display name, code, family, branch, script and Wiktionary section. The `tags` array currently includes `vulgar`, `offensive`, `slur`, `taboo` and `derogatory`. Change that array to widen or narrow the bulk pass. Reviewed entries in `data/entries.json` take priority: when a reviewed entry has the same language and headword, the bulk pass skips the duplicate.

## Project layout

```text
.
├── data/
│   ├── entries.json          reviewed entries (one JSON array)
│   ├── languages.json        bulk expansion settings per language and tag list
│   ├── lexicon/              generated per-language bulk files (e.g. en.json)
│   ├── lexicon-summary.json  generated counts and source pages per language
│   ├── verification.md       sample fact checks against cited pages
│   └── SCHEMA.md             fields, controlled values and writing rules
├── scripts/
│   ├── build.js              validate, render pages, sync README counts
│   ├── expand.js             fetch Kaikki tag pages, write data/lexicon/
│   ├── make-branding.py      optional: rebuild image sizes from source PNGs
│   └── lib/
│       ├── common.js         validation, categories, related entries, helpers
│       ├── ui.js             layout and shared components
│       ├── pages.js          home, Browse, category index and pages
│       ├── word-page.js      word pages
│       └── info-pages.js     Method and Sources pages
├── assets/
│   ├── style.css             shared layout, components, retro theme and breakpoints
│   ├── browse.js             search, filters, sorting, paging
│   └── branding/             logos, banners, favicons, source PNGs
├── dist/                     built site (not committed to main)
├── CHANGELOG.md
├── package.json
└── README.md
```

## What gets generated

| File | What it holds |
| --- | --- |
| `dist/index.html` | Front page: short intro, live counts, sample entries, links |
| `dist/browse.html` | Search, filters and sort controls. Entry metadata loads from `dist/assets/browse-index.js`. Word cards load per language from `dist/assets/browse-chunks/`. Search matches a small trigram index first, then loads only the search chunks for the query. The page shows 48 results at a time |
| `dist/categories.html` | Every category value grouped by filter field |
| `dist/categories/<id>.html`, `<id>-p2.html`, ... | One category value, 80 entries per page |
| `dist/words/<id>.html` | One page per word or phrase |
| `dist/method.html` | Scope, labels, strength scale, type definitions, slur policy, expansion steps |
| `dist/sources.html`, `dist/sources-p2.html`, ... | Every cited source, 150 per page |
| `dist/assets/browse-index.js` | Slim index of every entry for filtering, sorting and counts |
| `dist/assets/browse-chunks/<language>.js` | Display fields for entries in one language, loaded when that language appears on the visible page |
| `dist/assets/browse-search/<chunk-id>.js` | Search text split by language into 235 chunks of 180 entries or fewer. Loaded only when the trigram index says a chunk can match every query token |
| `dist/assets/browse-search-index/<bucket>.js` | 64 sharded trigram index buckets. Each maps 3-letter grams to search chunk ids. Loaded only for the grams in the query |
| `dist/build-info.json` | Machine-readable build report |
| `dist/.nojekyll` | Tells GitHub Pages to serve files without Jekyll |

### Filter groups and sort modes

Browse uses 13 filter groups: language, language family, region, era, type, strength, part of speech, origin type, script, slur (yes/no), archaic (yes/no), headword length and evidence. Entries with no strength rating are grouped under **Not rated**. Entries with no recorded date use **Date not recorded** and sit in the era group's "Not dated" value.

Ten sort modes: Best match, Headword A to Z, Headword Z to A, Strongest first, Mildest first, Oldest first, Newest first, Language A to Z, Shortest headword first and Longest headword first.

Search covers headwords, romanization, meanings, usage, grammar, etymology, first attestation, examples, translations, evidence notes, related terms and source titles. Multiple words combine with AND. Filters within one group combine with OR; different groups combine with AND. The URL stores search, sort and filters, so a Browse view can be linked or bookmarked.

### How search loads data

Search does not load every search chunk on a normal query. The build writes 64 trigram index buckets that map every 3-letter gram to the search chunks that contain it. For a query with tokens of 3 letters or more, Browse loads only the buckets for the query's grams, intersects the candidate chunk ids for every token, and then fetches only those chunks. A query with a token shorter than 3 letters falls back to loading all search chunks because a 1 or 2 letter gram cannot be narrowed. Search rows carry the literal, the first usage sentence and the romanization, so search results do not need a second display-chunk request. The search box waits 500 ms after typing (800 ms while a token is shorter than 3 letters), and Enter runs the search at once. Focus or tap on a box that already holds a query re-primes that query. On the test query `cocksucker`, Browse loaded 8 of the 64 trigram buckets and 37 of the 235 search chunks, and made 0 extra display-chunk requests.

## Size budget and scaling plan

Built size before this pass: **840,649,024 bytes (801.7 MiB)** for 30,067 entries. Built size after this pass: **631,655,179 bytes (602.4 MiB)** for 30,100 entries. The pass cut 208,993,845 bytes (199.3 MiB, 24.9%) while adding 33 net entries.

Where the 602.4 MiB goes:

| Part | Size | Notes |
| --- | --- | --- |
| Word pages | 370.2 MiB | 30,100 files, about 12.9 KB each |
| Category pages | 198.5 MiB | 5,122 files, about 6.6 KB per entry across the 13 filter fields |
| Assets | 21.4 MiB | Share of the build: 2.2 MiB index, 3.2 MiB display chunks, 13.3 MiB search chunks, 2.3 MiB trigram buckets, 78 KB CSS, 36 KB Browse script |
| Root pages and sources | 12.2 MiB | Home, Browse, categories index, Method, 203 source pages and `build-info.json` |

The build now enforces a size guard. `scripts/build.js` reads the total size of `dist/` and warns above 850 MiB. Above 900 MiB it stops with exit code 1 after writing `dist/build-info.json`, so an over-limit build fails and must not be published. `build-info.json` records both `totalBytes` and `sizeLimitBytes` (943,718,400 bytes, 900 MiB).

Plan for the next tens of thousands of entries, in order:

1. **Replace pre-rendered category HTML before the next bulk growth.** Category pages are 198.5 MiB today because every entry is rendered into every filter value it belongs to. That adds about 6.6 KB per entry. Before adding more than about 5,000 entries, generate one small page per category that loads only the visible page of compact shared rows, or link category values to Browse filter URLs. This removes up to 198.5 MiB at the current count and removes the fastest-growing cost. A category shell should carry only the category name, counts and links, not the full row list.
2. **Use the room that opens.** After the category change the 30,100-entry build would be about 404 MiB. Word pages cost 12.9 KB each, and assets plus root pages cost about 34 MiB and grow slowly. At the current word-page cost, 60,000 entries fit at about 805 MiB, so the next 30,000 entries are safe without touching word pages.
3. **Trim word pages before going past 60,000 entries.** Move the repeated See also cards, category chips and source rows to shared compact data loaded on demand, or use shorter shared markup, and bring word pages from about 12.9 KB to about 8 KB each. At that cost, about 90,000 entries fit near 800 MiB, still under the 900 MiB guard.
4. **Add data in small batches.** Expand or review about 2,000 entries at a time, run `npm run build`, check `totalBytes` in `dist/build-info.json`, and stop at the 850 MiB warning. Keep the 180-entry search chunks and 64 trigram buckets so first-search bytes depend on the query, not on total corpus size. Keep Sources split at 150 per page. Do not add new per-entry category HTML.
5. **If more room is needed after 90,000 entries,** load word-page source lists and See also links from shared per-language chunks instead of repeating them in every HTML file, and raise `CATEGORY_PAGE_SIZE` if any category HTML remains. Check the guard after every batch.

## How to add a reviewed word

1. Open `data/entries.json`. It is a JSON array; each object is one word or phrase.
2. Read `data/SCHEMA.md` for every field and the controlled values.
3. Copy a nearby entry as a template and append the new object. Keep the field names exact.
4. Pick a unique lowercase ASCII `id` (letters, digits and single hyphens). If two languages share a headword, add the language code, for example `merde-fr`, `merda-pt`, `pizda-ru`. The id becomes `words/<id>.html`.
5. Fill every field. Rules that matter most:
   - `sources` needs at least one real HTTP(S) URL and a note on what it supports.
   - `first_attested` takes a sourced date or a plain statement that the date is uncertain. Never guess.
   - `etymology` states uncertainty when the origin is disputed. Never repeat a folk story as fact.
   - Use only values from the controlled lists in `data/SCHEMA.md`.
   - Set `slur: true` only for a term that targets a group. Add `"Slur"` to `types`, fill in `slur_target` with who it targets and why it harms, and show abuse or a reported context in the example, never endorsement.
   - Set `archaic: true` for historical-stage words or words no longer in ordinary use, and explain in `usage` what replaced it or where it survives.
   - If a fact is missing, write exactly `Some information unavailable` or `null` for strength. Do not invent it.
6. Run `npm run check`, then `npm run build`.
7. Open `dist/words/<id>.html` or find the entry in Browse. Counts, category pages, related entries, sources and Browse data are regenerated from the data.

Copyable template:

```json
{
  "id": "example-fr",
  "headword": "exemple",
  "romanization": "",
  "script": "Latin",
  "language": "French",
  "family": "Indo-European",
  "branch": "Romance",
  "regions": ["Europe"],
  "area": "France and French-speaking communities",
  "era": "Contemporary (2000–present)",
  "period": "In current use; not securely dated here",
  "literal": "…",
  "types": ["Insult"],
  "strength": 3,
  "strength_note": "…",
  "usage": "…",
  "grammar": "…",
  "etymology": "…",
  "first_attested": "Not securely dated; …",
  "pos": ["Noun"],
  "origins": ["Inherited"],
  "evidence": "documented",
  "evidence_note": "…",
  "slur": false,
  "slur_target": "",
  "archaic": false,
  "related": ["word-one", "word-two"],
  "example": "…",
  "example_romanization": "",
  "example_translation": "…",
  "sources": [
    {"title": "Source title", "url": "https://example.org/reference", "note": "What this source supports."}
  ]
}
```

### Related words and see-also

- `related` lists terms. If a term matches another entry's headword (ignoring case and accents) or its id, the word page links to that entry and shows its language. Terms with no entry still appear as plain text. Validation rejects duplicates and a term that only points back to the same entry.
- Every word page has a **See also** list built at build time. It ranks a small pool of other entries by shared language, family, type, origin, region, era and part of speech. Two slur entries are not linked just because both are slurs.
- Category pages show related categories based on how many entries two categories share.

## Data rules and limits

- **Dates:** reviewed entries record a date only when sources support it. Otherwise the entry says the date is not secure or shows the missing notice. Bulk entries use the era value `Not dated`, shown as **Date not recorded**, and a missing notice for the period.
- **Strength:** ratings describe usual modern force in the main speech community. Bulk entries have no rating (`null`) and show the missing notice.
- **Slurs:** `slur` is reserved for terms that target a group of people. Slurs stay in the corpus with a neutral note on who they target and why they harm. Gendered or sexual insults that do not target a group stay in the corpus as ordinary insults or vulgar terms.
- **Missing facts:** bulk entries are honest about what a dictionary tag index gives: a headword, part of speech, definition and tag. Etymology, first use, region, strength and examples are marked **Some information unavailable**. A later review pass can fill them in with better sources.
- **Coverage:** the tags and languages in `data/languages.json` set the current reach. Many dictionary entries tagged `derogatory` are not pulled in yet. Several families and regions have few or no entries. The Method page lists gaps.
- **Sources:** every entry cites at least one URL. Bulk entries cite the Wiktionary page for the word. The Sources page lists unique references and links back to entries that use them.
- **Site language:** descriptions and translations are in English. Headwords and examples stay in their original language and script.

## Design and accessibility notes

- Retro 90s / vaporwave look: black space with a tiling pixel-star background, neon cyan, blue, violet and magenta accents, block display lettering, beveled buttons and dark high-contrast reading panels.
- System fonts only. No external images, web fonts, trackers or scripts.
- Responsive layout, checked at desktop width and at 375 px with no horizontal overflow. The top navigation scrolls sideways on small screens. The Browse filter panel collapses behind a Filters button on narrow screens.
- Page weight: every page uses one shared CSS file and no inline SVG icons. Browse loads a slim index of every entry first, then per-language display chunks for the visible page and only the search chunks a query needs. Filters, all 10 sorts, search and the pager cover every entry. Category pages split at 80 entries per file; Sources splits at 150 per file. Word pages stay static HTML. There are no duplicate per-page style blocks and no unused branding files in `dist/`.
- Buttons use plain text labels and CSS shapes instead of inline SVG icons, which removes repeated markup from every page. Counts appear on home stats, category tiles, category headers, related-category chips, word-page chips, active filter chips, filter groups and filter options.
- Semantic landmarks, skip link, visible focus styles, labelled controls, `aria-current` for navigation, `aria-expanded` for the filter toggle and live regions for result counts.
- Colour is not the only signal: strength has a number and label as well as bars, evidence has text and an icon, slurs carry the word "Slur" and a harm note.
- Reduced-motion preference is respected.

## Known limitations

- The corpus is large but not a census. Spoken language changes faster than dictionaries record it, and many languages have little written source material. Missing facts stay marked, and nothing is guessed.
- Bulk entries come from dictionary tags only. Their strength is unrated, their dates and regions are not recorded, and their examples are missing.
- Some reviewed strength ratings and era placements are estimates within the stated limits; the notes say why. Some reviewed examples are constructed to show grammar or register and are marked "(constructed example)".
- Entries for languages with thin online documentation would benefit from review by native speakers or regional specialists.
- The site UI is in English only.
- `dist/` is generated and published from the `gh-pages` branch. It is not committed to `main`. Rebuild after every data, template or script change.
- No licence has been chosen for the original code or descriptions. Cited sources keep their own terms.

## Credits and corrections

Entries are written from the cited sources listed on each page and on the Sources page. The code, data structure and site text were written for this project. Logo and banner artwork: Nico. To correct a claim, edit the entry in `data/entries.json` or the language config, rebuild and check the source note. If a link has moved, replace it with a working reference.
