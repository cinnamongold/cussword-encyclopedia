# THE CUSSWORD ENCYCLOPEDIA

A sourced list of swear words, insults, oaths and slurs from many languages and eras. Missing facts show **"Some information unavailable"** instead of a guess.

- Live site: <https://cinnamongold.github.io/cussword-encyclopedia/>
- Repository: <https://github.com/cinnamongold/cussword-encyclopedia>

The `main` branch holds the source.

## Current corpus

<!-- stats:start -->
- **32100 entries** in **194 languages** and **30 language families**
- **331 filter values** across **13 filter fields**
- **32371 sources**
- **202 documented**, **31898 limited**, **0 folklore**
- **1652 slur entries**, each with a target and harm note
- **545 archaic entries**
- **31023 entries** with at least one "Some information unavailable" field
- **32100 entries rated**: **31898 estimated** and **202 from cited sources**
<!-- stats:end -->

Counts come from the data. Run `npm run check` to print them without building.

## What the site has

- A word page for every entry, with meaning, usage, strength, date, region, grammar, an example and sources.
- **Browse** with full-text search, 13 filter groups, 10 sort modes and 48 results per page.
- **Categories**: an index of 224 filter values across 13 fields. Each value links to Browse with that filter set. Old `categories/<id>.html` URLs are kept as small redirect shells.
- **Method**: what the evidence labels mean, how ratings and scales are set, and how to add a word.
- **Sources**: every cited reference, grouped by title, with links to the entries that use it.

### Ratings

Every entry has a strength rating from 1 to 5, shown on its page and used by the Strength filter and sort. Most entries use the standard scale (Mild, Moderate, Strong, Severe, Extreme).

Six smaller scales cover entries that don't work like an ordinary word:

- **Word-part scale** for roots, prefixes and suffixes, rated by the force they add to another word.
- **Expression scale** for compounds, phrases and proverbs, rated as a whole.
- **Character scale** for letters, characters and symbols.
- **Name scale** for proper names and nicknames.
- **Gesture scale** for gesture names.
- **Japanese scale**, tied to Japanese speech and broadcast standards.

The scale name sits beside the rating on each word page. Of the 32,100 entries, 202 ratings come from cited sources and 31,898 are marked **Estimated**. Bulk estimates come from every signal the cited Wiktionary entry gives, including sense labels and wording, regions, part of speech, sense count and examples. Each entry names the signals in its strength note.

### Evidence labels

- **Documented**: dictionaries or scholarly references record the word and give enough detail to describe it.
- **Limited**: a source records the word, but history, region, strength or grammar is thin.
- **Folklore**: a popular claim about a real word that reliable sources don't support.
- **Some information unavailable**: a field nobody has researched yet. Entries use this exact wording instead of a guess.

### Slurs

A slur attacks a group of people. Each slur page names the target and explains the harm. Examples show abuse or a reported use. The guesswork is left out: bulk slur notes repeat the first definition from Wiktionary and mark the target missing when the source doesn't name one.

## Run it

Node.js 18 or newer. There are no dependencies to install.

```bash
npm run check    # validate data and copy, print counts
npm run build    # validate, then write dist/
npm run expand   # rebuild bulk lexicon files from cached Kaikki pages
```

To view the built site, open `dist/index.html` or serve the folder:

```bash
python3 -m http.server 8000 -d dist
```

`npm run check` and both entry points run the copy check: an em dash fails the build, and any sentence that opens with a dummy "It is" or "This is" is flagged. A flagged line can only pass if it is listed with a reason in `scripts/check-copy.js`; the current kept list is empty.

`npm run build` cleans `dist/` first, writes the site, updates the count block in this README and writes `dist/build-info.json`. The current build is 384.0 MiB (402,603,593 bytes). The build warns above 850 MiB and stops above 900 MiB.

## Add a word

Reviewed entries live in `data/entries.json`. Bulk entries live in `data/lexicon/`, one file per language. Read `data/SCHEMA.md` for every field, controlled value and writing rule.

1. Append a reviewed entry to `data/entries.json` with a unique lowercase `id`. If two languages share a headword, add a language code such as `merde-fr` or `merda-pt`.
2. Give it a `strength` from 1 to 5, a `strength_system`, a `strength_estimated` true or false value, and a `strength_note` that says how the rating was set. Mark inferred ratings estimated.
3. Fill every field. Cite at least one working source URL. Use `Some information unavailable` when a fact is missing and never invent a word, meaning, date, etymology or count.
4. Run `npm run check`, then `npm run build`.

For bulk additions, edit `data/languages.json` (language list or tags) and run `npm run expand`. The script reads cached Kaikki pages from `.cache/kaikki/` unless you pass `--refresh`, then writes the lexicon files. Reviewed entries win: the expand script skips a bulk headword when the same language and headword exist in `data/entries.json`. Next, `node scripts/fetch-kaikki.js` caches the cited Kaikki JSONL pages and `node scripts/enrich.js` rebuilds estimates, dates, regions, examples, etymologies and slur target notes from those pages.

```bash
node scripts/expand.js --only=en,fr
node scripts/expand.js --list
```

Don't edit `data/lexicon/` by hand. Change the config or the script and rerun the expansion.

## Project layout

```text
data/
  entries.json          reviewed entries
  languages.json        bulk expansion settings and tag list
  lexicon/              generated bulk entries by language
  lexicon-summary.json  generated counts per language
  SCHEMA.md             fields, controlled values and writing rules
  verification.md       sample fact checks
scripts/
  build.js              validate, render pages, update README counts
  check-copy.js         reject em dashes and flag stiff sentence starts
  expand.js             read Kaikki pages, write data/lexicon/
  lib/
    common.js           validation, categories, related entries, helpers
    ratings.js          rating scales and bulk rating rules
    ui.js               layout and shared components
    pages.js            home, Browse, categories and redirect shells
    word-page.js        word pages
    info-pages.js       Method and Sources pages
assets/
  style.css             layout, components, retro theme
  browse.js             search, filters, sorting, paging
  branding/             logos, banners, favicons and source PNGs
dist/                   built site
```

## Built output

| File or folder | What it holds |
| --- | --- |
| `dist/index.html` | Home page with counts and sample entries |
| `dist/browse.html` | Search, filters and sort |
| `dist/categories.html` | Filter index; values link into Browse |
| `dist/categories/<id>.html` | Thin redirect shell to the matching Browse filter |
| `dist/words/<id>.html` | One page per entry, with its rating scale |
| `dist/method.html` | Labels, rating scales, counts and how to add a word |
| `dist/sources.html`, `sources-p2.html`, ... | Source index, 150 per page |
| `dist/build-info.json` | Counts, ratings, category shells, copy check result, sizes and the size limit |

Old category URLs redirect to the matching Browse filter through small HTML shells.

## Data rules

- **Dates** come only from sources. Unknown dates show the missing notice and sit under Date not recorded.
- **Strength** describes usual modern force in the main speech community. Context can change it, and notes explain exceptions where sources mention them.
- **Slurs** are reserved for terms that target a group of people. Insults that don't target a group stay as ordinary insults, though their notes explain the force.
- **Sources**: every entry cites at least one URL. Bulk entries cite the Wiktionary page for the word.
- **Language**: descriptions and translations are in English. Headwords and examples stay in their original language and script.
- **Copy**: plain words, conjunctions and contractions where they fit, no em dashes, no dummy-pronoun openers such as "It is" or "This is", no slogan lists, and counts from the data.

## Credits

Entries are written from the cited sources on each page and on the Sources page. Logo and banner art: Nico. To fix a claim, update the entry or language config, run the checks and rebuild. If a link has moved, replace it with a working one.
