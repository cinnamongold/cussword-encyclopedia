# Entry schema

`data/entries.json` is the single source of truth. It is a JSON array of entry objects.
The build validates every field before it writes a page.

## Required fields

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Lowercase ASCII slug, unique. Used in the page URL, e.g. `words/fuck.html`. |
| `headword` | string | The word or phrase in its normal written form. |
| `romanization` | string | Reading in Latin letters for readers who do not use the script. Use `""` for Latin-script entries when it would only repeat the headword. |
| `script` | string | Exact script name from the controlled list below. |
| `language` | string | Specific language, e.g. `French`, `Cantonese`, `Old Norse`. |
| `family` | string | Language family, from the controlled list. |
| `branch` | string | Smaller grouping for display, e.g. `Romance`, `Slavic`, `Sinitic`. Optional text but required for new entries. |
| `regions` | string[] | One or more region values from the controlled list. |
| `area` | string | Specific countries, dialects or communities where it is used. |
| `era` | string | Era of first documented use, or (when that is unknown) the period in which the word is chiefly attested. One value from the controlled list. |
| `period` | string | Short date range or dating note that explains `era`. |
| `literal` | string | Literal meaning, as neutral as possible. |
| `types` | string[] | One or more profanity types from the controlled list. |
| `strength` | number | Integer 1–5. See the scale below. |
| `strength_note` | string | Why this strength, and how it varies by context. |
| `usage` | string | Where, when and by whom it is used; register; current status. |
| `grammar` | string | Part of speech and how it inflects or combines. |
| `etymology` | string | Origin, with uncertainty stated plainly. Do not invent an etymology. |
| `first_attested` | string | First documented use if known, with date and source. Otherwise `Not securely dated` plus what is known. |
| `pos` | string[] | One or more parts of speech from the controlled list. |
| `origins` | string[] | One or more origin types from the controlled list. |
| `evidence` | string | `documented`, `limited` or `folklore`. See below. |
| `evidence_note` | string | What the evidence does and does not support. |
| `slur` | boolean | `true` only when the word targets a group of people. |
| `slur_target` | string | If `slur` is true: who it targets and why it is harmful, in plain neutral words. Otherwise `""`. |
| `archaic` | boolean | `true` when the word is no longer in ordinary productive use, or belongs to a historical stage of a language. |
| `related` | string[] | Related words or phrases, without duplicates. May contain headwords from this encyclopedia (the build links them), entry ids, or related terms outside it. A term that matches only this entry's own headword or id is rejected. A spelling shared with other entries, such as `merda`, links to those other-language entries. |
| `example` | string | A short, neutral example sentence in the original language and script. For slurs, show an act of abuse, not endorsement. |
| `example_romanization` | string | Reading of the example in Latin letters; `""` if not needed. |
| `example_translation` | string | English translation of the example. |
| `sources` | object[] | At least one source. Each object has `title`, `url` and `note`. Prefer at least one source that directly discusses the word. |

## Evidence labels

- `documented` — recorded in standard dictionaries or scholarly reference works, with enough examples to support the description.
- `limited` — the word is recorded, but its history, range, strength or grammar is thinly documented or varies strongly by place.
- `folklore` — a widely repeated claim that reliable sources do not support. Use only for a real word whose cussing status or origin rests on folklore; explain the gap in `evidence_note`. Do not use this label for a word that is well documented but has a false etymology in circulation.

## Strength scale

1. **Mild** — acceptable in many polite settings; expresses mild annoyance or emphasis.
2. **Moderate** — impolite; tolerated in casual speech but avoided in formal settings.
3. **Strong** — clearly offensive in polite company; common in angry or very informal speech.
4. **Severe** — highly offensive; avoided in most public and formal contexts.
5. **Extreme** — the strongest recognised taboo; can provoke hostility, censorship or legal consequences.

Strength is context-dependent. Rate the usual modern use in the main speech community and explain exceptions in `strength_note`.

## Controlled lists

**Families:** Indo-European · Afro-Asiatic · Sino-Tibetan · Niger-Congo · Austronesian · Austroasiatic · Kra-Dai · Japonic · Koreanic · Turkic · Uralic · Dravidian · Quechuan · Uto-Aztecan · Na-Dene · Language isolate

**Regions:** Global · Europe · Middle East & North Africa · South Asia · East Asia · Southeast Asia · Central Asia · Sub-Saharan Africa · North America · South America · Caribbean · Oceania

**Eras (oldest first):**
1. Ancient (to 500 CE)
2. Early medieval (500–1100)
3. High medieval (1100–1400)
4. Late medieval (1400–1500)
5. Early modern (1500–1700)
6. 18th century (1700–1800)
7. 19th century (1800–1900)
8. Early 20th century (1900–1945)
9. Post-war 20th century (1945–2000)
10. Contemporary (2000–present)

**Types:** Insult · Sexual · Scatological · Blasphemy · Slur · Oath · Intensifier · Interjection · Anatomical

**Parts of speech:** Noun · Verb · Adjective · Adverb · Interjection · Pronoun · Determiner · Particle · Phrase

**Origin types:** Inherited · Borrowed · Derived · Compound · Minced oath · Calque · Unknown / disputed

**Scripts:** Latin · Cyrillic · Greek · Arabic · Hebrew · Devanagari · Bengali · Gurmukhi · Tamil · Telugu · Kannada · Hangul · Han characters (Simplified) · Han characters (Traditional) · Japanese (Kanji and Kana) · Thai · Ethiopic · Georgian · Armenian · Cuneiform · Egyptian hieroglyphs

Length is computed from the headword (letters and digits only): Short = 1–4, Medium = 5–8, Long = 9 or more.

## Rules for writers

1. Do not invent words, dates, etymologies or sources. If a fact is uncertain, write that it is uncertain.
2. Use `Not securely dated` when you cannot support a date. Do not turn a guess into a date.
3. Give at least one real, working source URL per entry. Wiktionary and Wikipedia are acceptable starting points; add a dictionary, academic book or language-specific reference where possible.
4. Keep the tone encyclopedic. For slurs, describe the target and the harm plainly; never endorse the term or present a slur as funny.
5. Examples must be short, original, neutral and translated. For a slur, show it as an act of abuse or in a quoted historical context.
6. One entry per word or phrase. Do not add two entries with the same `id`.
7. Mark a word `archaic` if it is out of ordinary modern use or belongs to a historical stage of its language. Say what replaced it or where it survives in `usage`.
