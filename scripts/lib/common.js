'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const DATA_PATH = path.join(ROOT, 'data', 'entries.json');
const OUT_DIR = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(ROOT, 'assets');

// ---------------------------------------------------------------------------
// Controlled vocabulary (must match data/SCHEMA.md)
// ---------------------------------------------------------------------------

const FAMILIES = ['Indo-European', 'Afro-Asiatic', 'Sino-Tibetan', 'Niger-Congo', 'Austronesian', 'Austroasiatic', 'Kra-Dai', 'Japonic', 'Koreanic', 'Turkic', 'Uralic', 'Dravidian', 'Quechuan', 'Uto-Aztecan', 'Na-Dene', 'Language isolate'];
const REGIONS = ['Global', 'Europe', 'Middle East & North Africa', 'South Asia', 'East Asia', 'Southeast Asia', 'Central Asia', 'Sub-Saharan Africa', 'North America', 'South America', 'Caribbean', 'Oceania'];
const ERAS = ['Ancient (to 500 CE)', 'Early medieval (500–1100)', 'High medieval (1100–1400)', 'Late medieval (1400–1500)', 'Early modern (1500–1700)', '18th century (1700–1800)', '19th century (1800–1900)', 'Early 20th century (1900–1945)', 'Post-war 20th century (1945–2000)', 'Contemporary (2000–present)'];
const TYPES = ['Insult', 'Sexual', 'Scatological', 'Blasphemy', 'Slur', 'Oath', 'Intensifier', 'Interjection', 'Anatomical'];
const POS = ['Noun', 'Verb', 'Adjective', 'Adverb', 'Interjection', 'Pronoun', 'Determiner', 'Particle', 'Phrase'];
const ORIGINS = ['Inherited', 'Borrowed', 'Derived', 'Compound', 'Minced oath', 'Calque', 'Unknown / disputed'];
const SCRIPTS = ['Latin', 'Cyrillic', 'Greek', 'Arabic', 'Hebrew', 'Devanagari', 'Bengali', 'Gurmukhi', 'Tamil', 'Telugu', 'Kannada', 'Hangul', 'Han characters (Simplified)', 'Han characters (Traditional)', 'Japanese (Kanji and Kana)', 'Thai', 'Ethiopic', 'Georgian', 'Armenian', 'Cuneiform', 'Egyptian hieroglyphs'];
const EVIDENCE = ['documented', 'limited', 'folklore'];

const STRENGTH_LABELS = { 1: 'Mild', 2: 'Moderate', 3: 'Strong', 4: 'Severe', 5: 'Extreme' };
const STRENGTH_DESCRIPTIONS = {
  1: 'Acceptable in many polite settings; expresses mild annoyance or emphasis.',
  2: 'Impolite; tolerated in casual speech but avoided in formal settings.',
  3: 'Clearly offensive in polite company; common in angry or very informal speech.',
  4: 'Highly offensive; avoided in most public and formal contexts.',
  5: 'The strongest recognised taboo; can provoke hostility, censorship or legal consequences.'
};
const EVIDENCE_LABELS = { documented: 'Documented', limited: 'Limited', folklore: 'Folklore' };
const EVIDENCE_DESCRIPTIONS = {
  documented: 'Recorded in standard dictionaries or scholarly reference works, with enough examples to support the description.',
  limited: 'The word is recorded, but its history, range, strength or grammar is thinly documented or varies strongly by place.',
  folklore: 'A widely repeated claim that reliable sources do not support. Used only where a real word\'s status or origin rests on folklore.'
};
const TYPE_DESCRIPTIONS = {
  Insult: 'A derogatory word or phrase for a person or thing.',
  Sexual: 'Refers to sex, sexual acts or sexual body parts in a vulgar way.',
  Scatological: 'Refers to excrement, excretion or the body in a bodily-function sense.',
  Blasphemy: 'Uses religious material irreverently, or treats the sacred as something to invoke in anger.',
  Slur: 'Targets a group of people. Slurs are described neutrally here, with a note on who is targeted and why it harms.',
  Oath: 'A curse formula that calls for harm or damnation, or an invocation used as a swear.',
  Intensifier: 'Adds emphasis to another word, as in "fucking tired".',
  Interjection: 'A standalone exclamation such as "Shit!" or "Fuck!"',
  Anatomical: 'A vulgar body-part word used outside neutral or clinical description.'
};
const ORIGIN_DESCRIPTIONS = {
  Inherited: 'Descends from an older stage of the language or its parent language.',
  Borrowed: 'Taken from another language.',
  Derived: 'Formed within the language from an existing word by affixation or semantic development.',
  Compound: 'Made by joining two or more existing words or stems.',
  'Minced oath': 'A softened alteration of a stronger oath or taboo word.',
  Calque: 'A word or phrase translated piece by piece from another language.',
  'Unknown / disputed': 'No origin is securely established, or scholars disagree.'
};
const REGION_ORDER = ['Global', 'Europe', 'Middle East & North Africa', 'Central Asia', 'South Asia', 'East Asia', 'Southeast Asia', 'Sub-Saharan Africa', 'North America', 'Caribbean', 'South America', 'Oceania'];
const POS_ORDER = ['Noun', 'Verb', 'Adjective', 'Adverb', 'Interjection', 'Pronoun', 'Determiner', 'Particle', 'Phrase'];
const ORIGIN_ORDER = ['Inherited', 'Borrowed', 'Derived', 'Compound', 'Minced oath', 'Calque', 'Unknown / disputed'];
const EVIDENCE_ORDER = ['documented', 'limited', 'folklore'];
const LENGTH_BUCKETS = ['Short', 'Medium', 'Long'];
const LENGTH_DESCRIPTION = {
  Short: 'Headwords with 1–4 letters or digits.',
  Medium: 'Headwords with 5–8 letters or digits.',
  Long: 'Headwords with 9 or more letters or digits.'
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function slugify(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

function normalize(value) {
  return String(value == null ? '' : value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function letterCount(value) {
  return Array.from(String(value)).filter(ch => /[\p{L}\p{N}]/u.test(ch)).length;
}

function lengthBucket(n) {
  if (n <= 4) return 'Short';
  if (n <= 8) return 'Medium';
  return 'Long';
}

function byAlpha(a, b) {
  return a.localeCompare(b, 'en', { sensitivity: 'base' });
}

function splitList(value) {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

// ---------------------------------------------------------------------------
// Icons — small inline SVGs, stroke inherits the text colour
// ---------------------------------------------------------------------------

const ICONS = {
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  filter: '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-12 2-12 7"/>',
  map: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.5"/>',
  meter: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  message: '<path d="M21 12a8 8 0 0 1-8 8H5l-3 2V12a8 8 0 0 1 8-8h3a8 8 0 0 1 8 8z"/><path d="M8 11h8M8 15h5"/>',
  root: '<circle cx="12" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><path d="M12 7v5M6 17v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 9v5M12 17.5v.5"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7 3c0 6 5 6 5 9s-5 3-5 9M17 3c0 6-5 6-5 9s5 3 5 9"/>',
  ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M8 12l2 2M11 9l2 2M14 6l2 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-5"/>',
  sort: '<path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
  spark: '<path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  flag: '<path d="M5 21V4M5 5c4-3 9 3 14 0v9c-5 3-10-3-14 0"/>'
};

function icon(name, size = 20, extraClass = '') {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

// ---------------------------------------------------------------------------
// Taxonomy
// ---------------------------------------------------------------------------

function strengthDisplay(v) { return `${v} · ${STRENGTH_LABELS[Number(v)]}`; }
function strengthSlug(v) { return `${v}-${slugify(STRENGTH_LABELS[Number(v)])}`; }
function evidenceDisplay(v) { return EVIDENCE_LABELS[v] || v; }
function booleanSlug(v) { return v === 'Yes' ? 'yes' : 'no'; }
function booleanDisplay(v) { return v === 'Yes' ? 'Yes' : 'No'; }

const DIMENSIONS = [
  {
    key: 'language', label: 'Language', icon: 'globe',
    get: e => [e.language], sort: (a, b) => byAlpha(a, b),
    blurb: v => `Entries recorded in ${v}. Language names follow the entry data; historical stages such as Old English and Latin are kept separate from modern languages.`
  },
  {
    key: 'family', label: 'Language family', icon: 'branch',
    get: e => [e.family], sort: (a, b) => byAlpha(a, b),
    blurb: v => `Entries whose language belongs to the ${v} family. A family groups languages that descend from a common ancestor.`
  },
  {
    key: 'region', label: 'Region', icon: 'map',
    get: e => e.regions.map(r => r), sort: (a, b) => REGION_ORDER.indexOf(a) - REGION_ORDER.indexOf(b),
    blurb: v => `Entries used in ${v}. Regions are broad labels; the exact countries, dialects and communities are given on each entry. An entry can have more than one region.`
  },
  {
    key: 'era', label: 'Era', icon: 'clock',
    get: e => [e.era], sort: (a, b) => ERAS.indexOf(a) - ERAS.indexOf(b),
    blurb: v => `Entries assigned to ${v}. Era is the earliest securely documented period when known. For living words without a securely checked early date, it is the modern period of the record; that is not a claim that the word was invented then.`
  },
  {
    key: 'type', label: 'Type', icon: 'tag',
    get: e => e.types, sort: (a, b) => TYPES.indexOf(a) - TYPES.indexOf(b),
    blurb: v => `Entries that include the type "${v}". ${TYPE_DESCRIPTIONS[v] || ''} An entry can have several types.`
  },
  {
    key: 'strength', label: 'Strength', icon: 'meter',
    get: e => [String(e.strength)], sort: (a, b) => Number(b) - Number(a),
    display: strengthDisplay, slug: strengthSlug,
    blurb: v => `Entries rated ${strengthDisplay(v)}. ${STRENGTH_DESCRIPTIONS[Number(v)]} Strength is context-dependent; each entry explains exceptions.`
  },
  {
    key: 'pos', label: 'Part of speech', icon: 'message',
    get: e => e.pos, sort: (a, b) => POS_ORDER.indexOf(a) - POS_ORDER.indexOf(b),
    blurb: v => `Entries that are used as ${v.toLowerCase() === 'phrase' ? 'a phrase' : 'a ' + v.toLowerCase()}. An entry can have more than one part of speech.`
  },
  {
    key: 'origin', label: 'Origin type', icon: 'root',
    get: e => e.origins, sort: (a, b) => ORIGIN_ORDER.indexOf(a) - ORIGIN_ORDER.indexOf(b),
    blurb: v => `Entries with the origin type "${v}". ${ORIGIN_DESCRIPTIONS[v] || ''} Some entries have more than one origin label to show that the history is mixed or disputed.`
  },
  {
    key: 'script', label: 'Script', icon: 'pen',
    get: e => [e.script], sort: (a, b) => byAlpha(a, b),
    blurb: v => `Entries written in ${v}. The headword and example are shown in the original script, with a romanised reading where one is given.`
  },
  {
    key: 'slur', label: 'Slur', icon: 'alert',
    get: e => [e.slur ? 'Yes' : 'No'], sort: (a, b) => (a === 'No' ? 1 : 0) - (b === 'No' ? 1 : 0),
    display: booleanDisplay, slug: booleanSlug,
    blurb: v => v === 'Yes'
      ? 'Entries marked as slurs. A slur targets a group of people. Each slur page gives a plain description of its target and why it is harmful; the encyclopedia does not endorse the term.'
      : 'Entries that are not marked as group-targeting slurs. Many are still insults, oaths or sexual vulgarities.'
  },
  {
    key: 'archaic', label: 'Archaic', icon: 'hourglass',
    get: e => [e.archaic ? 'Yes' : 'No'], sort: (a, b) => (a === 'No' ? 1 : 0) - (b === 'No' ? 1 : 0),
    display: booleanDisplay, slug: booleanSlug,
    blurb: v => v === 'Yes'
      ? 'Archaic entries: words that are no longer in ordinary productive use, or that belong to a historical stage of a language. Each explains what replaced it or where it survives.'
      : 'Entries that are still in current use in at least one speech community. They may still be archaic in some settings or regions; the usage note explains this.'
  },
  {
    key: 'length', label: 'Headword length', icon: 'ruler', shortLabel: 'Length',
    get: e => [e._lengthBucket], sort: (a, b) => LENGTH_BUCKETS.indexOf(a) - LENGTH_BUCKETS.indexOf(b),
    blurb: v => `${LENGTH_DESCRIPTION[v]} Length is counted from the headword, using letters and digits only, so spaces, punctuation and diacritics do not add to the count.`
  },
  {
    key: 'evidence', label: 'Evidence', icon: 'check', extra: true,
    get: e => [e.evidence], sort: (a, b) => EVIDENCE_ORDER.indexOf(a) - EVIDENCE_ORDER.indexOf(b),
    display: evidenceDisplay,
    blurb: v => `Entries labelled ${EVIDENCE_LABELS[v]}. ${EVIDENCE_DESCRIPTIONS[v]}`
  }
];

function dimensionByKey(key) { return DIMENSIONS.find(d => d.key === key); }
function dimShortLabel(dim) { return dim.shortLabel || dim.label; }
function catValueDisplay(dim, value) { return dim.display ? dim.display(value) : value; }
function catValueSlug(dim, value) { return dim.slug ? dim.slug(value) : slugify(value); }
function categoryId(dimKey, value) { const dim = dimensionByKey(dimKey); return `${dimKey}-${catValueSlug(dim, value)}`; }

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function validateEntries(entries) {
  const errors = [];
  const requiredStrings = ['id', 'headword', 'romanization', 'script', 'language', 'family', 'branch', 'area', 'era', 'period', 'literal', 'strength_note', 'usage', 'grammar', 'etymology', 'first_attested', 'evidence', 'evidence_note', 'slur_target', 'example', 'example_romanization', 'example_translation'];
  // romanization, slur_target and example_romanization may be empty
  const mayBeEmpty = new Set(['romanization', 'slur_target', 'example_romanization']);
  const lists = { family: FAMILIES, era: ERAS, evidence: EVIDENCE, types: TYPES, pos: POS, origins: ORIGINS, regions: REGIONS };
  if (!Array.isArray(entries)) return ['data/entries.json must contain a JSON array'];
  if (!entries.length) errors.push('The data file is empty.');
  const headCounts = new Map();
  for (const e of entries) {
    if (e && typeof e.headword === 'string') {
      const k = normalize(e.headword);
      headCounts.set(k, (headCounts.get(k) || 0) + 1);
    }
  }
  const seen = new Set();
  entries.forEach((e, i) => {
    const where = (e && e.id) ? `Entry ${e.id}` : `Entry at index ${i}`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) { errors.push(`${where}: not an object`); return; }
    for (const k of requiredStrings) {
      if (typeof e[k] !== 'string') errors.push(`${where}: "${k}" must be a string`);
      else if (!mayBeEmpty.has(k) && !e[k].trim()) errors.push(`${where}: "${k}" must not be empty`);
    }
    if (typeof e.script !== 'string' || !SCRIPTS.includes(e.script)) errors.push(`${where}: script not in controlled list (${JSON.stringify(e.script)})`);
    if (typeof e.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.id)) errors.push(`${where}: id must be lowercase ASCII letters, digits and single hyphens`);
    if (seen.has(e.id)) errors.push(`${where}: duplicate id`); seen.add(e.id);
    for (const k of ['types', 'pos', 'origins', 'regions']) {
      if (!Array.isArray(e[k]) || !e[k].length) { errors.push(`${where}: "${k}" must be a non-empty array`); continue; }
      for (const v of e[k]) if (!lists[k].includes(v)) errors.push(`${where}: "${k}" value not controlled: ${JSON.stringify(v)}`);
    }
    if (!FAMILIES.includes(e.family)) errors.push(`${where}: family not controlled: ${JSON.stringify(e.family)}`);
    if (!ERAS.includes(e.era)) errors.push(`${where}: era not controlled: ${JSON.stringify(e.era)}`);
    if (!EVIDENCE.includes(e.evidence)) errors.push(`${where}: evidence not controlled: ${JSON.stringify(e.evidence)}`);
    if (!Number.isInteger(e.strength) || e.strength < 1 || e.strength > 5) errors.push(`${where}: strength must be an integer from 1 to 5`);
    if (typeof e.slur !== 'boolean') errors.push(`${where}: slur must be true or false`);
    if (typeof e.archaic !== 'boolean') errors.push(`${where}: archaic must be true or false`);
    if (e.slur === true && (!e.slur_target || !e.slur_target.trim())) errors.push(`${where}: slur is true but slur_target is empty`);
    if (e.slur === false && e.slur_target && e.slur_target.trim()) errors.push(`${where}: slur is false but slur_target is not empty`);
    if (e.slur === true && !e.types.includes('Slur')) errors.push(`${where}: slur is true but "Slur" is missing from types`);
    if (e.slur === false && e.types.includes('Slur')) errors.push(`${where}: types includes "Slur" but slur is false`);
    if (!Array.isArray(e.related)) errors.push(`${where}: related must be an array`);
    else {
      if (e.related.some(r => typeof r !== 'string' || !r.trim())) errors.push(`${where}: related must contain non-empty strings`);
      const relatedNorm = new Set();
      for (const r of e.related) {
        if (typeof r !== 'string') continue;
        const key = normalize(r);
        if (relatedNorm.has(key)) errors.push(`${where}: related contains "${r}" more than once`);
        relatedNorm.add(key);
        // A headword such as "merda" can legitimately point to entries in other
        // languages that share the spelling. Reject only references that point
        // solely back to this entry.
        if ((r === e.id || key === normalize(e.headword)) && !(headCounts.get(key) > 1)) {
          errors.push(`${where}: related term "${r}" refers only to the entry itself`);
        }
      }
    }
    if (!Array.isArray(e.sources) || !e.sources.length) errors.push(`${where}: at least one source is required`);
    else e.sources.forEach((s, j) => {
      if (!s || typeof s.title !== 'string' || !s.title.trim()) errors.push(`${where}: source ${j + 1} needs a title`);
      if (!s || typeof s.url !== 'string' || !/^https?:\/\/[^\s]+$/.test(s.url)) errors.push(`${where}: source ${j + 1} needs a valid http(s) URL`);
      if (!s || typeof s.note !== 'string') errors.push(`${where}: source ${j + 1} needs a note`);
    });
    if (e.example && /not a recorded sentence|no securely attested/i.test(e.example)) errors.push(`${where}: example must be a usable example`);
  });
  return errors;
}

// ---------------------------------------------------------------------------
// Model: enrich entries, build categories, related entries and sources
// ---------------------------------------------------------------------------

function buildModel(rawEntries) {
  const errors = validateEntries(rawEntries);
  if (errors.length) {
    const err = new Error(`Validation failed with ${errors.length} problem(s):\n- ${errors.slice(0, 40).join('\n- ')}${errors.length > 40 ? '\n- ...' : ''}`);
    err.validationErrors = errors;
    throw err;
  }

  const entries = rawEntries.map(e => {
    const copy = { ...e };
    copy._length = letterCount(copy.headword);
    copy._lengthBucket = lengthBucket(copy._length);
    copy._strengthLabel = STRENGTH_LABELS[copy.strength];
    copy._evidenceLabel = EVIDENCE_LABELS[copy.evidence];
    return copy;
  });
  const byId = new Map(entries.map(e => [e.id, e]));
  const byHeadword = new Map();
  for (const e of entries) {
    const k = normalize(e.headword);
    if (!byHeadword.has(k)) byHeadword.set(k, []);
    byHeadword.get(k).push(e);
  }

  // Categories ---------------------------------------------------------------
  const categories = [];
  const dims = DIMENSIONS.map(def => {
    const values = new Set();
    for (const e of entries) for (const v of def.get(e)) values.add(String(v));
    const sorted = [...values].sort(def.sort);
    const catList = sorted.map(value => {
      const id = `${def.key}-${catValueSlug(def, value)}`;
      const display = catValueDisplay(def, value);
      const cat = {
        id, dimKey: def.key, dimLabel: def.label, dimShort: dimShortLabel(def), dimIcon: def.icon,
        value, display, slug: catValueSlug(def, value), count: 0, entries: [],
        blurb: def.blurb(value)
      };
      categories.push(cat);
      return cat;
    });
    // attach the canonical value of this facet to each entry
    for (const e of entries) {
      const vals = def.get(e).map(String);
      e[`_cat_${def.key}`] = vals.map(v => `${def.key}-${catValueSlug(def, v)}`);
    }
    return { ...def, values: sorted, categories: catList };
  });
  const catById = new Map(categories.map(c => [c.id, c]));
  for (const e of entries) {
    e._categories = [];
    for (const def of DIMENSIONS) {
      for (const cid of e[`_cat_${def.key}`]) {
        const cat = catById.get(cid);
        if (!cat) continue;
        cat.count += 1;
        cat.entries.push(e);
        e._categories.push(cid);
      }
    }
  }
  for (const c of categories) {
    c.entries.sort((a, b) => byAlpha(a.headword, b.headword) || byAlpha(a.language, b.language));
  }

  // Related categories: other categories that share entries with this one -----
  for (const c of categories) {
    const overlap = new Map();
    for (const e of c.entries) {
      for (const oid of e._categories) {
        if (oid === c.id) continue;
        const oc = catById.get(oid);
        if (!oc || oc.dimKey === c.dimKey) continue;
        overlap.set(oid, (overlap.get(oid) || 0) + 1);
      }
    }
    const dimOrder = new Map(DIMENSIONS.map((d, i) => [d.key, i]));
    c.related = [...overlap.entries()].map(([id, n]) => ({ cat: catById.get(id), n }))
      .filter(x => x.n > 0)
      .sort((a, b) => b.n - a.n || dimOrder.get(a.cat.dimKey) - dimOrder.get(b.cat.dimKey) || byAlpha(a.cat.display, b.cat.display))
      .slice(0, 8);
  }

  // Explicit related words ---------------------------------------------------
  for (const e of entries) {
    e._related = (e.related || []).map(term => {
      const nt = normalize(term);
      let matches = byId.has(term) ? [byId.get(term)] : (byHeadword.get(nt) || []);
      matches = matches.filter(m => m.id !== e.id);
      return { term, matches };
    }).filter((x, i, arr) => arr.findIndex(y => normalize(y.term) === normalize(x.term)) === i);
  }

  // Automatic "see also" ------------------------------------------------------
  for (const e of entries) {
    const scored = [];
    for (const o of entries) {
      if (o.id === e.id) continue;
      // Do not recommend one slur from another slur page just because both are slurs.
      if (e.slur && o.slur) continue;
      let score = 0;
      const reasons = [];
      if (o.language === e.language) { score += 5; reasons.push('Same language'); }
      else if (o.family === e.family) { score += 2; reasons.push('Same family'); }
      else reasons.push('Related family?'); // replaced below only if another reason exists
      const sharedTypes = o.types.filter(t => e.types.includes(t));
      if (sharedTypes.length) { score += sharedTypes.length * 2; reasons.push('Type: ' + sharedTypes.join(', ')); }
      const sharedOrigins = o.origins.filter(t => e.origins.includes(t));
      if (sharedOrigins.length) { score += sharedOrigins.length; reasons.push('Origin: ' + sharedOrigins.join(', ')); }
      const sharedRegions = o.regions.filter(t => e.regions.includes(t));
      if (sharedRegions.length) { score += Math.min(sharedRegions.length, 2); reasons.push('Region: ' + sharedRegions[0]); }
      if (o.era === e.era) { score += 1; reasons.push('Same era'); }
      const sharedPos = o.pos.filter(t => e.pos.includes(t));
      if (sharedPos.length) score += 0.5;
      if (score <= 0) continue;
      // "Related family?" is a placeholder; only show reasons that are real matches
      const realReasons = reasons.filter(r => r !== 'Related family?');
      if (!realReasons.length) continue;
      scored.push({ entry: o, score, reasons: realReasons.slice(0, 2) });
    }
    scored.sort((a, b) => b.score - a.score || byAlpha(a.entry.headword, b.entry.headword) || byAlpha(a.entry.language, b.entry.language));
    e._seeAlso = scored.slice(0, 6);
  }

  // Sources ------------------------------------------------------------------
  const sourceMap = new Map();
  for (const e of entries) {
    for (const s of e.sources) {
      let item = sourceMap.get(s.url);
      if (!item) { item = { url: s.url, title: s.title, note: s.note, entries: [] }; sourceMap.set(s.url, item); }
      if (!item.entries.includes(e.id)) item.entries.push(e.id);
    }
  }
  const sources = [...sourceMap.values()].sort((a, b) => byAlpha(a.title, b.title) || byAlpha(a.url, b.url));
  for (const s of sources) s.entries.sort((a, b) => byAlpha(byId.get(a).headword, byId.get(b).headword));

  // Stats --------------------------------------------------------------------
  const countBy = (fn) => { const m = new Map(); for (const e of entries) for (const v of splitList(fn(e))) m.set(v, (m.get(v) || 0) + 1); return m; };
  const stats = {
    entries: entries.length,
    languages: new Set(entries.map(e => e.language)).size,
    families: new Set(entries.map(e => e.family)).size,
    categories: categories.length,
    dimensions: DIMENSIONS.length,
    documented: entries.filter(e => e.evidence === 'documented').length,
    limited: entries.filter(e => e.evidence === 'limited').length,
    folklore: entries.filter(e => e.evidence === 'folklore').length,
    slurs: entries.filter(e => e.slur).length,
    archaic: entries.filter(e => e.archaic).length,
    sources: sources.length,
    eras: countBy(e => e.era),
    types: countBy(e => e.types),
    familiesMap: countBy(e => e.family),
    languagesMap: countBy(e => e.language),
    evidenceMap: countBy(e => e.evidence),
    regionsMap: countBy(e => e.regions)
  };

  return { entries, byId, byHeadword, dimensions: dims, categories, catById, sources, stats };
}

function loadEntries() {
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
}

module.exports = {
  ROOT, DATA_PATH, OUT_DIR, ASSETS_DIR,
  FAMILIES, REGIONS, ERAS, TYPES, POS, ORIGINS, SCRIPTS, EVIDENCE,
  STRENGTH_LABELS, STRENGTH_DESCRIPTIONS, EVIDENCE_LABELS, EVIDENCE_DESCRIPTIONS, TYPE_DESCRIPTIONS, ORIGIN_DESCRIPTIONS,
  REGION_ORDER, POS_ORDER, ORIGIN_ORDER, EVIDENCE_ORDER, LENGTH_BUCKETS, LENGTH_DESCRIPTION,
  esc, slugify, normalize, letterCount, lengthBucket, byAlpha, splitList,
  icon, ICONS, DIMENSIONS, dimensionByKey, dimShortLabel, catValueDisplay, catValueSlug, categoryId,
  validateEntries, buildModel, loadEntries
};
