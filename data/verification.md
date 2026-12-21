# Fact checks

Every entry links to the source that records its word. Reviewed entries in `data/entries.json` carry a note on what each source supports. Bulk entries in `data/lexicon/` cite the English Wiktionary page for the word and repeat the labels Kaikki.org assigns to it.

Checked on 2026-12-21: a sample of bulk entries against the cited pages.

| Word | URL checked | What it supports |
| --- | --- | --- |
| cocksucker (English) | <https://en.wiktionary.org/wiki/cocksucker#English> | The page has an English noun section labelled strongly vulgar, colloquial, derogatory and offensive. Gloss: a very annoying or objectionable person. |
| 支那豬 (Mandarin Chinese) | <https://en.wiktionary.org/wiki/%E6%94%AF%E9%82%A3%E8%B1%AC#Chinese> | The page gives the Mandarin reading zhīnàzhū and labels the noun derogatory, offensive and an ethnic slur, with the gloss "Chink". It appears in the official script as traditional Chinese; the site files it under the general "Han characters" script so it does not guess between simplified and traditional forms. |
| puta (Spanish) | <https://en.wiktionary.org/wiki/puta#Spanish> | The English Wiktionary page and the cited national references (RAE, Diccionario del español de México, Collins, PONS) record the word as vulgar and define it as whore, prostitute or slut, with an intensifier use. |

The sample matches the tags, glosses and citations stored for these entries. The full source list is on the Sources page (15,276 references at the time of writing).

## Known gaps

- Bulk entries are generated from dictionary tags. Their strength, first date, region and examples are not researched yet, so those fields show "Some information unavailable".
- The `derogatory` tag is not included in the current expansion pass. Adding it to the tag list in `data/languages.json` is the next way to widen the corpus.
- Several language families have no entries yet, and some small language files hold only a few words.
