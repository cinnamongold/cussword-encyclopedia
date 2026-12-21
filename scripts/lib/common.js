'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const DATA_PATH = path.join(ROOT, 'data', 'entries.json');
const LEXICON_DIR = path.join(ROOT, 'data', 'lexicon');
const OUT_DIR = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(ROOT, 'assets');
const MISSING = 'Some information unavailable';
const ERA_NOT_DATED = 'Not dated';
const REGION_NOT_RECORDED = 'Not recorded';
const STRENGTH_UNKNOWN = 'unknown';

// ---------------------------------------------------------------------------
// Controlled vocabulary (must match data/SCHEMA.md)
// ---------------------------------------------------------------------------

const FAMILIES = ['Indo-European', 'Afro-Asiatic', 'Sino-Tibetan', 'Niger-Congo', 'Austronesian', 'Austroasiatic', 'Kra-Dai', 'Japonic', 'Koreanic', 'Turkic', 'Uralic', 'Dravidian', 'Mongolic', 'Kartvelian', 'Quechuan', 'Uto-Aztecan', 'Na-Dene', 'Mayan', 'Tupian', 'Aymaran', 'Siouan', 'Algonquian', 'Iroquoian', 'Eskimo-Aleut', 'Nilo-Saharan', 'Pama-Nyungan', 'Constructed', 'Language isolate'];
const REGIONS = ['Global', 'Europe', 'Middle East & North Africa', 'South Asia', 'East Asia', 'Southeast Asia', 'Central Asia', 'Sub-Saharan Africa', 'North America', 'South America', 'Caribbean', 'Oceania', 'Not recorded'];
const ERAS = ['Ancient (to 500 CE)', 'Early medieval (500–1100)', 'High medieval (1100–1400)', 'Late medieval (1400–1500)', 'Early modern (1500–1700)', '18th century (1700–1800)', '19th century (1800–1900)', 'Early 20th century (1900–1945)', 'Post-war 20th century (1945–2000)', 'Contemporary (2000–present)', 'Not dated'];
const TYPES = ['Insult', 'Sexual', 'Scatological', 'Blasphemy', 'Slur', 'Oath', 'Intensifier', 'Interjection', 'Anatomical', 'Vulgar', 'Offensive', 'Taboo', 'Derogatory'];
const POS = ['Noun', 'Verb', 'Adjective', 'Adverb', 'Interjection', 'Pronoun', 'Determiner', 'Particle', 'Phrase', 'Preposition', 'Postposition', 'Conjunction', 'Numeral', 'Article', 'Suffix', 'Prefix', 'Infix', 'Interfix', 'Circumfix', 'Contraction', 'Proverb', 'Proper noun', 'Prepositional phrase', 'Letter', 'Symbol', 'Character'];
const ORIGINS = ['Inherited', 'Borrowed', 'Derived', 'Compound', 'Minced oath', 'Calque', 'Unknown / disputed'];
const SCRIPTS = ['Latin', 'Cyrillic', 'Greek', 'Arabic', 'Hebrew', 'Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Hangul', 'Han characters', 'Han characters (Simplified)', 'Han characters (Traditional)', 'Japanese (Kanji and Kana)', 'Thai', 'Lao', 'Khmer', 'Burmese', 'Tibetan', 'Mongolian', 'Ethiopic', 'Georgian', 'Armenian', 'Cherokee', 'Syriac', 'Cuneiform', 'Egyptian hieroglyphs'];
const EVIDENCE = ['documented', 'limited', 'folklore'];

const STRENGTH_LABELS = { 1: 'Mild', 2: 'Moderate', 3: 'Strong', 4: 'Severe', 5: 'Extreme' };
const STRENGTH_DESCRIPTIONS = {
  1: 'Mild. Most people accept it in casual talk, though some settings still call for care.',
  2: 'Rude in formal settings. Common in casual speech.',
  3: 'Clearly offensive in polite company. Common in anger or very informal talk.',
  4: 'Very offensive. Most people avoid it in public and at work.',
  5: 'One of the strongest taboos in the language. It can cause anger, censorship or legal trouble.'
};
const EVIDENCE_LABELS = { documented: 'Documented', limited: 'Limited', folklore: 'Folklore' };
const EVIDENCE_DESCRIPTIONS = {
  documented: 'A dictionary or other reference work records the word, with enough detail and examples to support the entry.',
  limited: 'A reference records the word, but its history, region, strength or grammar is thin or varies by place.',
  folklore: 'A popular claim about a real word that reliable sources do not support.'
};
const TYPE_DESCRIPTIONS = {
  Insult: 'A rude or derogatory word for a person or thing.',
  Sexual: 'A vulgar word about sex, sexual acts or sexual body parts.',
  Scatological: 'A vulgar word about excrement, excretion or the body.',
  Blasphemy: 'A word that treats religious things with contempt or uses them as a swear.',
  Slur: 'A word that targets a group of people. Each slur page names the target and explains the harm.',
  Oath: 'A curse that calls for harm or damnation, or a religious phrase used as a swear.',
  Intensifier: 'A word that adds force to another word, as in "fucking tired".',
  Interjection: 'A stand-alone exclamation such as "Shit!" or "Fuck!"',
  Anatomical: 'A vulgar word for a body part, outside neutral or medical use.',
  Vulgar: 'A word that dictionaries mark as vulgar: crude or taboo in polite speech.',
  Offensive: 'A word that dictionaries mark as offensive or insulting.',
  Taboo: 'A word that dictionaries mark as taboo.',
  Derogatory: 'A word that a dictionary marks as derogatory: insulting or belittling.'
};
const ORIGIN_DESCRIPTIONS = {
  Inherited: 'Comes from an older stage of the language or its parent language.',
  Borrowed: 'Taken from another language.',
  Derived: 'Formed inside the language from an existing word or root.',
  Compound: 'Made by joining two or more existing words or stems.',
  'Minced oath': 'A softened form of a stronger swear or taboo word.',
  Calque: 'A word or phrase translated part by part from another language.',
  'Unknown / disputed': 'No one has shown where it comes from, or sources disagree.'
};
const REGION_ORDER = ['Global', 'Europe', 'Middle East & North Africa', 'Central Asia', 'South Asia', 'East Asia', 'Southeast Asia', 'Sub-Saharan Africa', 'North America', 'Caribbean', 'South America', 'Oceania', 'Not recorded'];
const POS_ORDER = POS;
const ORIGIN_ORDER = ORIGINS;
const EVIDENCE_ORDER = ['documented', 'limited', 'folklore'];
const LENGTH_BUCKETS = ['Short', 'Medium', 'Long'];
const LENGTH_DESCRIPTION = {
  Short: 'Headwords with 1 to 4 letters or digits.',
  Medium: 'Headwords with 5 to 8 letters or digits.',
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
// Icons: small inline SVGs, stroke inherits the text colour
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
    blurb: v => `Words recorded in ${v}. Historical stages such as Latin and Old English count as separate languages.`
  },
  {
    key: 'family', label: 'Language family', icon: 'branch',
    get: e => [e.family], sort: (a, b) => byAlpha(a, b),
    blurb: v => `Words whose language belongs to the ${v} family.`
  },
  {
    key: 'region', label: 'Region', icon: 'map',
    get: e => e.regions.map(r => r), sort: (a, b) => REGION_ORDER.indexOf(a) - REGION_ORDER.indexOf(b),
    display: v => v === REGION_NOT_RECORDED ? 'Not recorded' : v,
    blurb: v => v === REGION_NOT_RECORDED
      ? 'Words where the cited source does not name a region. The entry shows "Some information unavailable" instead of guessing.'
      : `Words used in ${v}. Regions are broad labels. The entry names the countries, dialects or communities where we know them. An entry can have more than one region.`
  },
  {
    key: 'era', label: 'Era', icon: 'clock',
    get: e => [e.era], sort: (a, b) => ERAS.indexOf(a) - ERAS.indexOf(b),
    display: v => v === ERA_NOT_DATED ? 'Date not recorded' : v,
    slug: v => v === ERA_NOT_DATED ? 'date-not-recorded' : slugify(v),
    blurb: v => v === ERA_NOT_DATED
      ? 'Words without a first-use date in the cited source. The entry shows "Some information unavailable" instead of guessing.'
      : `Words whose earliest recorded use is in this period: ${v}. Where the early date is unknown, the entry goes under Date not recorded.`
  },
  {
    key: 'type', label: 'Type', icon: 'tag',
    get: e => e.types, sort: (a, b) => TYPES.indexOf(a) - TYPES.indexOf(b),
    blurb: v => `Words with the type "${v}". ${TYPE_DESCRIPTIONS[v] || ''} An entry can have more than one type.`
  },
  {
    key: 'strength', label: 'Strength', icon: 'meter',
    get: e => [e.strength == null ? STRENGTH_UNKNOWN : String(e.strength)],
    sort: (a, b) => {
      const av = a === STRENGTH_UNKNOWN ? -1 : Number(a);
      const bv = b === STRENGTH_UNKNOWN ? -1 : Number(b);
      return bv - av;
    },
    display: v => v === STRENGTH_UNKNOWN ? 'Not rated' : strengthDisplay(v),
    slug: v => v === STRENGTH_UNKNOWN ? 'not-rated' : strengthSlug(v),
    blurb: v => v === STRENGTH_UNKNOWN
      ? 'Words without a strength rating yet. The entry shows "Some information unavailable" instead of guessing how strong the word is.'
      : `Words rated ${strengthDisplay(v)}. ${STRENGTH_DESCRIPTIONS[Number(v)]} Context can change how strong a word is. Each entry explains exceptions where we know them.`
  },
  {
    key: 'pos', label: 'Part of speech', icon: 'message',
    get: e => e.pos, sort: (a, b) => POS_ORDER.indexOf(a) - POS_ORDER.indexOf(b),
    blurb: v => `Words with the part of speech ${v}. An entry can have more than one.`
  },
  {
    key: 'origin', label: 'Origin type', icon: 'root',
    get: e => e.origins, sort: (a, b) => ORIGIN_ORDER.indexOf(a) - ORIGIN_ORDER.indexOf(b),
    blurb: v => `Words with the origin type "${v}". ${ORIGIN_DESCRIPTIONS[v] || ''} An entry can have more than one origin label when the history is mixed or disputed.`
  },
  {
    key: 'script', label: 'Script', icon: 'pen',
    get: e => [e.script], sort: (a, b) => byAlpha(a, b),
    blurb: v => `Words written in ${v}. The page shows the headword and example in that script, with a romanised reading when we have one.`
  },
  {
    key: 'slur', label: 'Slur', icon: 'alert',
    get: e => [e.slur ? 'Yes' : 'No'], sort: (a, b) => (a === 'No' ? 1 : 0) - (b === 'No' ? 1 : 0),
    display: booleanDisplay, slug: booleanSlug,
    blurb: v => v === 'Yes'
      ? 'Words marked as slurs. A slur attacks a group of people. Each slur page names the target and explains the harm. The list records the word and does not endorse it.'
      : 'Words not marked as group slurs. Many are still insults, oaths or sexual vulgarities.'
  },
  {
    key: 'archaic', label: 'Archaic', icon: 'hourglass',
    get: e => [e.archaic ? 'Yes' : 'No'], sort: (a, b) => (a === 'No' ? 1 : 0) - (b === 'No' ? 1 : 0),
    display: booleanDisplay, slug: booleanSlug,
    blurb: v => v === 'Yes'
      ? 'Archaic words. These are out of everyday use or belong to an older stage of the language. Each entry says what replaced the word or where it still survives.'
      : 'Words still used in at least one speech community. They may be old-fashioned or regional in some places; the usage note explains this where we know it.'
  },
  {
    key: 'length', label: 'Headword length', icon: 'ruler', shortLabel: 'Length',
    get: e => [e._lengthBucket], sort: (a, b) => LENGTH_BUCKETS.indexOf(a) - LENGTH_BUCKETS.indexOf(b),
    blurb: v => `${LENGTH_DESCRIPTION[v]} We count only letters and digits in the headword, so spaces, punctuation and marks do not add to it.`
  },
  {
    key: 'evidence', label: 'Evidence', icon: 'check',
    get: e => [e.evidence], sort: (a, b) => EVIDENCE_ORDER.indexOf(a) - EVIDENCE_ORDER.indexOf(b),
    display: evidenceDisplay,
    blurb: v => `Words labelled ${EVIDENCE_LABELS[v]}. ${EVIDENCE_DESCRIPTIONS[v]}`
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
    if (e.strength !== null && (!Number.isInteger(e.strength) || e.strength < 1 || e.strength > 5)) errors.push(`${where}: strength must be an integer from 1 to 5, or null if not rated`);
    if (JSON.stringify(e).includes('\u2014')) errors.push(`${where}: contains an em dash (U+2014); use a comma, colon or full stop instead`);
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
  // Only score a small pool per entry (neighbours, shared types, close family)
  // so the build stays fast with thousands of entries.
  const langGroups = new Map();
  const langTypeGroups = new Map();
  const famGroups = new Map();
  for (const e of entries) {
    if (!langGroups.has(e.language)) langGroups.set(e.language, []);
    langGroups.get(e.language).push(e);
    for (const t of e.types) {
      const k = e.language + '|' + t;
      if (!langTypeGroups.has(k)) langTypeGroups.set(k, []);
      langTypeGroups.get(k).push(e);
    }
    if (!famGroups.has(e.family)) famGroups.set(e.family, []);
    famGroups.get(e.family).push(e);
  }
  for (const group of langGroups.values()) group.forEach((e, i) => { e._langPos = i; });
  for (const e of entries) {
    const pool = new Set();
    const langList = langGroups.get(e.language) || [];
    const pos = e._langPos || 0;
    for (let k = Math.max(0, pos - 12); k <= Math.min(langList.length - 1, pos + 12); k++) pool.add(langList[k]);
    for (const t of e.types) {
      const list = langTypeGroups.get(e.language + '|' + t) || [];
      for (const o of list.slice(0, 30)) pool.add(o);
    }
    if (pool.size < 12) {
      const famList = famGroups.get(e.family) || [];
      let added = 0;
      for (const o of famList) {
        if (o.language === e.language) continue;
        pool.add(o);
        if (++added >= 40) break;
      }
    }
    const scored = [];
    for (const o of pool) {
      if (o.id === e.id) continue;
      // Do not recommend one slur from another slur page just because both are slurs.
      if (e.slur && o.slur) continue;
      let score = 0;
      const reasons = [];
      if (o.language === e.language) { score += 5; reasons.push('Same language'); }
      else if (o.family === e.family) { score += 1; reasons.push('Same family'); }
      const sharedTypes = o.types.filter(t => e.types.includes(t));
      if (sharedTypes.length) { score += sharedTypes.length * 2; reasons.push('Type: ' + sharedTypes.join(', ')); }
      const sharedOrigins = o.origins.filter(t => e.origins.includes(t));
      if (sharedOrigins.length) { score += sharedOrigins.length; reasons.push('Origin: ' + sharedOrigins.join(', ')); }
      const sharedRegions = o.regions.filter(t => e.regions.includes(t));
      if (sharedRegions.length) { score += Math.min(sharedRegions.length, 2); reasons.push('Region: ' + sharedRegions[0]); }
      if (o.era === e.era) { score += 1; reasons.push('Same era'); }
      const sharedPos = o.pos.filter(t => e.pos.includes(t));
      if (sharedPos.length) score += 0.5;
      if (score <= 0 || !reasons.length) continue;
      scored.push({ entry: o, score, reasons: reasons.slice(0, 2) });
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
    regionsMap: countBy(e => e.regions),
    withMissing: entries.filter(e => [e.etymology, e.first_attested, e.period, e.area, e.strength_note, e.example, e.example_translation].some(v => v === MISSING)).length,
    unrated: entries.filter(e => e.strength == null).length
  };

  return { entries, byId, byHeadword, dimensions: dims, categories, catById, sources, stats };
}

function loadEntries() {
  const core = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  const all = Array.isArray(core) ? core.slice() : core;
  if (fs.existsSync(LEXICON_DIR)) {
    const files = fs.readdirSync(LEXICON_DIR).filter(f => f.endsWith('.json')).sort();
    for (const file of files) {
      const data = JSON.parse(fs.readFileSync(path.join(LEXICON_DIR, file), 'utf8'));
      if (!Array.isArray(data)) throw new Error(`data/lexicon/${file} must contain a JSON array of entries`);
      all.push(...data);
    }
  }
  return all;
}

module.exports = {
  ROOT, DATA_PATH, LEXICON_DIR, OUT_DIR, ASSETS_DIR,
  MISSING, ERA_NOT_DATED, REGION_NOT_RECORDED, STRENGTH_UNKNOWN,
  FAMILIES, REGIONS, ERAS, TYPES, POS, ORIGINS, SCRIPTS, EVIDENCE,
  STRENGTH_LABELS, STRENGTH_DESCRIPTIONS, EVIDENCE_LABELS, EVIDENCE_DESCRIPTIONS, TYPE_DESCRIPTIONS, ORIGIN_DESCRIPTIONS,
  REGION_ORDER, POS_ORDER, ORIGIN_ORDER, EVIDENCE_ORDER, LENGTH_BUCKETS, LENGTH_DESCRIPTION,
  esc, slugify, normalize, letterCount, lengthBucket, byAlpha, splitList,
  icon, ICONS, DIMENSIONS, dimensionByKey, dimShortLabel, catValueDisplay, catValueSlug, categoryId,
  validateEntries, buildModel, loadEntries
};
