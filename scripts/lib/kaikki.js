'use strict';

/**
 * Helpers that read the cached Kaikki.org Wiktionary JSONL page for an entry.
 * The cached pages are the machine-readable form of the Wiktionary entries the
 * site already cites, so every fact and label used here comes from that source.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ROOT, MISSING, REGIONS } = require('./common');

const CACHE_TAGS = path.join(ROOT, '.cache', 'kaikki');
const CACHE_JSONL = path.join(ROOT, '.cache', 'kaikki-jsonl');
const CONFIG_PATH = path.join(ROOT, 'data', 'languages.json');

const SEVERITY_TAGS = ['vulgar', 'offensive', 'derogatory', 'slur', 'taboo'];

const POS_TO_OURS = {
  noun: 'Noun', verb: 'Verb', adj: 'Adjective', adjective: 'Adjective',
  adv: 'Adverb', adverb: 'Adverb', interj: 'Interjection', interjection: 'Interjection', intj: 'Interjection',
  pron: 'Pronoun', pronoun: 'Pronoun', det: 'Determiner', determiner: 'Determiner',
  particle: 'Particle', phrase: 'Phrase', prep: 'Preposition', preposition: 'Preposition',
  postp: 'Postposition', postposition: 'Postposition', conj: 'Conjunction', conjunction: 'Conjunction',
  num: 'Numeral', numeral: 'Numeral', article: 'Article', suffix: 'Suffix', prefix: 'Prefix',
  infix: 'Infix', interfix: 'Interfix', circumfix: 'Circumfix', contraction: 'Contraction',
  proverb: 'Proverb', 'proper noun': 'Proper noun', 'proper-noun': 'Proper noun', name: 'Proper noun',
  'prepositional phrase': 'Prepositional phrase', 'prep phrase': 'Prepositional phrase', prep_phrase: 'Prepositional phrase',
  letter: 'Letter', symbol: 'Symbol', character: 'Character'
};

function sha1(value) {
  return crypto.createHash('sha1').update(value).digest('hex');
}

function collapse(text) {
  return String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
}

function decodeEntities(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

function stripHtml(text) {
  return String(text == null ? '' : text).replace(/<[^>]*>/g, '');
}

function cleanGloss(text) {
  let s = collapse(decodeEntities(stripHtml(text)));
  s = s.replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2');
  s = s.replace(/\{\{[^{}]*\}\}/g, '');
  s = s.replace(/\u2014/g, ', ').replace(/\u2013/g, '-');
  s = collapse(s);
  return s;
}

function sentenceCase(text) {
  const s = collapse(text);
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function finishSentence(text) {
  let s = collapse(text);
  if (!s) return '';
  s = s.replace(/[,;:\s]+$/, '');
  if (!/[.!?]$/.test(s)) s += '.';
  return s;
}

function cleanBody(text) {
  let s = collapse(text);
  s = s.replace(/\{\{[^{}]*\}\}/g, '');
  s = s.replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2');
  s = s.replace(/\s+([,.;:!?])/g, '$1');
  s = s.replace(/\u2014/g, ', ').replace(/\u2013/g, '-');
  s = s.replace(/\s\+\s/g, ' and ');
  s = s.replace(/from a derived form from/gi, 'from a form derived from');
  s = s.replace(/a derived form from/gi, 'a form derived from');
  s = collapse(s).replace(/^[,;:\s]+|[,;:\s]+$/g, '');
  if (s.length > 210) {
    let cut = s.slice(0, 210);
    const sp = cut.lastIndexOf(' ');
    if (sp > 140) cut = cut.slice(0, sp);
    s = cut.replace(/[,;:\s]+$/, '');
  }
  return s;
}

// ---------------------------------------------------------------------------
// Mapping entries to cached Kaikki meaning pages
// ---------------------------------------------------------------------------

function headKey(text) {
  return String(text).normalize('NFC').toLowerCase()
    .replace(/[\u2014\u2013\u2015\u2212]/g, '-')
    .replace(/\s*-\s*/g, '-')
    .replace(/-+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function languageLookup() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const nameToCode = new Map();
  for (const cfg of config.languages || []) {
    nameToCode.set(cfg.name, cfg.code);
    for (const d of cfg.dedupe || []) nameToCode.set(d, cfg.code);
  }
  return { config, nameToCode };
}

// Build a map from each bulk entry id to its Kaikki JSONL URL by scanning the
// cached Kaikki tag pages. Those pages are the source of the bulk rows.
function buildEntryUrlMap(entries) {
  const { config, nameToCode } = languageLookup();
  const kaikkiToCode = new Map();
  for (const cfg of config.languages || []) {
    kaikkiToCode.set(cfg.kaikki, cfg.code);
    for (const d of cfg.dedupe || []) kaikkiToCode.set(d, cfg.code);
  }
  const langKeyToIds = new Map();
  for (const e of entries) {
    const code = nameToCode.get(e.language);
    if (!code) continue;
    const key = code + '|' + headKey(e.headword);
    if (!langKeyToIds.has(key)) langKeyToIds.set(key, []);
    langKeyToIds.get(key).push(e.id);
  }
  const out = {};
  if (!fs.existsSync(CACHE_TAGS)) return out;
  for (const f of fs.readdirSync(CACHE_TAGS)) {
    if (!f.endsWith('.html')) continue;
    const html = fs.readFileSync(path.join(CACHE_TAGS, f), 'utf8');
    const cm = html.match(/<link rel="canonical" href="([^"]+)"/);
    if (!cm) continue;
    let cu;
    try { cu = new URL(cm[1]); } catch (err) { continue; }
    const parts = cu.pathname.split('/').filter(Boolean);
    if (parts[0] !== 'dictionary' || parts[2] !== 'tags') continue;
    const kaikki = decodeURIComponent(parts[1]);
    const code = kaikkiToCode.get(kaikki);
    if (!code) continue;
    const base = cu.href.replace(/[^/]*$/, '');
    for (const m of html.matchAll(/<li><a href="([^"]*meaning\/[^"]+)">([\s\S]*?)<\/a>/g)) {
      const anchor = collapse(decodeEntities(stripHtml(m[2])));
      const mm = anchor.match(/^([\s\S]*)\s+\(([^()]+)\)$/);
      if (!mm) continue;
      const word = mm[1].trim();
      const url = new URL(m[1], base).href.split('#')[0].replace(/\.html$/, '.jsonl');
      const ids = langKeyToIds.get(code + '|' + headKey(word));
      if (!ids) continue;
      for (const id of ids) if (!out[id]) out[id] = url;
    }
  }
  return out;
}

function loadLines(url) {
  if (!url) return [];
  const file = path.join(CACHE_JSONL, sha1(url) + '.jsonl');
  if (!fs.existsSync(file)) return [];
  try {
    return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  } catch (err) {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Region labels
// ---------------------------------------------------------------------------

const REGION_GROUPS = {
  Global: ['global', 'worldwide', 'international', 'commonwealth', 'english-speaking world'],
  Europe: [
    'europe', 'european', 'european union', 'uk', 'united kingdom', 'britain', 'british', 'england',
    'english', 'scotland', 'scottish', 'ireland', 'irish', 'northern ireland', 'wales', 'welsh',
    'london', 'cockney', 'multicultural london english', 'geordie', 'mackem', 'durham', 'cumbria',
    'east anglia', 'east midlands', 'midlands', 'south wales', 'teesside', 'hawick', 'orkney',
    'shetland', 'southern england', 'northern england', 'northern uk', 'isle of man', 'channel islands',
    'germany', 'german', 'austria', 'switzerland', 'bavaria', 'bavarian', 'saxony', 'swabia',
    'carinthia', 'styria', 'tyrol', 'vienna', 'southern germany', 'northern germany', 'east central german',
    'france', 'french', 'paris', 'lyon', 'belgium', 'brabant', 'wallonia', 'netherlands', 'dutch',
    'flanders', 'spain', 'spanish', 'valencia', 'balearic', 'canary islands', 'seville', 'galicia',
    'asturias', 'navarre', 'aragon', 'portugal', 'portuguese', 'azores', 'madeira', 'italy', 'italian',
    'tuscany', 'sicily', 'sardinia', 'neapolitan', 'lombard', 'veneto', 'liguria', 'emilia', 'romagna',
    'poland', 'polish', 'łowicz', 'poznań', 'silesia', 'czech', 'czechia', 'slovakia', 'slovak',
    'hungary', 'hungarian', 'romania', 'romanian', 'transylvania', 'moldova', 'bulgaria', 'bulgarian',
    'serbia', 'serbian', 'croatia', 'croatian', 'bosnia', 'bosnian', 'montenegro', 'slovenia', 'slovenian',
    'north macedonia', 'macedonian', 'albania', 'albanian', 'kosovo', 'greece', 'greek', 'cyprus',
    'malta', 'maltese', 'iceland', 'icelandic', 'norway', 'norwegian', 'sweden', 'swedish', 'denmark',
    'danish', 'finland', 'finnish', 'estonia', 'estonian', 'latvia', 'latvian', 'lithuania', 'lithuanian',
    'ukraine', 'ukrainian', 'crimea', 'belarus', 'belarusian', 'russia', 'russian', 'torlakian',
    'kajkavian', 'chakavian', 'dalmatia', 'luxembourg', 'luxembourgish', 'flemish'
  ],
  'Middle East & North Africa': [
    'middle east', 'north africa', 'mena', 'arabia', 'arabic', 'egypt', 'egyptian', 'morocco', 'moroccan',
    'algeria', 'algerian', 'tunisia', 'tunisian', 'libya', 'libyan', 'sudan', 'western sahara',
    'mauritania', 'turkey', 'turkish', 'iran', 'iranian', 'iraq', 'iraqi', 'syria', 'syrian', 'lebanon',
    'lebanese', 'israel', 'israeli', 'palestine', 'palestinian', 'jordan', 'jordanian', 'saudi arabia',
    'yemen', 'yemeni', 'oman', 'uae', 'qatar', 'bahrain', 'kuwait', 'hijazi', 'south levantine',
    'north levantine', 'levantine', 'gulf'
  ],
  'South Asia': [
    'south asia', 'india', 'indian', 'pakistan', 'pakistani', 'bangladesh', 'bangladeshi', 'sri lanka',
    'sri lankan', 'nepal', 'nepali', 'bhutan', 'maldives', 'afghanistan', 'afghan', 'kashmir', 'kashmiri',
    'bombay', 'mumbai', 'kolkata', 'madras', 'chennai', 'kerala', 'tamil nadu', 'punjab', 'sindh'
  ],
  'East Asia': [
    'east asia', 'china', 'chinese', 'mainland china', 'taiwan', 'taiwanese', 'hong kong', 'macau',
    'macao', 'japan', 'japanese', 'korea', 'korean', 'north korea', 'south korea', 'seoul', 'jeju',
    'gyeongsang', 'mongolia', 'mongolian', 'tibet', 'tibetan', 'cantonese', 'hokkien', 'mandarin',
    'wu', 'min', 'hakka', 'gan', 'xiang', 'jin', 'teochew', 'sichuanese', 'beijing', 'shanghai',
    'taiwanese mandarin', 'taiwanese hokkien', 'zhangzhou hokkien', 'quanzhou', 'xiamen', 'hainanese',
    'northeastern mandarin', 'northern mandarin', 'southern min', 'kansai', 'kagoshima', 'okinawan',
    'gangwon', 'jeolla', 'gyeonggi', 'chungcheong', 'chungcheongnam', 'chungcheongbuk'
  ],
  'Southeast Asia': [
    'southeast asia', 'vietnam', 'vietnamese', 'thailand', 'thai', 'laos', 'lao', 'cambodia', 'khmer',
    'burma', 'burmese', 'myanmar', 'malaysia', 'malaysian', 'singapore', 'singaporean', 'singlish',
    'manglish', 'indonesia', 'indonesian', 'philippines', 'philippine', 'filipino', 'tagalog', 'brunei',
    'penang', 'sabah', 'sarawak', 'east timor', 'timor'
  ],
  'Central Asia': [
    'central asia', 'kazakhstan', 'kazakh', 'kyrgyzstan', 'kyrgyz', 'uzbekistan', 'uzbek', 'turkmenistan',
    'turkmen', 'tajikistan', 'tajik', 'azerbaijan', 'azerbaijani', 'north azerbaijani', 'south azerbaijani',
    'armenia', 'armenian', 'georgia', 'georgian', 'caucasus', 'dagestan', 'chechnya', 'chechen'
  ],
  'Sub-Saharan Africa': [
    'sub-saharan africa', 'africa', 'african', 'south africa', 'south african', 'nigeria', 'nigerian',
    'ghana', 'ghanaian', 'kenya', 'kenyan', 'tanzania', 'tanzanian', 'uganda', 'ugandan', 'ethiopia',
    'ethiopian', 'eritrea', 'eritrean', 'somalia', 'somali', 'senegal', 'senegalese', 'cameroon',
    'cameroonian', 'ivory coast', 'côte d\'ivoire', 'mali', 'niger', 'chad', 'dr congo', 'congo',
    'democratic republic of the congo', 'angola', 'angolan', 'mozambique', 'mozambican', 'zambia',
    'zambian', 'zimbabwe', 'zimbabwean', 'malawi', 'rwanda', 'rwandan', 'burundi', 'sierra leone',
    'liberia', 'liberian', 'gambia', 'gambian', 'guinea', 'guinea-bissau', 'burkina faso', 'togo',
    'togolese', 'benin', 'beninese', 'madagascar', 'malagasy', 'botswana', 'namibia', 'namibian',
    'eswatini', 'swaziland', 'lesotho', 'mauritius', 'mauritian', 'seychelles', 'cape verde',
    'south sudan', 'southern africa', 'west africa', 'east africa', 'central africa', 'horn of africa'
  ],
  'North America': [
    'north america', 'north american', 'us', 'usa', 'united states', 'united states of america',
    'american', 'canada', 'canadian', 'quebec', 'ontario', 'british columbia', 'atlantic canada',
    'mexico', 'mexican', 'central america', 'central american', 'belize', 'costa rica', 'el salvador',
    'guatemala', 'honduras', 'nicaragua', 'panama', 'southern us', 'southern united states', 'new england',
    'new york', 'texas', 'florida', 'louisiana', 'california', 'inland northern american', 'aave',
    'african-american vernacular', 'african american vernacular', 'appalachia', 'appalachian', 'chicano',
    'midwest', 'midwestern', 'pacific northwest', 'hawaii' // Hawaii is Oceania; removed below
  ],
  'South America': [
    'south america', 'south american', 'latin america', 'latin american', 'latino', 'brazil', 'brazilian',
    'northeast brazil', 'south brazil', 'rio de janeiro', 'são paulo', 'sao paulo', 'minas gerais',
    'paraná', 'parana', 'argentina', 'argentine', 'bolivia', 'bolivian', 'chile', 'chilean', 'colombia',
    'colombian', 'ecuador', 'ecuadorian', 'paraguay', 'paraguayan', 'peru', 'peruvian', 'uruguay',
    'uruguayan', 'venezuela', 'venezuelan', 'guyana', 'guyanese', 'suriname', 'surinamese',
    'rioplatense', 'lunfardo'
  ],
  Caribbean: [
    'caribbean', 'west indies', 'cuba', 'cuban', 'puerto rico', 'puerto rican', 'dominican republic',
    'dominican', 'jamaica', 'jamaican', 'haiti', 'haitian', 'trinidad and tobago', 'trinidadian',
    'tobagonian', 'bahamas', 'bahamian', 'barbados', 'bajan', 'antigua', 'grenada', 'st lucia',
    'dominica', 'aruba', 'curaçao', 'curacao', 'martinique', 'guadeloupe'
  ],
  Oceania: [
    'oceania', 'australia', 'australian', 'new zealand', 'new zealander', 'new south wales', 'tasmania',
    'papua new guinea', 'papua new guinean', 'fiji', 'fijian', 'samoa', 'samoan', 'tonga', 'tongan',
    'tuvalu', 'kiribati', 'vanuatu', 'solomon islands', 'new caledonia', 'french polynesia', 'tahiti',
    'rapa nui', 'hawaii', 'hawaiian', 'pacific', 'norfolk island', 'niue', 'tokelau', 'cook islands'
  ]
};

// Build a lookup from normalised label keys to buckets.
const REGION_KEY_TO_BUCKETS = new Map();
const REGION_KEY_DISPLAY = new Map();
for (const [bucket, keys] of Object.entries(REGION_GROUPS)) {
  for (const key of keys) {
    const k = key.toLowerCase();
    if (k === 'hawaii') {
      // Hawaii is in Oceania, not North America.
      if (!REGION_KEY_TO_BUCKETS.has(k)) REGION_KEY_TO_BUCKETS.set(k, new Set());
      REGION_KEY_TO_BUCKETS.get(k).add('Oceania');
      REGION_KEY_DISPLAY.set(k, 'Hawaii');
      continue;
    }
    if (!REGION_KEY_TO_BUCKETS.has(k)) REGION_KEY_TO_BUCKETS.set(k, new Set());
    REGION_KEY_TO_BUCKETS.get(k).add(bucket);
    if (!REGION_KEY_DISPLAY.has(k)) {
      let d = key;
      if (key === 'us' || key === 'usa') d = 'US';
      else if (key === 'uk') d = 'UK';
      else if (key.length <= 3 && key === key.toUpperCase()) d = key.toUpperCase();
      else d = key.replace(/\b[a-z]/g, ch => ch.toUpperCase()).replace(/\bOf\b/g, 'of').replace(/\bAnd\b/g, 'and').replace(/\bThe\b/g, 'the').replace(/\bIn\b/g, 'in');
      REGION_KEY_DISPLAY.set(k, d);
    }
  }
}
// Prefer the canonical display from the tag token where possible.
const REGION_DISPLAY_OVERRIDES = {
  us: 'US', usa: 'US', uk: 'UK', 'el salvador': 'El Salvador', 'south-africa': 'South Africa',
  'new-zealand': 'New Zealand', 'costa-rica': 'Costa Rica', 'puerto-rico': 'Puerto Rico',
  'dominican-republic': 'Dominican Republic', 'trinidad-and-tobago': 'Trinidad and Tobago',
  'northern-ireland': 'Northern Ireland', 'southern-us': 'Southern US', 'new-south-wales': 'New South Wales',
  'latin-america': 'Latin America', 'south-america': 'South America', 'central-america': 'Central America',
  'el-salvador': 'El Salvador', 'aave': 'AAVE', 'multicultural-london-english': 'Multicultural London English',
  'british-columbia': 'British Columbia', 'atlantic-canada': 'Atlantic Canada', 'inland-northern-american': 'Inland Northern American',
  'rio-de-janeiro': 'Rio de Janeiro', 'são-paulo': 'São Paulo', 'minas-gerais': 'Minas Gerais',
  'new-south-wales': 'New South Wales', 'papua-new-guinea': 'Papua New Guinea', 'guinea-bissau': 'Guinea-Bissau',
  'south-korea': 'South Korea', 'north-korea': 'North Korea', 'south-lebanese': 'South Lebanon'
};

function displayRegionLabel(raw) {
  const k = raw.toLowerCase();
  if (REGION_DISPLAY_OVERRIDES[k]) return REGION_DISPLAY_OVERRIDES[k];
  if (/^[A-Z]{2,5}$/.test(raw)) return raw;
  return raw.replace(/-/g, ' ').replace(/\b[a-z]/g, ch => ch.toUpperCase());
}

function labelRegionBuckets(raw) {
  const k = raw.toLowerCase().replace(/_/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const set = new Set();
  const direct = REGION_KEY_TO_BUCKETS.get(k);
  if (direct) for (const b of direct) set.add(b);
  // Multi-word labels such as "chiefly US and Canada".
  if (!direct && /\s/.test(k)) {
    for (const key of REGION_KEY_TO_BUCKETS.keys()) {
      if (key.length < 2) continue;
      const re = new RegExp('(^|[^a-z])' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z])');
      if (re.test(k)) for (const b of REGION_KEY_TO_BUCKETS.get(key)) set.add(b);
    }
  }
  return set;
}

let _languageNameKeys = null;
function languageNameKeys() {
  if (_languageNameKeys) return _languageNameKeys;
  const { config } = languageLookup();
  _languageNameKeys = new Set();
  for (const cfg of config.languages || []) {
    _languageNameKeys.add(cfg.name.toLowerCase());
    _languageNameKeys.add(String(cfg.kaikki || '').toLowerCase());
    for (const d of cfg.dedupe || []) _languageNameKeys.add(d.toLowerCase());
  }
  return _languageNameKeys;
}

function extractRegions(tags, tlbPhrases, languageName) {
  const labels = [];
  const buckets = new Set();
  const langKeys = languageNameKeys();
  const ownLang = String(languageName || '').toLowerCase();
  const isLanguageTag = raw => {
    const k = String(raw || '').toLowerCase();
    return k === ownLang || langKeys.has(k);
  };
  const addLabel = raw => {
    const t = String(raw || '').trim();
    if (!t || isLanguageTag(t)) return;
    const b = labelRegionBuckets(t);
    if (!b.size) return;
    for (const x of b) buckets.add(x);
    const d = displayRegionLabel(t);
    if (!labels.some(x => x.toLowerCase() === d.toLowerCase())) labels.push(d);
  };
  const regionTagRe = /^(?:US|UK|USA|Global|Europe|European|Commonwealth|Africa|Asia|Caribbean|Oceania|North-America|South-America|Latin-America|Central-America|South-Asia|East-Asia|Southeast-Asia|Central-Asia|Middle-East|North-Africa|Sub-Saharan-Africa|AAVE|Ireland|Scotland|Wales|England|Britain|Canada|Australia|New-Zealand|Mexico|Spain|Portugal|France|Germany|Austria|Switzerland|Belgium|Netherlands|Italy|Poland|Czechia|Slovakia|Hungary|Romania|Bulgaria|Greece|Turkey|Iran|Iraq|Syria|Lebanon|Israel|Palestine|Jordan|Egypt|Morocco|Algeria|Tunisia|Libya|Sudan|India|Pakistan|Bangladesh|Nepal|Sri-Lanka|Afghanistan|Kashmir|China|Taiwan|Hong-Kong|Macau|Japan|Korea|North-Korea|South-Korea|Mongolia|Tibet|Vietnam|Thailand|Laos|Cambodia|Burma|Myanmar|Malaysia|Singapore|Indonesia|Philippines|Brunei|Kazakhstan|Kyrgyzstan|Uzbekistan|Turkmenistan|Tajikistan|Azerbaijan|Armenia|Georgia|Russia|Ukraine|Belarus|Poland|Nigeria|Ghana|Kenya|South-Africa|Ethiopia|Somalia|Senegal|Cameroon|Congo|Rwanda|Botswana|Namibia|Zimbabwe|Zambia|Malawi|Tanzania|Uganda|Angola|Mozambique|Madagascar|Brazil|Argentina|Bolivia|Chile|Colombia|Ecuador|Paraguay|Peru|Uruguay|Venezuela|Guyana|Suriname|Cuba|Jamaica|Haiti|Puerto-Rico|Dominican-Republic|Trinidad-and-Tobago|Bahamas|Barbados|Belize|Costa-Rica|El-Salvador|Guatemala|Honduras|Nicaragua|Panama|Qatar|Kuwait|Oman|Yemen|Saudi-Arabia|Jordan|Fiji|Samoa|Tonga|Tuvalu|Kiribati|Vanuatu|New-Caledonia|Tasmania|Quebec|Ontario|British-Columbia|Louisiana|Texas|Florida|California|New-York|New-England|Southern-US|Northern-England|Southern-England|London|Cockney|Geordie|Bavaria|Tuscany|Sicily|Sardinia|Valencia|Balearic|Canary-Islands|Azores|Madeira|Quebec|Acadiana|Cajun|Yiddish|Hebrew|Arabic)$/i;
  function accept(raw) {
    if (!raw || isLanguageTag(raw)) return;
    if (!regionTagRe.test(raw)) {
      // Accept other known geography tags if they map to a bucket.
      const k = raw.toLowerCase();
      if (!REGION_KEY_TO_BUCKETS.has(k)) return;
    }
    addLabel(raw);
  }
  for (const t of tags || []) accept(t);
  for (const phrase of tlbPhrases || []) {
    // Check the whole phrase plus comma-separated pieces and simple "and" joins.
    const pieces = [phrase, ...phrase.split(/\s*,\s*/)];
    for (const piece of pieces) {
      const low = piece.toLowerCase();
      if (isLanguageTag(piece)) continue;
      if (REGION_KEY_TO_BUCKETS.has(low)) { addLabel(low); continue; }
      // Match known labels embedded in qualifier text, e.g. "chiefly US and Canada".
      const found = [];
      for (const key of REGION_KEY_TO_BUCKETS.keys()) {
        if (key.length < 2) continue;
        const re = new RegExp('(^|[^a-z])' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z])');
        if (re.test(low)) found.push(key);
      }
      // Longest labels first; avoid matching "guinea" inside "guinea-bissau".
      found.sort((a, b) => b.length - a.length);
      const chosen = [];
      for (const f of found) {
        if (chosen.some(c => c.includes(f) || f.includes(c))) continue;
        chosen.push(f);
      }
      for (const f of chosen) {
        const b = REGION_KEY_TO_BUCKETS.get(f);
        for (const x of b) buckets.add(x);
        const d = displayRegionLabel(f);
        if (!labels.some(x => x.toLowerCase() === d.toLowerCase())) labels.push(d);
      }
    }
  }
  const dialectal = (tags || []).some(t => ['dialectal', 'regional'].includes(String(t).toLowerCase()));
  const ordered = REGIONS.filter(r => buckets.has(r));
  let area = MISSING;
  if (labels.length) {
    const qualifiers = ['chiefly', 'mainly', 'mostly', 'originally', 'especially'].filter(q => (tags || []).map(t => String(t).toLowerCase()).includes(q));
    const q = qualifiers.length ? qualifiers[0] + ' ' : '';
    area = `Wiktionary labels this use as ${q}${joinHuman(labels.slice(0, 6))}.`;
  }
  return { buckets: ordered, labels, dialectal, area };
}

function joinHuman(items) {
  const arr = [...new Set(items.filter(Boolean))];
  if (arr.length <= 1) return arr[0] || '';
  if (arr.length === 2) return `${arr[0]} and ${arr[1]}`;
  return `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`;
}

// ---------------------------------------------------------------------------
// Etymology rewriting
// ---------------------------------------------------------------------------

function rewriteEtymology(raw) {
  let t = collapse(String(raw || ''));
  if (!t) return '';
  // The tree format is a compact list of ancestors with no sentence structure.
  if (/^Etymology tree\b/i.test(t)) {
    const m = t.match(/(?:Derived from|Inherited from|Borrowed from|From)\s+([^.;]{2,180})/i);
    if (!m) return '';
    t = m[0];
  }
  t = cleanBody(t);
  if (!t) return '';
  t = t.replace(/^Etymology tree\s*/i, '');
  let m;
  if ((m = t.match(/^Inherited from\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is inherited from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^(?:Learned borrowing|Borrowed) from\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    if (/^Learned/i.test(m[0])) return finishSentence(`The word is a learned borrowing from ${cleanBody(m[1])}`);
    return finishSentence(`The word is borrowed from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^Calque of\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is a calque of ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^Blend of\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is a blend of ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^(?:Verb-object\s+)?(?:Phonosemantic\s+)?[Cc]ompound of\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is a compound of ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^Clipping of\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is a clipped form of ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^Back-formation from\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is a back-formation from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^Deverbal from\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word comes from ${cleanBody(m[1])} as a deverbal form`);
  }
  if ((m = t.match(/^Derived from\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is derived from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^(?:Sino-Vietnamese|Sino-Korean) word from\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    const kind = /^Sino-Vietnamese/i.test(m[0]) ? 'Sino-Vietnamese' : 'Sino-Korean';
    return finishSentence(`The word is a ${kind} word formed from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^By surface analysis,?\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is formed from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^(?:Probably|Possibly) from\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    const word = /^Probably/i.test(m[0]) ? 'probably' : 'possibly';
    return finishSentence(`The word ${word} comes from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^Ultimately from\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word ultimately comes from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^From\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word comes from ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^A shortening of\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is a shortened form of ${cleanBody(m[1])}`);
  }
  if ((m = t.match(/^A reference to\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word refers to ${cleanBody(m[1])}`);
  }
  if (/^Unknown\b/i.test(t)) return 'The source says the origin is unknown.';
  if ((m = t.match(/^This etymology\b/i))) return '';
  if ((m = t.match(/^See\s+/i))) return '';
  // A few short descriptive openings can be rewritten with a real subject.
  if ((m = t.match(/^A\s+(.{2,60}?)\s+of\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    return finishSentence(`The word is a ${m[1]} of ${cleanBody(m[2])}`);
  }
  if ((m = t.match(/^An?\s+(.{2,200}?)(?:\.(?:\s|$)|$)/i))) {
    if (/\b(?:shortening|abbreviation|clipping|variant|alteration|eye dialect|misspelling|euphemism)\b/i.test(m[0])) {
      return '';
    }
  }
  return '';
}

// ---------------------------------------------------------------------------
// Dates and eras
// ---------------------------------------------------------------------------

const CENTURY_RANGES = [
  [5, 'Ancient (to 500 CE)'], [11, 'Early medieval (500–1100)'], [14, 'High medieval (1100–1400)'],
  [15, 'Late medieval (1400–1500)'], [17, 'Early modern (1500–1700)'], [18, '18th century (1700–1800)'],
  [19, '19th century (1800–1900)']
];

function eraForYear(year, qualifier) {
  const y = Number(year);
  if (y <= 500) return 'Ancient (to 500 CE)';
  if (y <= 1100) return 'Early medieval (500–1100)';
  if (y <= 1400) return 'High medieval (1100–1400)';
  if (y <= 1500) return 'Late medieval (1400–1500)';
  if (y <= 1700) return 'Early modern (1500–1700)';
  if (y <= 1800) return '18th century (1700–1800)';
  if (y <= 1900) return '19th century (1800–1900)';
  if (y <= 1945) return 'Early 20th century (1900–1945)';
  if (y <= 2000) return 'Post-war 20th century (1945–2000)';
  return 'Contemporary (2000–present)';
}

function eraForCentury(n, qualifier) {
  const c = Number(n);
  if (c <= 5) return 'Ancient (to 500 CE)';
  if (c <= 11) return 'Early medieval (500–1100)';
  if (c <= 14) return 'High medieval (1100–1400)';
  if (c <= 15) return 'Late medieval (1400–1500)';
  if (c <= 17) return 'Early modern (1500–1700)';
  if (c === 18) return '18th century (1700–1800)';
  if (c === 19) return '19th century (1800–1900)';
  if (c === 20) return (qualifier === 'early') ? 'Early 20th century (1900–1945)' : 'Post-war 20th century (1945–2000)';
  return 'Contemporary (2000–present)';
}

function ordinalSuffix(n) {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return 'th';
  return ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th';
}

function extractDateToken(sentence) {
  let m = sentence.match(/\b(early|mid|late)?\s*(\d{1,2})\s*(?:st|nd|rd|th)\s*(?:century|c\.)/i);
  if (m) {
    const qual = (m[1] || '').toLowerCase();
    const century = Number(m[2]);
    if (century >= 1 && century <= 21) {
      const label = (qual ? qual + ' ' : '') + century + ordinalSuffix(century) + ' century';
      return { period: label, era: eraForCentury(century, qual), kind: 'century', year: null };
    }
  }
  m = sentence.match(/(?:^|[^\d])((?:c\.|ca\.|circa)\s*)?(\d{4}|\d{3})(?:s)?\b/);
  if (m) {
    const year = Number(m[2]);
    if (year >= 500 && year <= 2029) {
      const approx = Boolean(m[1]);
      const decade = /s\b/.test(m[0]) ? 's' : '';
      return {
        period: (approx ? 'c. ' : '') + year + decade,
        era: eraForYear(year, ''),
        kind: 'year', year
      };
    }
  }
  return null;
}

function parseRefYear(ref) {
  const s = collapse(String(ref || ''));
  if (!s || /can we date this quote/i.test(s)) return null;
  const m = s.match(/^(?:\([^)]*\)\s*)?((?:c\.|ca\.|circa)\s*)?(\d{3,4})\b/);
  if (!m) return null;
  const y = Number(m[2]);
  if (y < 500 || y > 2029) return null;
  return { year: y, approx: Boolean(m[1]) };
}

function extractDateInfo(lines, relevantSenses) {
  // 1. Explicit first-attestation statements in etymology text. Only lines that
  // carry a relevant sense count; an explicit date for another part of speech
  // or another word on the page must not date this entry.
  const explicitRe = /\b(first\s+(?:attested|recorded|documented|known|used)|first\s+known\s+use|earliest\s+(?:attested|record|use|known)|attested\s+(?:in|since|from)|recorded\s+(?:in|since|from)|in\s+use\s+since|coined\s+(?:in|by)|attested\s+since|since\s+(?:the\s+)?(?:\d|early|mid|late))\b/i;
  const dateLines = relevantSenses && relevantSenses.length
    ? [...new Set(relevantSenses.map(s => s.line).filter(Boolean))]
    : lines;
  let bestExplicit = null;
  for (const line of dateLines) {
    const raw = String(line.etymology_text || '');
    if (!raw) continue;
    const sentences = raw.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
    for (const sentence of sentences) {
      if (!explicitRe.test(sentence)) continue;
      // Require a concrete year or century in the sentence.
      const token = extractDateToken(sentence);
      if (!token) continue;
      // Skip dates that belong to an ancestor language rather than this entry.
      if (/\b(?:earlier|ancestor|predecessor|cognate|compare|see also)\b/i.test(sentence) && !/\b(?:first\s+(?:attested|recorded|documented)|attested\s+since)\b/i.test(sentence)) continue;
      const cand = { ...token, sentence: cleanBody(sentence) };
      if (!bestExplicit) bestExplicit = cand;
      else if (token.year && bestExplicit.year && token.year < bestExplicit.year) bestExplicit = cand;
    }
  }
  if (bestExplicit) {
    const t = bestExplicit;
    const first_attested = t.kind === 'century'
      ? `Wiktionary dates the first recorded use to the ${t.period.replace(/\s+century$/, '')} century.`
      : `Wiktionary dates the first recorded use to ${t.period}.`;
    return {
      era: t.era,
      period: t.period,
      first_attested,
      kind: 'attested'
    };
  }
  // 2. Fallback: earliest dated quotation given in the relevant senses only.
  let earliest = null;
  for (const sense of relevantSenses || []) {
    for (const ex of sense.examples || []) {
      const parsed = parseRefYear(ex.ref);
      if (!parsed) continue;
      if (!earliest || parsed.year < earliest.year) earliest = parsed;
    }
  }
  if (earliest) {
    const y = earliest.year;
    return {
      era: eraForYear(y, ''),
      period: `${earliest.approx ? 'c. ' : ''}${y} (quoted example)`,
      first_attested: `Wiktionary's earliest dated quotation here is from ${earliest.approx ? 'around ' : ''}${y}.`,
      kind: 'quotation'
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Examples and slur targets
// ---------------------------------------------------------------------------

function cleanExampleText(text) {
  let s = collapse(stripHtml(decodeEntities(String(text || ''))));
  s = s.replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2');
  s = s.replace(/\u2014/g, ', ');
  s = collapse(s);
  return s;
}

function pickExample(selectedSenses, relevantSenses, entry) {
  const seen = new Set();
  const cands = [];
  const add = (sense, ex, isRelevant) => {
    const text = cleanExampleText(ex.text);
    if (!text || text.length < 8 || text.length > 280) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    if (/^\(?(?:quotations?|examples?)\)?$/i.test(text)) return;
    if (/^\([^)]{1,60}\)$/.test(text)) return;
    if (/https?:\/\//i.test(text)) return;
    if (/\{\{|\}\}/.test(text)) return;
    const translation = cleanExampleText(ex.translation || ex.english || '');
    const roman = cleanExampleText(ex.roman || '');
    let score = 0;
    if (isRelevant) score += 4;
    if (ex.type === 'example') score += 2;
    if (text.length >= 15 && text.length <= 180) score += 1;
    const head = entry.headword || '';
    if (head && text.toLowerCase().includes(head.toLowerCase())) score += 3;
    else if (/[\p{L}]/u.test(head)) {
      const first = head.normalize('NFC').slice(0, Math.min(4, head.length)).toLowerCase();
      if (first && text.toLowerCase().includes(first)) score += 1;
    }
    if (/^[A-Z0-9"'“‘(\[]/.test(text)) score += 1;
    if (/(?:^|[.!?]\s+)(?:It is |This is )/.test(text)) return;
    const glosses = (sense.glosses || []).map(cleanGloss).filter(Boolean);
    cands.push({ text, type: ex.type || '', ref: ex.ref || '', gloss: glosses[0] || '', translation, roman, score, len: text.length });
  };
  for (const s of relevantSenses) for (const ex of s.examples || []) add(s, ex, true);
  for (const s of selectedSenses) for (const ex of s.examples || []) add(s, ex, false);
  // Parents-only notes such as "(not vulgar)" are not usage examples.
  if (!cands.length) return null;
  cands.sort((a, b) => b.score - a.score || a.len - b.len);
  const best = cands[0];
  return best;
}

const TARGET_BAD_RE = /\b(?:form of|participle of|alternative form|misspelling|obsolete form|plural of|singular of|inflection of|clipping of|abbreviation of|eye dialect|pronunciation spelling|used in|used as a|equivalent to|see also|compare)\b/i;
const TARGET_THING_RE = /^(?:a |an |the )?(?:song|piece|word|term|phrase|name|place|country|city|region|language|dialect|accent|sound|thing|object|practice|belief|idea|food|drink|dance|slang|expression|type of|kind of|style of|form of|vaccine|medicine|drug|car|brand|product|company|organization|team|band|film|movie|book|game|software|app|website|flag|symbol|animal|dog|cat|pig|monkey|cow|snake|food|dish|clothing|garment|item|items)\b/i;
const TARGET_TAIL_BAD_RE = /(?:\b(?:of|to|for|with|in|on|at|by|as|from|about|into|than|or|and|a|an|the|who|that|which|whose)|[,;:])\s*$/i;
const TARGET_QUALIFIER_RE = /\b(?:used|dated|obsolete|slang|vulgar|chiefly|especially|literally|figuratively|derogatory|offensive|rare|archaic|dialectal|regional|informal|colloquial|now|sometimes|usually|often|rarely|euphemistic|humorous)\b/i;
const TARGET_STOP_SEG_RE = /^(?:especially|notably|typically|usually|chiefly|mainly|mostly|often|sometimes|now|historically|formerly|originally|in particular|particularly|or|and\/or|also|compare|equivalent|see|used|literally|figuratively|a|an|the|including|such as)\b/i;

function trimTarget(np) {
  let s = collapse(np).replace(/^[,;:\s]+|[,;:\s]+$/g, '');
  if (TARGET_TAIL_BAD_RE.test(s)) {
    const idx = s.search(/\s+who\s+/i);
    if (idx > 0) s = s.slice(0, idx).trim();
  }
  s = s.replace(/[,;:\s]+$/g, '').replace(/\s+(?:who|that|which|whose)$/i, '').trim();
  return s;
}

function slurTargetFromGloss(gloss) {
  let g = cleanGloss(gloss);
  if (!g || g.length < 2) return '';
  if (TARGET_BAD_RE.test(g)) return '';
  let m;
  // A bare synonym list such as "Chink, Chinese" or "Japan, ญี่ปุ่น". Use the
  // last Latin-script item, which is the neutral target rather than the slur
  // word itself, and never add a plural "s" to a place name.
  const firstClause = g.split(/[;.](?:\s|$)/)[0].trim();
  if (/^[^,]{1,50},\s*[^,]{1,50}$/u.test(firstClause)) {
    const parts = firstClause.split(',').map(x => x.trim()).filter(Boolean);
    const latin = parts.filter(p => /^[A-Za-z][A-Za-z' -]*$/.test(p));
    if (latin.length) return latin[latin.length - 1];
  }
  // A plural group phrase such as "Turkish people; used as an insult".
  if ((m = g.match(/^((?:a |an )?[A-Z][\p{L}-]*(?:\s+[a-z][\p{L}-]*){0,4}?\s+(?:people|persons?|men|women|man|woman|folks?|nationals?))\b/u))) {
    if (!TARGET_BAD_RE.test(m[1]) && !TARGET_THING_RE.test(m[1])) return m[1].trim();
  }
  // A parenthetical target after a list of synonyms or a definition, for
  // example "a mudslime, a muzzie, a Mahometist (a Muslim)" or
  // "a hooknose (Jew)".
  for (const pm of g.matchAll(/\(([^()]{1,60})\)/g)) {
    const p = pm[1].trim();
    if (!/^(?:a |an |the |[A-Z])/.test(p)) continue;
    if (TARGET_BAD_RE.test(p) || TARGET_THING_RE.test(p) || TARGET_QUALIFIER_RE.test(p)) continue;
    if (/\b(?:used|dated|obsolete|slang|vulgar|chiefly|especially|literally|figuratively)\b/i.test(p)) continue;
    return p;
  }
  if ((m = g.match(/^(?:derogatory\s+|offensive\s+)?(?:pejorative|term|slur|insult|name|word)(?:\s+of\s+abuse)?\s+(?:for|of|against|aimed at|referring to|used for)\s+(a|an|any|the)?\s*(.+?)(?:[,.;]|$)/i))) {
    const art = m[1] ? m[1].toLowerCase() + ' ' : '';
    const t = trimTarget(m[2]);
    if (t && t.length <= 90 && !TARGET_BAD_RE.test(t) && !TARGET_THING_RE.test(art + t)) return art + t;
  }
  if ((m = g.match(/^(a|an)\s+(.+)$/i))) {
    const firstSentence = m[2].split(/[.;](?:\s|$)/)[0];
    const segs = firstSentence.split(/,\s*/);
    let np = segs[0];
    for (let i = 1; i < segs.length; i += 1) {
      const seg = segs[i];
      if (TARGET_STOP_SEG_RE.test(seg) || TARGET_QUALIFIER_RE.test(seg)) break;
      if ((np + ', ' + seg).length > 95) break;
      np += ', ' + seg;
    }
    np = trimTarget(np.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' '));
    if (!np || np.length > 95 || TARGET_BAD_RE.test(np)) return '';
    const full = m[1].toLowerCase() + ' ' + np;
    if (TARGET_THING_RE.test(full) || TARGET_TAIL_BAD_RE.test(full)) return '';
    if (/^person who\b/i.test(np)) return 'people who ' + np.replace(/^person who\s+/i, '');
    return full;
  }
  if ((m = g.match(/^([A-Z][\p{L}-]*(?:\s+[A-Z][\p{L}-]*){0,3})(?:[,.;(]|$)/u))) {
    if (!TARGET_BAD_RE.test(m[1]) && !TARGET_THING_RE.test(m[1]) && m[1].length <= 60) return m[1].trim();
  }
  if ((m = g.match(/^((?:any|the)\s+[\p{L}-]+(?:\s+[\p{L}-]+){0,4})(?:[,.;(]|$)/u)) && /^any\s+/i.test(m[1])) {
    if (!TARGET_BAD_RE.test(m[1]) && !TARGET_THING_RE.test(m[1])) return m[1].trim();
  }
  return '';
}

function extractSlurTarget(relevantSenses, categories) {
  const glosses = [];
  for (const s of relevantSenses) {
    for (const g of s.glosses || []) {
      const cleaned = cleanGloss(g);
      if (cleaned) glosses.push(cleaned);
    }
  }
  for (const g of glosses) {
    const t = slurTargetFromGloss(g);
    if (t) {
      const first = glosses[0] || g;
      const target = t.replace(/^(a|an|the|any)\s+/i, m => m.toLowerCase());
      return { target, gloss: first };
    }
  }
  // Some entries state the target in a definition after an explanatory preface.
  for (const g of glosses) {
    const m = g.match(/\b(?:slur|insult|term of abuse)\s+(?:for|against|aimed at)\s+([^,.;]{2,80})/i);
    if (m && !TARGET_BAD_RE.test(m[1])) {
      return { target: m[1].trim(), gloss: glosses[0] };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Main signal extraction for one entry
// ---------------------------------------------------------------------------

const MATCH_STOP = new Set(['a', 'an', 'the', 'to', 'of', 'or', 'and', 'in', 'on', 'with', 'for', 'as', 'is', 'be', 'by', 'at', 'from', 'that', 'this', 'it', 'one', 'used', 'use']);

function matchTokens(text) {
  return collapse(String(text == null ? '' : text)).normalize('NFC').toLowerCase()
    .replace(/[.,;:!?'"“”‘’()[\]{}]/g, ' ').split(/\s+/)
    .filter(t => t && !MATCH_STOP.has(t));
}

function matchSensesByLiteral(senses, literal) {
  const lit = new Set(matchTokens(literal));
  if (!lit.size) return [];
  const scored = senses.map(s => {
    const g = new Set(matchTokens((s.glosses || []).join(' ; ')));
    if (!g.size) return { sense: s, score: 0 };
    const overlap = [...lit].filter(t => g.has(t)).length;
    return { sense: s, score: overlap / Math.max(lit.size, 1) };
  }).filter(x => x.score >= 0.4).sort((a, b) => b.score - a.score);
  if (!scored.length) return [];
  const best = scored[0].score;
  return scored.filter(x => x.score >= best - 0.05).map(x => x.sense);
}

// Gloss-derived extras have no warning tag on the cited sense. The meaning
// wording sets the rating base, while the page still shows only real source
// labels in its tags.
function inferSeverityFromDefinition(entry) {
  const types = new Set(entry.types || []);
  const literal = String(entry.literal || '');
  if (/\b(?:fuck\w*|shit\w*|cock|cunt|dick|pussy|ass(?:hole)?|bastard|bitch|whore|slut|dickhead|motherfuck\w*|penis|vagina|masturbat\w*|prostitut\w*|buttsex|buttfuck)\b/i.test(literal)) return ['vulgar'];
  if (types.has('Sexual') || types.has('Anatomical') || types.has('Scatological')) return ['vulgar'];
  if (types.has('Insult')) return ['derogatory'];
  if (types.has('Oath') || types.has('Blasphemy')) return ['offensive'];
  return ['derogatory'];
}

function extractSignals(entry, lines) {
  const entryPos = new Set(entry.pos || []);
  let selectedLines = lines.filter(line => {
    const p = POS_TO_OURS[String(line.pos || '').toLowerCase()];
    return p && entryPos.has(p);
  });
  if (!selectedLines.length) selectedLines = lines.slice();
  if (!selectedLines.length) return null;

  const wrapSenses = linesFilter => {
    const out = [];
    for (const line of linesFilter) {
      for (const s of line.senses || []) {
        const tags = (s.tags || []).map(t => String(t).toLowerCase());
        const glosses = (s.glosses || []).map(cleanGloss).filter(Boolean);
        out.push({ line, tags, rawTags: s.raw_tags || [], glosses, examples: s.examples || [], raw: s });
      }
    }
    return out;
  };
  let selectedSenses = wrapSenses(selectedLines);
  if (!selectedSenses.length) return null;
  let relevantSenses = selectedSenses.filter(s => s.tags.some(t => SEVERITY_TAGS.includes(t)));
  if (!relevantSenses.length) {
    // The tag page may attach the sense to a part of speech that differs from
    // the JSONL line. Check the whole page before falling back to the gloss.
    const allSenses = wrapSenses(lines);
    const allRelevant = allSenses.filter(s => s.tags.some(t => SEVERITY_TAGS.includes(t)));
    if (allRelevant.length) {
      selectedLines = lines.slice();
      selectedSenses = allSenses;
      relevantSenses = allRelevant;
    }
  }
  if (!relevantSenses.length) {
    // Gloss-derived entries have only a register label on the cited sense, so
    // match the source sense to the definition shown on the page.
    const matched = matchSensesByLiteral(selectedSenses, entry.literal);
    relevantSenses = matched.length ? matched : selectedSenses.slice(0, 1);
  }
  const hasSourceSeverity = relevantSenses.some(s => s.tags.some(t => SEVERITY_TAGS.includes(t)));
  if (!hasSourceSeverity && !entry.slur) {
    const inferred = inferSeverityFromDefinition(entry);
    if (inferred.length) for (const s of relevantSenses) s.inferredSeverity = inferred;
  }

  const relevantLines = [...new Set(relevantSenses.map(s => s.line).filter(Boolean))];
  const tlbPhrases = [];
  for (const line of (relevantLines.length ? relevantLines : selectedLines)) {
    for (const ht of line.head_templates || []) {
      if (ht.name !== 'tlb' || !ht.expansion) continue;
      const inner = String(ht.expansion).replace(/^\(|\)$/g, '');
      for (const piece of inner.split(/\s*,\s*/)) {
        const p = piece.trim();
        if (!p || /^Vulgar Latin$/i.test(p)) continue;
        if (/(?:vulgar|offensive|derogatory|slur|taboo|slang|colloquial|informal|formal|literary|archaic|dated|obsolete|mildly|somewhat|slightly|strongly|very|extremely|humorous|euphemistic|regional|dialectal|rare|uncommon|ethnic|religious|racial|pejorative|impolite)/i.test(p)) {
          if (!tlbPhrases.includes(p)) tlbPhrases.push(p);
        }
      }
    }
  }

  const allTags = new Set();
  for (const s of selectedSenses) for (const t of s.tags) allTags.add(t);
  const relevantTags = new Set();
  for (const s of relevantSenses) for (const t of s.tags) relevantTags.add(t);

  const regions = extractRegions([...relevantTags], tlbPhrases, entry.language);
  const example = pickExample(selectedSenses, relevantSenses, entry);
  const categories = new Set();
  for (const line of selectedLines) for (const c of line.categories || []) categories.add(c);
  const slurTarget = entry.slur ? extractSlurTarget(relevantSenses, categories) : null;

  // Etymology: prefer a line that carries a relevant sense.
  let etys = [];
  for (const line of selectedLines) {
    if (!line.etymology_text) continue;
    const hasRel = (line.senses || []).some(s => (s.tags || []).some(t => SEVERITY_TAGS.includes(String(t).toLowerCase())));
    etys.push({ text: line.etymology_text, hasRel });
  }
  etys.sort((a, b) => (b.hasRel ? 1 : 0) - (a.hasRel ? 1 : 0));
  let etymology = '';
  for (const x of etys) {
    const r = rewriteEtymology(x.text);
    if (r) { etymology = r; break; }
  }
  const date = extractDateInfo(selectedLines, relevantSenses);

  const phrasePOS = entry.pos || [];
  const isPhrase = phrasePOS.some(p => ['Phrase', 'Proverb', 'Prepositional phrase'].includes(p)) || /\s/.test(entry.headword || '');
  const isCompound = /\b(?:compound of|blend of|verb-object compound|phonosemantic compound)\b/i.test(etys.map(x => x.text).join(' ')) || (entry.origins || []).includes('Compound');
  const archaic = [...relevantTags].some(t => ['archaic', 'obsolete'].includes(t));

  return {
    selectedLines, selectedSenses, relevantSenses, tlbPhrases,
    totalSenses: selectedSenses.length,
    relevantCount: relevantSenses.length,
    tagsAll: [...allTags], tagsRelevant: [...relevantTags],
    regions, example, etymology: etymology || null, date, slurTarget,
    isPhrase, isCompound, isSlur: Boolean(entry.slur) || relevantSenses.some(s => s.tags.includes('slur')),
    archaic: Boolean(archaic)
  };
}

module.exports = {
  SEVERITY_TAGS, headKey, buildEntryUrlMap, loadLines, extractSignals,
  rewriteEtymology, extractRegions, cleanGloss, cleanExampleText,
  extractSlurTarget, eraForYear, eraForCentury, parseRefYear, joinHuman,
  sentenceCase, finishSentence, collapse
};
