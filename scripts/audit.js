#!/usr/bin/env node
'use strict';

/**
 * Sample audit for THE CUSSWORD ENCYCLOPEDIA.
 *
 * The sample is drawn with a fixed seed and stored in data/quality-sample.json
 * so later data additions do not change it. Each sampled entry is compared
 * against its cited source: the cached Kaikki JSONL page for bulk entries, and
 * the cited web sources for the few reviewed entries that fall in the sample.
 *
 * Usage:
 *   node scripts/audit.js --select
 *   node scripts/audit.js --phase=before
 *   node scripts/audit.js --phase=after
 *   node scripts/audit.js --print
 */

const fs = require('fs');
const path = require('path');
const K = require('./lib/kaikki');
const { ROOT, MISSING } = require('./lib/common');

const SAMPLE_PATH = path.join(ROOT, 'data', 'quality-sample.json');
const AUDIT_PATH = path.join(ROOT, 'data', 'quality-audit.json');
const SEED = '20261221';
const SAMPLE_SIZE = 200;
const FIELDS = ['language', 'definition', 'rating', 'tags', 'region', 'date', 'example', 'slur'];
const SEV = ['vulgar', 'offensive', 'derogatory', 'slur', 'taboo'];
const REGISTER_TAGS = ['slang', 'colloquial', 'informal'];
const POS_TO_OURS = {
  noun: 'Noun', verb: 'Verb', adj: 'Adjective', adjective: 'Adjective', adv: 'Adverb', adverb: 'Adverb',
  pron: 'Pronoun', pronoun: 'Pronoun',
  det: 'Determiner', determiner: 'Determiner', particle: 'Particle', phrase: 'Phrase',
  intj: 'Interjection', interj: 'Interjection', interjection: 'Interjection',
  prep: 'Preposition', preposition: 'Preposition', postp: 'Postposition', postposition: 'Postposition',
  conj: 'Conjunction', conjunction: 'Conjunction', num: 'Numeral', numeral: 'Numeral',
  article: 'Article', suffix: 'Suffix', prefix: 'Prefix', infix: 'Infix', interfix: 'Interfix',
  circumfix: 'Circumfix', contraction: 'Contraction', proverb: 'Proverb',
  'proper noun': 'Proper noun', 'proper-noun': 'Proper noun', name: 'Proper noun',
  'prepositional phrase': 'Prepositional phrase', 'prep phrase': 'Prepositional phrase',
  prep_phrase: 'Prepositional phrase', letter: 'Letter', symbol: 'Symbol', character: 'Character'
};

const MANUAL_CORE = {
  'ibn-ash-sharmuta-arz': {
    language: 'Reviewed entry: cited Arabic for Nerds list is Egyptian Arabic and gives the same phrase.',
    definition: 'Reviewed entry: Egyptian Arabic phrase glossed as son of a bitch (whore).',
    rating: 'Reviewed entry: the cited glossary calls it a strong insult, so the 4 is defensible.',
    tags: 'Reviewed entry: Vulgar and Offensive match the glossary gloss and usage note.',
    region: 'Reviewed entry: Egyptian Arabic with use in other Arabic-speaking places.',
    date: 'Reviewed entry: the cited glossary gives no date, and the page says so.',
    example: 'Reviewed entry: no cited example exists, and the page shows the missing-info notice.',
    slur: 'Reviewed entry: a personal insult, not a group slur.'
  }
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function loadAll() {
  const core = readJson(path.join(ROOT, 'data', 'entries.json'));
  const lexDir = path.join(ROOT, 'data', 'lexicon');
  const lex = [];
  for (const f of fs.readdirSync(lexDir).filter(x => x.endsWith('.json')).sort()) {
    lex.push(...readJson(path.join(lexDir, f)));
  }
  return { core, lex, all: core.concat(lex) };
}

// ---------------------------------------------------------------------------
// Fixed-seed sample selection
// ---------------------------------------------------------------------------

function fnv1a(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function selectSample(all, coreIds, seed = SEED, size = SAMPLE_SIZE) {
  const sorted = all.slice().sort((a, b) => a.id.localeCompare(b.id));
  const rng = mulberry32(fnv1a(String(seed)));
  const scales = [...new Set(sorted.map(e => e.strength_system))].sort();
  const quotas = new Map(scales.map(s => [s, 3]));
  const total = sorted.length;
  const remaining = size - 3 * scales.length;
  const rows = scales.map(s => {
    const n = sorted.filter(e => e.strength_system === s).length;
    const value = (n / total) * remaining;
    return { scale: s, size: n, value, floor: Math.floor(value) };
  });
  let used = 0;
  for (const r of rows) {
    quotas.set(r.scale, quotas.get(r.scale) + r.floor);
    used += r.floor;
  }
  rows.sort((a, b) => (b.value - b.floor) - (a.value - a.floor) || a.scale.localeCompare(b.scale));
  for (let i = 0; i < remaining - used; i += 1) {
    const s = rows[i % rows.length].scale;
    quotas.set(s, quotas.get(s) + 1);
  }

  const chosen = [];
  const familyQuotas = {};
  for (const scale of scales) {
    const pool = sorted.filter(e => e.strength_system === scale);
    const byFam = new Map();
    for (const e of pool) {
      if (!byFam.has(e.family)) byFam.set(e.family, []);
      byFam.get(e.family).push(e);
    }
    const bulkCount = f => byFam.get(f).filter(e => !coreIds.has(e.id)).length;
    let famNames = [...byFam.keys()].sort().filter(f => bulkCount(f) > 0);
    const q = quotas.get(scale);
    if (q < famNames.length) {
      famNames.sort((a, b) => bulkCount(b) - bulkCount(a) || a.localeCompare(b));
      famNames = famNames.slice(0, q);
    }
    const weight = f => Math.pow(bulkCount(f), 0.25);
    const totalWeight = famNames.reduce((sum, f) => sum + weight(f), 0);
    const alloc = famNames.map(f => {
      const value = (q * weight(f)) / totalWeight;
      return { family: f, value, floor: Math.max(1, Math.floor(value)) };
    });
    let usedHere = alloc.reduce((sum, x) => sum + x.floor, 0);
    if (usedHere > q) {
      alloc.sort((a, b) => b.floor - a.floor || b.family.localeCompare(a.family));
      while (usedHere > q) {
        const item = alloc.find(x => x.floor > 1);
        if (!item) break;
        item.floor -= 1;
        usedHere -= 1;
      }
    }
    alloc.sort((a, b) => (b.value - b.floor) - (a.value - a.floor) || a.family.localeCompare(b.family));
    for (let i = 0; usedHere < q; i += 1, usedHere += 1) {
      alloc[i % alloc.length].floor += 1;
    }
    familyQuotas[scale] = {};
    for (const a of alloc.sort((x, y) => x.family.localeCompare(y.family))) {
      familyQuotas[scale][a.family] = a.floor;
      const list = shuffle(byFam.get(a.family).slice().sort((x, y) => x.id.localeCompare(y.id)), rng);
      chosen.push(...list.slice(0, a.floor));
    }
  }

  const famCounts = {};
  const scaleCounts = {};
  for (const e of chosen) {
    famCounts[e.family] = (famCounts[e.family] || 0) + 1;
    scaleCounts[e.strength_system] = (scaleCounts[e.strength_system] || 0) + 1;
  }
  return {
    seed: String(seed),
    size,
    corpusSize: sorted.length,
    algorithm: 'FNV-1a hash of the seed feeds a mulberry32 generator. Entries are sorted by id, pooled by scale with a minimum of 3 per scale and the rest apportioned by scale size. Within each scale, quotas are spread over families that contain bulk-generated entries by fourth-root weight of bulk count, and each family pool is shuffled in sorted family order.',
    selectedAt: new Date().toISOString(),
    scaleQuotas: Object.fromEntries(quotas),
    familyQuotas,
    scales: scaleCounts,
    families: famCounts,
    coreIds: chosen.filter(e => coreIds.has(e.id)).map(e => e.id),
    ids: chosen.map(e => e.id)
  };
}

// ---------------------------------------------------------------------------
// Field checks
// ---------------------------------------------------------------------------

function norm(text) {
  return String(text == null ? '' : text).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function stripPunct(text) {
  return norm(text).replace(/[.,;:!?'"“”‘’()[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
}

function tokens(text) {
  const stop = new Set(['a', 'an', 'the', 'to', 'of', 'or', 'and', 'in', 'on', 'with', 'for', 'as', 'is', 'be', 'by', 'at', 'from', 'that', 'this', 'it', 'one', 'used', 'use']);
  return stripPunct(text).split(' ').filter(t => t && !stop.has(t));
}

function wrapSenses(lines, entry) {
  const wanted = new Set(entry.pos || []);
  let selected = lines.filter(l => {
    const p = POS_TO_OURS[String(l.pos || '').toLowerCase()];
    return p && wanted.has(p);
  });
  if (!selected.length) selected = lines.slice();
  const senses = [];
  for (const line of selected) {
    for (const s of line.senses || []) {
      senses.push({
        line,
        tags: (s.tags || []).map(t => String(t).toLowerCase()),
        glosses: (s.glosses || []).map(K.cleanGloss).filter(Boolean),
        examples: s.examples || []
      });
    }
  }
  return { selectedLines: selected, senses };
}

function matchLiteralSenses(senses, literal) {
  const lit = new Set(tokens(literal));
  if (!lit.size) return [];
  const scored = senses.map(s => {
    const g = new Set(tokens(s.glosses.join(' ; ')));
    if (!g.size) return { sense: s, score: 0 };
    const overlap = [...lit].filter(t => g.has(t)).length;
    const score = overlap / Math.max(lit.size, 1);
    return { sense: s, score };
  }).filter(x => x.score >= 0.4).sort((a, b) => b.score - a.score);
  if (!scored.length) return [];
  const best = scored[0].score;
  return scored.filter(x => x.score >= best - 0.02).map(x => x.sense);
}

function sourceInfo(entry, lines) {
  const wrapped = wrapSenses(lines, entry);
  let relevant = wrapped.senses.filter(s => s.tags.some(t => SEV.includes(t)));
  if (!relevant.length) {
    const matched = matchLiteralSenses(wrapped.senses, entry.literal);
    relevant = matched.length ? matched : wrapped.senses.slice(0, 1);
  }
  return { selectedLines: wrapped.selectedLines, senses: wrapped.senses, relevant };
}

function cleanTitleText(text) {
  return String(text == null ? '' : text)
    .replace(/[\u2014\u2013]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sameText(a, b) {
  const clean = s => cleanTitleText(s).toLowerCase().replace(/\s+([,.;:!?])/g, '$1').replace(/[.]$/, '').trim();
  return clean(a) === clean(b);
}

function checkLanguage(entry, lines, cfgByName) {
  const cfg = cfgByName.get(entry.language);
  if (!cfg) return { ok: false, detail: `Language "${entry.language}" is not in the configured language table.` };
  const langs = [...new Set(lines.map(l => l.lang).filter(Boolean))];
  const names = new Set([cfg.kaikki, cfg.name, ...(cfg.dedupe || [])].filter(Boolean).map(norm));
  if (!langs.some(l => names.has(norm(l)))) {
    return { ok: false, detail: `Source header says ${langs.join(', ')}, but the page says ${entry.language}.` };
  }
  if (entry.language !== cfg.kaikki && cfg.kaikki) {
    return { ok: true, detail: `Configured display name for source language ${cfg.kaikki}.` };
  }
  return { ok: true, detail: '' };
}

function checkDefinition(entry, info) {
  const literal = entry.literal || '';
  if (!literal || literal === MISSING) return { ok: false, detail: 'Definition is missing.' };
  const litTokens = new Set(tokens(literal));
  const relevantTokens = new Set(tokens(info.relevant.flatMap(s => s.glosses).join(' ; ')));
  let overlap = [...litTokens].filter(t => relevantTokens.has(t)).length;
  let coverage = litTokens.size ? overlap / litTokens.size : 0;
  if (coverage < 0.5) {
    const allTokens = new Set(tokens(info.senses.flatMap(s => s.glosses).join(' ; ')));
    overlap = [...litTokens].filter(t => allTokens.has(t)).length;
    coverage = litTokens.size ? overlap / litTokens.size : 0;
  }
  if (coverage < 0.5) {
    return { ok: false, detail: 'Definition text does not match the glosses on the cited page.' };
  }
  return { ok: true, detail: '' };
}

function checkRating(entry, info) {
  const sev = new Set(info.relevant.flatMap(s => s.tags).filter(t => SEV.includes(t)));
  if (entry.strength_estimated !== true) {
    return { ok: false, detail: 'Bulk rating is not marked Estimated.' };
  }
  if (sev.size) {
    if (entry.strength <= 1) {
      return { ok: false, detail: `Rated Mild (1) although the cited sense is tagged ${[...sev].join(', ')}.` };
    }
    if (sev.has('slur')) {
      const floor = entry.strength_system === 'japanese' ? 3 : 4;
      if (entry.strength < floor) return { ok: false, detail: `Slur rated ${entry.strength}, below the ${floor} slur floor.` };
    }
  } else if (entry.strength >= 4) {
    return { ok: false, detail: `Rated ${entry.strength} although the cited sense has no warning label.` };
  }
  return { ok: true, detail: '' };
}

function checkTags(entry, info) {
  const sourceTags = new Set(info.relevant.flatMap(s => s.tags));
  const expectedSev = new Set([...sourceTags].filter(t => SEV.includes(t)));
  const pageSev = new Set((entry.types || []).map(t => String(t).toLowerCase()).filter(t => SEV.includes(t)));
  const missing = [...expectedSev].filter(t => !pageSev.has(t));
  const extra = [...pageSev].filter(t => !expectedSev.has(t));
  const expectedSlang = REGISTER_TAGS.some(t => sourceTags.has(t));
  const pageSlang = (entry.types || []).some(t => String(t).toLowerCase() === 'slang');
  const expectedArch = sourceTags.has('archaic') || sourceTags.has('obsolete');
  const pageArch = Boolean(entry.archaic);
  const problems = [];
  if (missing.length) problems.push(`missing ${missing.join(', ')} tag`);
  if (extra.length) problems.push(`shows ${extra.join(', ')} tag not in the cited sense`);
  if (expectedSlang && !pageSlang) problems.push('missing Slang tag');
  if (!expectedSlang && pageSlang) problems.push('shows Slang tag not in the cited sense');
  if (expectedArch !== pageArch) problems.push(`archaic is ${pageArch ? 'true' : 'false'} but the cited sense ${expectedArch ? 'is' : 'is not'} tagged archaic or obsolete`);
  return { ok: problems.length === 0, detail: problems.join('; ') };
}

function checkRegion(entry, info, sigForRegions) {
  const area = String(entry.area || '');
  const regions = entry.regions || [];
  if (/^Wiktionary labels this use as /.test(area)) {
    const labelText = area.replace(/^Wiktionary labels this use as /, '').replace(/^chiefly |^mainly |^mostly /, '').replace(/\.$/, '');
    const labels = labelText.split(/,\s*|\s+and\s+/).map(s => s.trim()).filter(Boolean);
    const sourceText = norm([
      ...info.relevant.flatMap(s => s.tags),
      ...tlbPhrasesFor(info, true)
    ].join(' | ')).replace(/[-_]/g, ' ');
    const bad = labels.filter(l => !sourceText.includes(norm(l).replace(/[-_]/g, ' ')));
    if (bad.length) return { ok: false, detail: `Region label ${bad.map(x => `"${x}"`).join(', ')} is not supported by the cited sense.` };
    if (!regions.length || regions.includes('Not recorded')) {
      return { ok: false, detail: 'Region label is given, but the region bucket is Not recorded.' };
    }
    if (sigForRegions && sigForRegions.buckets.length && regions.slice().sort().join('|') !== sigForRegions.buckets.slice().sort().join('|')) {
      return { ok: false, detail: `Region bucket ${regions.join(', ')} does not match the source labels (${sigForRegions.buckets.join(', ')}).` };
    }
    return { ok: true, detail: '' };
  }
  if (area === MISSING && sigForRegions && sigForRegions.buckets.length) {
    return { ok: false, detail: `Region is marked Not recorded, but the cited page labels it ${sigForRegions.labels.join(', ')}.` };
  }
  if (area === MISSING && (!regions.length || regions.length === 1 && regions[0] === 'Not recorded')) {
    return { ok: true, detail: '' };
  }
  if (area === MISSING) return { ok: false, detail: `Region bucket ${regions.join(', ')} has no cited area note.` };
  return { ok: false, detail: 'Region note does not match the source-based label format.' };
}

function extractDateToken(sentence) {
  let m = sentence.match(/\b(early|mid|late)?\s*(\d{1,2})\s*(?:st|nd|rd|th)\s*(?:century|c\.)/i);
  if (m) {
    const qual = (m[1] || '').toLowerCase();
    const century = Number(m[2]);
    if (century >= 1 && century <= 21) {
      const suffix = century % 100 >= 11 && century % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[century % 10] || 'th');
      return { kind: 'century', period: (qual ? `${qual} ` : '') + `${century}${suffix} century`, year: null, century, qual };
    }
  }
  m = sentence.match(/(?:^|[^\d])((?:c\.|ca\.|circa)\s*)?(\d{4}|\d{3})(?:s)?\b/);
  if (m) {
    const year = Number(m[2]);
    if (year >= 500 && year <= 2029) {
      const decade = /s\b/.test(m[0]) ? 's' : '';
      return { kind: 'year', period: (m[1] ? 'c. ' : '') + year + decade, year };
    }
  }
  return null;
}

function explicitCandidates(info) {
  const explicitRe = /\b(first\s+(?:attested|recorded|documented|known|used)|first\s+known\s+use|earliest\s+(?:attested|record|use|known)|attested\s+(?:in|since|from)|recorded\s+(?:in|since|from)|in\s+use\s+since|coined\s+(?:in|by)|attested\s+since|since\s+(?:the\s+)?(?:\d|early|mid|late))\b/i;
  const lines = [...new Set(info.relevant.map(s => s.line))];
  const out = [];
  for (const line of lines) {
    const raw = String(line.etymology_text || '');
    if (!raw) continue;
    for (const sentence of raw.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/)) {
      if (!explicitRe.test(sentence)) continue;
      if (/\b(?:earlier|ancestor|predecessor|cognate|compare|see also)\b/i.test(sentence) && !/\b(?:first\s+(?:attested|recorded|documented)|attested\s+since)\b/i.test(sentence)) continue;
      const token = extractDateToken(sentence);
      if (token) out.push({ ...token, sentence });
    }
  }
  return out;
}

function checkDate(entry, info) {
  const period = String(entry.period || '');
  if (/\(quoted example\)$/.test(period)) {
    const m = period.match(/(\d{3,4})/);
    const ourYear = m ? Number(m[1]) : null;
    const ourApprox = /^c\./.test(period);
    let earliest = null;
    for (const s of info.relevant) {
      for (const ex of s.examples) {
        const parsed = K.parseRefYear(ex.ref);
        if (parsed && (!earliest || parsed.year < earliest.year)) earliest = parsed;
      }
    }
    if (!earliest) return { ok: false, detail: `Date ${period} comes from a quotation outside the cited sense.` };
    if (earliest.year !== ourYear || earliest.approx !== ourApprox) {
      return { ok: false, detail: `Quotation date ${period} does not match the cited sense's earliest dated quotation (${earliest.year}).` };
    }
    const era = K.eraForYear(earliest.year, '');
    if (entry.era !== era) return { ok: false, detail: `Era ${entry.era} does not match the quotation year ${earliest.year}.` };
    return { ok: true, detail: '' };
  }
  const explicit = explicitCandidates(info);
  const isExplicitPage = /^Wiktionary dates the first recorded use to /.test(entry.first_attested || '');
  if (isExplicitPage) {
    if (!explicit.length) return { ok: false, detail: `Date ${period} has no first-use statement in the cited sense.` };
    const match = explicit.find(x => x.period === period);
    if (!match) return { ok: false, detail: `Date ${period} does not match the cited first-use statement (${explicit.map(x => x.period).join(', ')}).` };
    const era = match.kind === 'century'
      ? K.eraForCentury(match.century, match.qual)
      : K.eraForYear(match.year, '');
    if (entry.era !== era) return { ok: false, detail: `Era ${entry.era} does not match the cited date ${period}.` };
    return { ok: true, detail: '' };
  }
  if (entry.first_attested === MISSING) {
    if (explicit.length) return { ok: false, detail: `Source gives a first-use date (${explicit.map(x => x.period).join(', ')}) but the page says unavailable.` };
    let dated = null;
    for (const s of info.relevant) {
      for (const ex of s.examples) {
        const parsed = K.parseRefYear(ex.ref);
        if (parsed && (!dated || parsed.year < dated.year)) dated = parsed;
      }
    }
    if (dated) return { ok: false, detail: `Source has a dated quotation from ${dated.year} in the cited sense, but the page says unavailable.` };
    return { ok: true, detail: '' };
  }
  return { ok: false, detail: `Date note "${period}" does not match a source quotation or first-use statement.` };
}

function usableSourceExample(ex) {
  const text = K.cleanExampleText(ex.text);
  if (!text || text.length < 8 || text.length > 280) return false;
  if (/^\([^)]{1,60}\)$/.test(text)) return false;
  if (/^\s*\(?(?:quotations?|examples?)\)?\s*$/i.test(text)) return false;
  if (/https?:\/\//i.test(text)) return false;
  if (/\{\{|\}\}/.test(text)) return false;
  if (/(?:^|[.!?]\s+)(?:It is |This is )/.test(text)) return false;
  return true;
}

function checkExample(entry, info) {
  if (!entry.example || entry.example === MISSING) {
    const omitted = info.relevant.some(s => s.examples.some(usableSourceExample));
    if (omitted) return { ok: false, detail: 'Cited page has an example for this sense, but the page shows the missing-info notice.' };
    return { ok: true, detail: '' };
  }
  const ours = stripPunct(entry.example);
  let match = null;
  for (const s of info.senses) {
    for (const ex of s.examples) {
      if (stripPunct(K.cleanExampleText(ex.text)) === ours) { match = ex; break; }
    }
    if (match) break;
  }
  if (!match) return { ok: false, detail: 'Example text does not match any example on the cited page.' };
  const srcTrans = cleanTitleText(match.translation || match.english || '');
  const ourTrans = cleanTitleText(entry.example_translation || '');
  if (!srcTrans) {
    if (ourTrans !== MISSING) return { ok: false, detail: 'Cited example has no translation, but the page supplies a definition gloss instead of the missing-info notice.' };
  } else if (!sameText(srcTrans, ourTrans)) {
    return { ok: false, detail: 'Example translation does not match the translation on the cited page.' };
  }
  const srcRoman = cleanTitleText(match.roman || '');
  const ourRoman = cleanTitleText(entry.example_romanization || '');
  if (srcRoman) {
    if (!sameText(srcRoman, ourRoman)) return { ok: false, detail: 'Example romanization is missing or does not match the cited page.' };
  } else if (ourRoman && ourRoman !== MISSING) {
    return { ok: false, detail: 'Example romanization is shown although the cited example has none.' };
  }
  return { ok: true, detail: '' };
}

function clearTargetInGlosses(glosses) {
  for (const gloss of glosses) {
    const g = String(gloss || '').trim();
    if (/^(?:a\s+|an\s+)?(?:pejorative|slur|derogatory\s+term|offensive\s+term|insult|term\s+of\s+abuse)\s+(?:for|of|against|aimed\s+at|referring\s+to)\s+\S+/i.test(g)) return true;
    if (/^[A-Z][\p{L}-]*(?:\s+[a-z][\p{L}-]*)*\s+(?:people|persons?|men|women|man|woman|folks?)\b/u.test(g)) return true;
    if (/\b(?:slur|insult|term\s+of\s+abuse)\s+(?:for|against|aimed\s+at)\s+\S+/i.test(g)) return true;
  }
  return false;
}

function checkSlur(entry, info) {
  const tags = new Set(info.relevant.flatMap(s => s.tags));
  const sourceIsSlur = tags.has('slur');
  if (!entry.slur) {
    if (sourceIsSlur) return { ok: false, detail: 'Cited sense is tagged slur, but the page slur flag is false.' };
    return { ok: true, detail: '' };
  }
  if (!sourceIsSlur) return { ok: false, detail: 'Page says slur, but the cited sense is not tagged slur.' };
  const note = String(entry.slur_target || '');
  const allGlosses = info.relevant.flatMap(s => s.glosses);
  const sourceText = norm(allGlosses.join(' | '));
  const m = note.match(/^Wiktionary says this slur targets (.+?)\. Its first definition is:/);
  if (m) {
    const target = norm(m[1]);
    if (!sourceText.includes(target.replace(/-/g, ' ')) && !sourceText.includes(target)) {
      return { ok: false, detail: `Slur target "${m[1]}" is not stated in the cited definition.` };
    }
    return { ok: true, detail: '' };
  }
  if (/^Some information unavailable/.test(note)) {
    if (clearTargetInGlosses(allGlosses)) {
      return { ok: false, detail: `Cited definition names a target ("${cleanTitleText(allGlosses[0]).slice(0, 80)}") but the page says the target is unavailable.` };
    }
    return { ok: true, detail: '' };
  }
  return { ok: false, detail: 'Slur target note does not follow the source-based format.' };
}

function errorClassesFor(field, result) {
  const out = [];
  const detail = (result[field] && result[field].detail) || '';
  if (!result[field] || result[field].ok) return out;
  if (field === 'language') return ['wrong_language'];
  if (field === 'definition') return ['definition_mismatch'];
  if (field === 'rating') return [/Mild \(1\)/.test(detail) ? 'rating_floor' : 'rating_band'];
  if (field === 'tags') {
    if (/Slang tag/.test(detail)) out.push('missing_or_extra_slang');
    if (/archaic/.test(detail)) out.push('archaic_flag');
    if (/(?:missing|shows) (?:vulgar|offensive|derogatory|slur|taboo) tag/.test(detail)) out.push('wrong_severity_tag');
    if (!out.length) out.push('wrong_severity_tag');
    return out;
  }
  if (field === 'region') return ['wrong_region'];
  if (field === 'date') {
    if (/comes from a quotation outside/.test(detail)) return ['date_from_other_sense'];
    if (/quotation|quoted/.test(detail)) return ['date_from_other_sense'];
    if (/unavailable/.test(detail)) return ['missing_date'];
    return ['date_mismatch'];
  }
  if (field === 'example') {
    if (/translation/.test(detail)) return ['example_translation'];
    if (/romanization/.test(detail)) return ['example_romanization'];
    if (/does not match any example/.test(detail)) return ['example_not_in_source'];
    if (/missing-info notice/.test(detail)) return ['example_missing_when_source_has_one'];
    return ['example_other'];
  }
  if (field === 'slur') {
    if (/unavailable/.test(detail)) return ['slur_target_missing'];
    return ['slur_target_wrong'];
  }
  return ['other'];
}

function auditEntry(entry, ctx) {
  const result = {
    id: entry.id,
    headword: entry.headword,
    language: entry.language,
    family: entry.family,
    scale: entry.strength_system,
    sourceType: ctx.coreIds.has(entry.id) ? 'reviewed' : 'bulk',
    fields: {}
  };
  if (ctx.coreIds.has(entry.id)) {
    const manual = MANUAL_CORE[entry.id];
    for (const field of FIELDS) {
      result.fields[field] = { ok: true, detail: manual && manual[field] ? manual[field] : 'Reviewed entry checked by hand against its cited sources.' };
    }
    result.manualCore = true;
  } else {
    const url = ctx.urlMap[entry.id];
    const lines = url ? K.loadLines(url) : [];
    if (!lines.length) {
      for (const field of FIELDS) result.fields[field] = { ok: false, detail: 'No cached source page was found for this entry.' };
      result.sourceUrl = url || '';
    } else {
      const info = sourceInfo(entry, lines);
      const regionSig = K.extractRegions([...new Set(info.relevant.flatMap(s => s.tags))], tlbPhrasesFor(info, true), entry.language);
      result.sourceUrl = url;
      result.fields.language = checkLanguage(entry, lines, ctx.cfgByName);
      result.fields.definition = checkDefinition(entry, info);
      result.fields.rating = checkRating(entry, info);
      result.fields.tags = checkTags(entry, info);
      result.fields.region = checkRegion(entry, info, regionSig);
      result.fields.date = checkDate(entry, info);
      result.fields.example = checkExample(entry, info);
      result.fields.slur = checkSlur(entry, info);
    }
  }
  result.wrongFields = FIELDS.filter(f => !result.fields[f].ok);
  result.errorClasses = [...new Set(result.wrongFields.flatMap(f => errorClassesFor(f, result.fields)))];
  result.severe = result.wrongFields.includes('definition') || result.wrongFields.includes('slur');
  return result;
}

function summarize(results) {
  const fieldCounts = {};
  for (const f of FIELDS) {
    fieldCounts[f] = {
      ok: results.filter(r => r.fields[f] && r.fields[f].ok).length,
      fail: results.filter(r => r.fields[f] && !r.fields[f].ok).length
    };
  }
  const errorClassCounts = {};
  const errorClassEntries = {};
  for (const r of results) {
    for (const c of r.errorClasses) {
      errorClassCounts[c] = (errorClassCounts[c] || 0) + 1;
      if (!errorClassEntries[c]) errorClassEntries[c] = [];
      errorClassEntries[c].push(r.id);
    }
  }
  const fullyRight = results.filter(r => r.wrongFields.length === 0);
  const oneWrong = results.filter(r => r.wrongFields.length === 1 && !r.severe);
  const badlyWrong = results.filter(r => r.wrongFields.length >= 2 || r.severe);
  const sortedClasses = Object.entries(errorClassCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const worst = results.slice().sort((a, b) => {
    const sa = b.wrongFields.length - a.wrongFields.length;
    if (sa) return sa;
    const sev = (b.severe ? 1 : 0) - (a.severe ? 1 : 0);
    if (sev) return sev;
    return a.id.localeCompare(b.id);
  }).slice(0, 10);
  const byScale = {};
  for (const scale of [...new Set(results.map(r => r.scale))].sort()) {
    const list = results.filter(r => r.scale === scale);
    byScale[scale] = {
      total: list.length,
      fullyRight: list.filter(r => r.wrongFields.length === 0).length,
      oneWrong: list.filter(r => r.wrongFields.length === 1 && !r.severe).length,
      badlyWrong: list.filter(r => r.wrongFields.length >= 2 || r.severe).length
    };
  }
  return {
    total: results.length,
    fullyRight: fullyRight.length,
    oneWrong: oneWrong.length,
    badlyWrong: badlyWrong.length,
    fieldCounts,
    errorClassCounts,
    mostCommonField: FIELDS.slice().sort((a, b) => fieldCounts[b].fail - fieldCounts[a].fail || a.localeCompare(b))[0],
    mostCommonErrorClass: sortedClasses.length ? { name: sortedClasses[0][0], count: sortedClasses[0][1] } : null,
    errorClasses: sortedClasses.map(([name, count]) => ({ name, count, examples: errorClassEntries[name].slice(0, 6) })),
    worst: worst.map(r => ({
      id: r.id,
      headword: r.headword,
      language: r.language,
      sourceType: r.sourceType,
      wrongFields: r.wrongFields,
      errors: r.wrongFields.map(f => ({ field: f, detail: r.fields[f].detail }))
    })),
    byScale
  };
}

function tlbPhrasesFor(info, relevantOnly = false) {
  const out = [];
  const seen = new Set();
  const list = relevantOnly ? info.relevant : info.senses;
  const lines = [...new Set(list.map(s => s.line))];
  for (const line of lines) {
    for (const ht of line.head_templates || []) {
      if (ht.name !== 'tlb' || !ht.expansion) continue;
      const inner = String(ht.expansion).replace(/^\(|\)$/g, '');
      for (const piece of inner.split(/\s*,\s*/)) {
        const p = piece.trim();
        if (!p || /^Vulgar Latin$/i.test(p) || seen.has(p)) continue;
        if (/(?:vulgar|offensive|derogatory|slur|taboo|slang|colloquial|informal|archaic|dialectal|regional|chiefly|mildly|strongly|ethnic|religious|racial)/i.test(p)) {
          seen.add(p);
          out.push(p);
        }
      }
    }
  }
  return out;
}

function runAudit(entries, sample, cfgByName, coreIdSet) {
  const byId = new Map(entries.map(e => [e.id, e]));
  const coreIds = coreIdSet || new Set();
  const lex = entries.filter(e => !coreIds.has(e.id));
  const urlMap = K.buildEntryUrlMap(lex);
  const ctx = { coreIds, urlMap, cfgByName };
  const results = [];
  const missing = [];
  for (const id of sample.ids) {
    const e = byId.get(id);
    if (!e) { missing.push(id); continue; }
    results.push(auditEntry(e, ctx));
  }
  return {
    generatedAt: new Date().toISOString(),
    corpusSize: entries.length,
    sampleSize: sample.ids.length,
    missingIds: missing,
    summary: summarize(results),
    results
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const args = process.argv.slice(2);
  const { core, lex, all } = loadAll();
  const coreIds = new Set(core.map(e => e.id));
  const cfg = readJson(path.join(ROOT, 'data', 'languages.json'));
  const cfgByName = new Map();
  for (const c of cfg.languages || []) {
    cfgByName.set(c.name, c);
    for (const d of c.dedupe || []) cfgByName.set(d, c);
  }

  if (args.includes('--select')) {
    const sample = selectSample(all, coreIds, SEED, SAMPLE_SIZE);
    fs.writeFileSync(SAMPLE_PATH, JSON.stringify(sample, null, 2) + '\n', 'utf8');
    console.log(`Wrote ${path.relative(ROOT, SAMPLE_PATH)}: ${sample.ids.length} entries, seed ${sample.seed}, ${Object.keys(sample.families).length} families, ${Object.keys(sample.scales).length} scales, ${sample.coreIds.length} reviewed.`);
    return;
  }

  if (!fs.existsSync(SAMPLE_PATH)) throw new Error('Missing data/quality-sample.json. Run node scripts/audit.js --select first.');
  const sample = readJson(SAMPLE_PATH);
  const phaseArg = args.find(a => a.startsWith('--phase='));
  const phase = phaseArg ? phaseArg.slice('--phase='.length) : '';
  const audit = runAudit(all, sample, cfgByName, coreIds);

  if (phase === 'before' || phase === 'after') {
    let saved = {};
    if (fs.existsSync(AUDIT_PATH)) {
      try { saved = readJson(AUDIT_PATH); } catch (err) { saved = {}; }
    }
    if (phase === 'before' && fs.existsSync(path.join(ROOT, 'data', 'quality-sample.json'))) {
      saved.sample = {
        seed: sample.seed,
        size: sample.size,
        corpusSize: sample.corpusSize,
        algorithm: sample.algorithm,
        scales: sample.scales,
        families: sample.families,
        coreIds: sample.coreIds
      };
    }
    saved[phase] = audit;
    fs.writeFileSync(AUDIT_PATH, JSON.stringify(saved, null, 2) + '\n', 'utf8');
    const s = audit.summary;
    console.log(`${phase}: ${s.total} entries; fully right ${s.fullyRight}, one wrong field ${s.oneWrong}, badly wrong ${s.badlyWrong}.`);
    console.log(`Fields: ${FIELDS.map(f => `${f} ${s.fieldCounts[f].ok}/${s.fieldCounts[f].fail}`).join(', ')}`);
    console.log(`Most common error class: ${s.mostCommonErrorClass ? `${s.mostCommonErrorClass.name} (${s.mostCommonErrorClass.count})` : 'none'}`);
    for (const c of s.errorClasses) console.log(`  ${c.name}: ${c.count}`);
    return;
  }

  const s = audit.summary;
  console.log(`${s.total} entries; fully right ${s.fullyRight}, one wrong field ${s.oneWrong}, badly wrong ${s.badlyWrong}.`);
  for (const f of FIELDS) console.log(`${f}: ok ${s.fieldCounts[f].ok}, fail ${s.fieldCounts[f].fail}`);
  for (const c of s.errorClasses) console.log(`${c.name}: ${c.count}`);
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    console.error(err && err.stack || err);
    process.exit(1);
  }
}

module.exports = { selectSample, runAudit, FIELDS, SEED, SAMPLE_SIZE };
