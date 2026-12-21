# THE CUSSWORD ENCYCLOPEDIA

A plain static reference wiki for profanity, insults, oaths and slurs across languages, regions and eras. Every entry says what is known, how strong the word is, where it is used, how it is written in its own script, where it came from, what the evidence supports, and where to check it.

The site is generated from one readable JSON file. There is no database, no login, no backend, no framework and no runtime network dependency.

## Live site

- Site: <https://cinnamongold.github.io/cussword-encyclopedia/>
- Repository: <https://github.com/cinnamongold/cussword-encyclopedia>

The `main` branch holds the source (data, scripts, assets and docs). The built site is published from the `gh-pages` branch, and GitHub Pages serves that branch from the repository root. Every link in the site is relative, so it works under the `/cussword-encyclopedia/` subpath.

## Current edition

- **180 entries** in **50 languages** and **13 language families**
- **135 category pages** across **13 slice dimensions**
- **390 unique cited sources**
- **173 documented**, **7 limited**, **0 folklore-only** entries
- **12 slur entries**, each with a plain target-and-harm note
- **21 archaic** entries
- All **10 era buckets** are populated, from Ancient to Contemporary

These counts are generated from the data. Run `node scripts/build.js --check` to print the live figures after any edit.

## What this edition is — and is not

No work can list every profane word ever spoken. Speech is open-ended, most of it is never written down, and the historical record is very uneven across languages. This is a **sourced selection**, not a final census. A word is included only when a dictionary or other reference records it. Nothing is invented.

- **Documented** means the word is recorded in standard dictionaries or scholarly reference works with enough examples to support the description.
- **Limited** means the word is recorded but its history, range, strength or grammar is thinly documented or varies strongly by place.
- **Folklore** is defined for completeness, but no current entry rests only on folklore. Where a popular folk claim surrounds a real word (for example, acronym stories for *fuck*, *shit* or *wop*, or the false etymology of *squaw*), the entry is still labelled Documented and the false story is named in the etymology or evidence note.

The site includes slurs for educational documentation. They are described neutrally: who they target, why they harm, and in what kind of abusive or historical context they appear. The encyclopedia does not endorse them.

## Branding: retro 90s / vaporwave (2026-12-21)

The site now uses the logo and banner made by Nico. Both original PNGs are kept in the repo at `assets/branding/source/logo-source.png` (1024×1024) and `assets/branding/source/banner-source.png` (1600×520). The site never loads them from an outside host.

- The header and footer show the logo. Web favicons (`favicon.ico`, `favicon-32.png`, `favicon-192.png`, `apple-touch-icon.png`) are generated from the same logo.
- The front page uses the banner as its hero. The browser picks a WebP file at 480, 800, 1200 or 1600 px wide to suit the screen; a 480 px WebP is only about 15 KB. PNG fallbacks at 480, 800 and 1200 px are included for older browsers.
- The retro look lives in `assets/retro.css`, loaded after the existing `style.css`. It adds the black starfield, neon cyan-to-magenta colours, extruded display lettering, beveled buttons, dark reading panels and neon category chips. No web fonts, trackers, or outside requests are added.
- The data, page text, search, 13 filter groups, 10 sort modes, counts and relative links are unchanged.

See `CHANGELOG.md` for the short note and `assets/branding/README.md` for the image list and regeneration command.

## Run it

You need Node.js 18 or newer. There are **no dependencies to install**.

```bash
# 1. Validate the data, then generate the static site into dist/
npm run build
#    or: node scripts/build.js

# 2. Open it. Either open dist/index.html directly in a browser,
#    or serve the folder with any static file server:
python3 -m http.server 8000 -d dist
#    then visit http://localhost:8000/
```

Other commands:

```bash
npm run check                 # validate data/entries.json and print counts; writes nothing
node scripts/build.js --check # same as npm run check
```

The build deletes `dist/` first, so pages for removed entries never linger. It copies `assets/` into `dist/assets/` (including the nested branding files, but not the large source PNGs), writes a small `dist/build-info.json` report, and writes an empty `.nojekyll` marker so GitHub Pages serves the files without Jekyll processing.

You can upload the contents of `dist/` to any static host. No server-side code is needed. The site also works when opened from the local filesystem because every link is relative and the Browse index is embedded in `browse.html`.

## Project layout

```text
.
├── data/
│   ├── entries.json        ← the single source of truth (edit this)
│   └── SCHEMA.md           ← field list, controlled values and writing rules
├── scripts/
│   ├── build.js            ← validate, then generate dist/
│   └── lib/
│       ├── common.js       ← validation, categories, related entries, helpers
│       ├── ui.js           ← layout and shared page components
│       ├── pages.js        ← home, Browse, category index, category pages
│       ├── word-page.js    ← one-entry pages
│       └── info-pages.js   ← Method and Sources pages
├── assets/
│   ├── style.css           ← base layout, components and breakpoints
│   ├── retro.css           ← 90s / vaporwave brand layer (colours, type, buttons, hero)
│   ├── browse.js           ← full-text search, faceted filters, sorting, URL sync
│   └── branding/
│       ├── README.md       ← image list and regeneration notes
│       ├── banner-*.webp   ← 480 / 800 / 1200 / 1600 px hero versions
│       ├── banner-*.png    ← 480 / 800 / 1200 px fallbacks
│       ├── logo-*.webp/png ← header and footer logo at 96 / 192 px
│       ├── favicon*        ← icons generated from Nico's logo
│       ├── apple-touch-icon.png
│       ├── starfield.svg   ← small tiling pixel-star pattern
│       └── source/         ← original logo-source.png and banner-source.png
├── scripts/make-branding.py ← optional: rebuild image sizes from the source PNGs
├── dist/                   ← generated static site (open dist/index.html)
├── CHANGELOG.md            ← short project history, including the rebrand
├── package.json
└── README.md
```

## What gets generated

| Page | Count | What it does |
| --- | ---: | --- |
| `dist/index.html` | 1 | Short front page: what the site is, counts, how to browse, six sample entries |
| `dist/browse.html` | 1 | Full-text search, all filters, all sort modes, active filter chips, URL parameters |
| `dist/categories.html` | 1 | Every category value, grouped by dimension, with live counts |
| `dist/categories/<dimension>-<value>.html` | 135 | One slice: description, count, related categories, all matching entries |
| `dist/words/<id>.html` | 180 | One wiki page per word or phrase |
| `dist/method.html` | 1 | Scope, evidence labels, strength scale, type definitions, slur policy, how to add a word |
| `dist/sources.html` | 1 | Every unique source, grouped by title, with links to entries that cite it |
| `dist/build-info.json` | 1 | Machine-readable build summary |
| `dist/.nojekyll` | 1 | Empty marker that tells GitHub Pages to serve the files as-is |

### Ways to slice the corpus

Browse and category pages support all of these dimensions:

| Dimension | Values | Notes |
| --- | --- | --- |
| Language | 50 | Historical stages such as Latin and Old English are separate |
| Language family | 13 | Indo-European, Afro-Asiatic, Sino-Tibetan, Niger-Congo, Austronesian, Austroasiatic, Kra-Dai, Japonic, Koreanic, Turkic, Uralic, Dravidian, Language isolate |
| Region | 12 | Entries can have more than one region |
| Era | 10 | Earliest securely documented period when known; otherwise the modern period of the record |
| Type | 9 | Insult, Sexual, Scatological, Blasphemy, Slur, Oath, Intensifier, Interjection, Anatomical |
| Strength | 5 | 1 Mild to 5 Extreme; context-dependent, explained on every entry |
| Part of speech | 6 | An entry can have more than one |
| Origin type | 7 | Inherited, Borrowed, Derived, Compound, Minced oath, Calque, Unknown / disputed |
| Script | 14 | Headwords are shown in their own script, with romanisation where given |
| Slur | Yes / No | Slurs carry a target-and-harm note |
| Archaic | Yes / No | Historical words, or words no longer in ordinary use |
| Headword length | Short / Medium / Long | 1–4, 5–8, 9+ letters or digits in the headword |
| Evidence | Documented / Limited / Folklore | Shown on every entry and filterable in Browse |

**Browse details**

- Search covers headwords, romanisation, meanings, usage, grammar, etymology, first attestation, examples, translations, evidence notes, related terms and source titles. Multiple words are combined with AND (every word must appear).
- Filters are faceted: option counts show how many entries are available for that value given the other active filters and search. Values inside one group are OR; different groups are AND.
- Sort options: Best match, Headword A–Z, Headword Z–A, Strongest first, Mildest first, Oldest first, Newest first, Language A–Z, Shortest headword first, Longest headword first.
- Active filters are removable chips. "Reset" and "Clear all" clear search and filters.
- The current search, sort and filters are written to the URL, so a Browse view can be bookmarked or linked. Every category page has an "Open in Browse" button that uses the same parameters.
- The mobile filter panel opens with the Filters button; on desktop the panel is always visible.

## How to add a word

1. Open `data/entries.json`. It is a JSON array; each object is one word or phrase.
2. Read `data/SCHEMA.md` for every field and the controlled values.
3. Copy an existing entry as a template and append the new object to the array. Keep the field names exactly as they are.
4. Choose a unique lowercase ASCII `id` (letters, digits and single hyphens). If the same headword already exists in another language, add a language code, for example `merde-fr`, `merda-pt`, `pizda-ru`. The id becomes `words/<id>.html`.
5. Fill in every field. In particular:
   - `sources` needs at least one real, working HTTP(S) URL and a note on what it supports.
   - `first_attested` must be a sourced date or the exact phrase `Not securely dated` (or a plain statement that it is uncertain). Do not guess a date.
   - `etymology` must state uncertainty when the origin is disputed. Do not invent an origin or repeat a folk etymology as fact.
   - `types`, `pos`, `origins`, `regions`, `family`, `era`, `evidence` and `script` must use values from the controlled lists in `data/SCHEMA.md`.
   - Set `slur: true` only for a term that targets a group. Then add `"Slur"` to `types`, fill in `slur_target`, and make the example show abuse or a reported context, never endorsement.
   - Set `archaic: true` for historical-stage words or words no longer in ordinary productive use, and explain in `usage` what replaced it or where it survives.
6. Run `npm run build`. Validation stops the build with a list of problems if a field is missing or a value is outside a controlled list.
7. Open the new page at `dist/words/<id>.html`, or find it in Browse. No other file needs editing: home-page counts, the category index, category pages, related entries, sources, and the Browse index are all regenerated from the JSON.

Copyable empty template:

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

### How related words work

- `related` is a list of terms. If a term matches another entry's headword (ignoring case and diacritics) or its id, the word page links to that entry and shows its language. Terms without an entry are still shown as plain related words. The word itself is never linked to itself. A shared spelling such as `merda` can point to the entries in other languages that use it. Validation rejects a related term that points only back to its own entry, and rejects duplicates.
- Every word page also has an automatically calculated **See also in the encyclopedia** list. It ranks other entries by shared language, family, type, origin, region, era and part of speech. Two slur entries are not recommended to each other just for both being slurs.
- Category pages show **Related categories** based on how many entries two categories share.

### Controlled values at a glance

- **Families:** Indo-European · Afro-Asiatic · Sino-Tibetan · Niger-Congo · Austronesian · Austroasiatic · Kra-Dai · Japonic · Koreanic · Turkic · Uralic · Dravidian · Quechuan · Uto-Aztecan · Na-Dene · Language isolate
- **Regions:** Global · Europe · Middle East & North Africa · South Asia · East Asia · Southeast Asia · Central Asia · Sub-Saharan Africa · North America · South America · Caribbean · Oceania
- **Eras:** Ancient (to 500 CE) · Early medieval (500–1100) · High medieval (1100–1400) · Late medieval (1400–1500) · Early modern (1500–1700) · 18th century (1700–1800) · 19th century (1800–1900) · Early 20th century (1900–1945) · Post-war 20th century (1945–2000) · Contemporary (2000–present)
- **Types:** Insult · Sexual · Scatological · Blasphemy · Slur · Oath · Intensifier · Interjection · Anatomical
- **Parts of speech:** Noun · Verb · Adjective · Adverb · Interjection · Pronoun · Determiner · Particle · Phrase
- **Origin types:** Inherited · Borrowed · Derived · Compound · Minced oath · Calque · Unknown / disputed
- **Evidence:** documented · limited · folklore

Unused values in the controlled lists are allowed by the validator and simply produce no category until an entry uses them. The full script list is in `data/SCHEMA.md`.

## Data rules and limits

- **Dates:** `first_attested` records what sources actually support. For living non-English words whose early history has not been checked, the entry says `Not securely dated`; the era label then uses the period of the record and is not a claim of invention.
- **Strength:** ratings describe usual modern force in the main speech community. They are not universal. Every entry has a `strength_note` for regional, social or register exceptions.
- **Eras:** when a word is inherited from an older stage but the modern form is recent, the era follows the earliest documented use the sources support. Where historical sources are silent, the limitation is stated in the entry.
- **Slurs:** `slur` is reserved for terms that target a group of people. Gendered or sexual insults that do not target a group are described in their usage notes but are not tagged as group slurs. Some terms have contested or reclaimed uses; that does not erase their history or their force as abuse.
- **Folklore:** no entry is currently folklore-only. The label exists so that a claimed word whose only support is a popular story can be included honestly later, or be rejected during review. Popular false etymologies on well-documented words are handled in the entry text.
- **Coverage:** the 13 families here are not all the world's families. Quechuan, Uto-Aztecan, Na-Dene, Mongolic, Trans-New Guinea and many others have no entries yet. Some families and regions have only a handful of entries. The Method page lists the gaps.
- **Sources:** 390 unique references are cited, including Wiktionary, Wikipedia, historical dictionaries, national language academies, corpora, and peer-reviewed articles. Some sites block automated link checkers with 403 or 429 responses; those URLs may still open in a browser. Several dead or looping source links were found and replaced or removed during the final check. Sources are starting points: for any disputed claim, follow the entry's notes and check the cited work.
- **Language of the site:** all descriptions and translations are in English. Headwords and examples are in their original languages and scripts, with romanisation where supplied.

## Design and accessibility notes

- Retro 90s / vaporwave brand layer matched to Nico's art: black space with a tiling pixel-star background, neon cyan, electric blue, violet and magenta accents, extruded block display lettering, beveled gradient buttons and retro category chips. Reading panels are solid dark cards with light text for contrast.
- System fonts only (`Impact`/`Arial Black` display stack and `Trebuchet MS` body stack, with system fallbacks). No external images, web fonts, trackers or scripts.
- Mobile-first responsive layout re-checked at desktop width and at a 375 px content width after the rebrand; no horizontal page overflow. The top navigation scrolls horizontally on small screens. The Browse filter panel collapses behind a Filters button on screens up to 940 px. The browser picks the banner size from the `srcset`: low-density phones can get the 480 px WebP, high-density phones get 800 or 1200 px, and the largest WebP is about 65 KB.
- Clear button labels with inline SVG icons: Browse, Categories, Method, Sources, Filters, Reset, Read entry, Open in Browse, Clear all, previous/next entry.
- Visible counts appear on the home stats, category tiles, category headers, related-category chips, word-page category chips, active filter chips, filter group headers and filter options.
- Semantic landmarks, skip link, visible focus styles, labelled form controls, `aria-current` for navigation, `aria-expanded` for the mobile filter toggle, and live regions for result and active-filter counts.
- Colour is not the only signal: strength has a number and label as well as bars; evidence has a text label and icon; slurs have the word "Slur" as well as the warning colour.
- Reduced-motion preference is respected.

## Known limitations

- The corpus is curated, not exhaustive. There are 180 entries; a request for "every cuss word ever" cannot be met by any finite list.
- Some strength ratings and era placements are best estimates within the stated limits; the notes say why.
- Some examples are constructed to show grammar or register; they are marked "(constructed example)" on the page. Entries for languages with thinner online documentation, especially Zulu, Tamil, Telugu, Basque, and some Arabic and Swahili words, would benefit from review by native speakers or regional specialists.
- The site's page UI is in English only.
- The generated `dist/` folder is the ready-to-view static build. It is published to the `gh-pages` branch (not committed to `main`). Rebuild it after every data or template change.
- No licence has been chosen for the original code or descriptions. The cited sources keep their own terms; check them before reusing substantial text.

## Credits and corrections

The entries are written from the sources cited on each page and listed together on the Sources page. The code, data structure and site text were created for this project. Logo and banner artwork: Nico. To correct a claim, fix the entry in `data/entries.json` and rebuild; if a source link has moved, replace it with a working reference and update the note.
