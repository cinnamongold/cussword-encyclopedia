#!/usr/bin/env node
'use strict';

/**
 * Expansion pass for THE CUSSWORD ENCYCLOPEDIA.
 *
 * Reads data/languages.json, pulls the chosen Wiktionary sense tags from
 * Kaikki.org (a machine-readable extract of English Wiktionary), and writes
 * one JSON file per language into data/lexicon/.
 *
 * Usage:
 *   node scripts/expand.js                 use cached pages in .cache/kaikki
 *   node scripts/expand.js --refresh       fetch every page again
 *   node scripts/expand.js --only=en,fr    only rebuild these language codes
 *   node scripts/expand.js --list          show configured languages and tags
 *
 * No dependencies. Node 18 or newer.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  ROOT, MISSING, ERA_NOT_DATED, REGION_NOT_RECORDED, TYPES, SCRIPTS, POS, slugify
} = require('./lib/common');
const { rateBulkEntry } = require('./lib/ratings');

const CONFIG_PATH = path.join(ROOT, 'data', 'languages.json');
const CORE_PATH = path.join(ROOT, 'data', 'entries.json');
const LEXICON_DIR = path.join(ROOT, 'data', 'lexicon');
const CACHE_DIR = path.join(ROOT, '.cache', 'kaikki');
const SUMMARY_PATH = path.join(ROOT, 'data', 'lexicon-summary.json');
const SOURCE_NAME = 'Kaikki.org dictionary (extract of English Wiktionary)';

const argv = process.argv.slice(2);
const REFRESH = argv.includes('--refresh');
const LIST_ONLY = argv.includes('--list');
const ONLY = (() => {
  const a = argv.find(x => x.startsWith('--only='));
  return a ? new Set(a.slice('--only='.length).split(',').map(s => s.trim()).filter(Boolean)) : null;
})();

const MAX_GLOSSES = 6;
const MAX_GLOSS_LEN = 260;
const MAX_HEADWORD_LEN = 90;

const POS_MAP = {
  'Noun': 'Noun', 'Verb': 'Verb', 'Adjective': 'Adjective', 'Adverb': 'Adverb',
  'Interjection': 'Interjection', 'Pronoun': 'Pronoun', 'Determiner': 'Determiner',
  'Particle': 'Particle', 'Phrase': 'Phrase', 'Preposition': 'Preposition',
  'Postposition': 'Postposition', 'Conjunction': 'Conjunction', 'Numeral': 'Numeral',
  'Article': 'Article', 'Suffix': 'Suffix', 'Prefix': 'Prefix', 'Infix': 'Infix',
  'Interfix': 'Interfix', 'Circumfix': 'Circumfix', 'Contraction': 'Contraction',
  'Proverb': 'Proverb', 'Proper name': 'Proper noun', 'Proper noun': 'Proper noun',
  'Prepositional phrase': 'Prepositional phrase', 'Letter': 'Letter',
  'Symbol': 'Symbol', 'Character': 'Character'
};

const TAG_LABELS = { vulgar: 'vulgar', offensive: 'offensive', slur: 'a slur', taboo: 'taboo', derogatory: 'derogatory' };
const TAG_TYPE = { vulgar: 'Vulgar', offensive: 'Offensive', slur: 'Slur', taboo: 'Taboo', derogatory: 'Derogatory' };

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function sha1(value) {
  return crypto.createHash('sha1').update(value).digest('hex');
}

function decodeEntities(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripTags(html) {
  return String(html).replace(/<[^>]*>/g, '');
}

function collapseSpace(text) {
  return String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
}

function joinHuman(items) {
  if (items.length <= 1) return items[0] || '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function withArticle(phrase) {
  return (/^[aeiou]/i.test(phrase) ? 'an ' : 'a ') + phrase;
}

function joinGlosses(glosses) {
  const parts = glosses.map(g => g.replace(/\.+$/, '').trim()).filter(Boolean);
  let text = parts.join('; ');
  if (text && !/[.!?]$/.test(text)) text += '.';
  return text;
}

function plainFirstGloss(gloss) {
  const g = String(gloss || '').replace(/\.+$/, '').trim();
  return /[.!?]$/.test(g) ? g : g + '.';
}

function normalizeKey(language, headword) {
  return String(language).toLowerCase() + '|' + String(headword).normalize('NFC').toLowerCase();
}

function cleanGloss(raw) {
  let g = collapseSpace(decodeEntities(stripTags(raw)));
  // No em dashes in the data, and no stray wiki markup.
  g = g.replace(/\u2014/g, ', ').replace(/\[\s*\[?|\]\]?/g, '');
  g = collapseSpace(g);
  if (!g) return '';
  const chars = Array.from(g);
  if (chars.length > MAX_GLOSS_LEN) {
    let cut = chars.slice(0, MAX_GLOSS_LEN).join('');
    const sp = cut.lastIndexOf(' ');
    if (sp > MAX_GLOSS_LEN - 60) cut = cut.slice(0, sp);
    g = cut.replace(/[;,.\s]+$/, '') + '...';
  }
  return g;
}

function cleanHeadword(raw) {
  let w = collapseSpace(decodeEntities(stripTags(raw)));
  w = w.replace(/\u2014/g, '-');
  if (!w) return '';
  if (Array.from(w).length > MAX_HEADWORD_LEN) return '';
  if (!/\p{L}/u.test(w)) return '';
  if (/[\u0000-\u001f\u007f]/.test(w)) return '';
  if (/^\s|\s$/.test(w)) return '';
  if (w === '...' || w === '\u2026') return '';
  return w;
}

function scriptFor(cfg, headword) {
  if (cfg.script === 'auto-han') return /[\u3400-\u9fff]/.test(headword) ? 'Han characters' : 'Latin';
  if (cfg.script === 'auto-japanese') return /[\u3040-\u30ff\u3400-\u9fff]/.test(headword) ? 'Japanese (Kanji and Kana)' : 'Latin';
  return cfg.script;
}

function idBase(cfg, headword, script) {
  const ascii = slugify(headword);
  if (script === 'Latin' && /[a-z]/.test(ascii) && ascii !== 'item') {
    let base = ascii.slice(0, 60).replace(/-+$/g, '');
    if (base) return `${base}-${cfg.code}`;
  }
  return `${cfg.code}-${sha1(headword).slice(0, 10)}`;
}

// ---------------------------------------------------------------------------
// Fetching with a local cache
// ---------------------------------------------------------------------------

function cacheFile(url) {
  return path.join(CACHE_DIR, sha1(url) + '.html');
}

async function fetchText(url) {
  const file = cacheFile(url);
  if (!REFRESH && fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'CusswordEncyclopedia/1.0 (educational dictionary project)' },
        signal: AbortSignal.timeout(35000)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      fs.writeFileSync(file, text);
      return text;
    } catch (err) {
      lastErr = err;
      await new Promise(r => setTimeout(r, 900 * (attempt + 1)));
    }
  }
  throw new Error(`Could not fetch ${url}: ${lastErr && lastErr.message}`);
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const i = next;
      next += 1;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

function htmlLinks(html) {
  const links = [];
  for (const m of String(html).matchAll(/href="([^"]+\.html)"/g)) {
    const href = m[1];
    if (href === 'index.html' || /\/index\.html$/.test(href) || /^(https?:|\.\.|\/)/.test(href)) continue;
    if (!links.includes(href)) links.push(href);
  }
  return links;
}

// ---------------------------------------------------------------------------
// Kaikki tag pages
// ---------------------------------------------------------------------------

async function findTags(kaikki) {
  const base = `https://kaikki.org/dictionary/${encodeURIComponent(kaikki)}/tags/`;
  const index = await fetchText(base + 'index.html');
  const chunks = htmlLinks(index);
  const pages = [index, ...(await mapLimit(chunks, 6, c => fetchText(base + c).catch(() => '')))];
  const tags = {};
  for (const page of pages) {
    for (const m of page.matchAll(/href="([^"]+?)\/index\.html"[^>]*>([^<]*)</g)) {
      const label = decodeEntities(m[2]).trim();
      const mm = label.match(/^(.+?)\s+\(([\d,]+)\s+senses?\)$/);
      if (mm) tags[mm[1].trim()] = { path: m[1], count: Number(mm[2].replace(/,/g, '')) };
    }
  }
  return { base, tags };
}

const LIST_RE = /<li><a href="([^"]+)">([\s\S]*?)<\/a>\s*([\s\S]*?)<\/li>/g;

function parseEntryList(html) {
  const out = [];
  for (const m of String(html).matchAll(LIST_RE)) {
    const anchor = collapseSpace(decodeEntities(stripTags(m[2])));
    const gloss = collapseSpace(decodeEntities(stripTags(m[3])));
    if (!gloss) continue;
    const mm = anchor.match(/^([\s\S]*)\s+\(([^()]+)\)$/);
    if (!mm) continue;
    const word = mm[1].trim();
    const pos = mm[2].trim();
    if (!word || !pos) continue;
    if (/senses?$/i.test(pos) && /^\d/.test(pos)) continue;
    if (word === '\u2026' || /^\d+\s+senses?$/i.test(anchor)) continue;
    out.push({ word, pos, gloss });
  }
  return out;
}

async function fetchTagRows(base, tagPath) {
  const idx = await fetchText(base + tagPath + '/index.html');
  const rows = parseEntryList(idx);
  const chunks = htmlLinks(idx);
  if (chunks.length) {
    const pages = await mapLimit(chunks, 6, c => fetchText(base + tagPath + '/' + c));
    for (const page of pages) rows.push(...parseEntryList(page));
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Build one language
// ---------------------------------------------------------------------------

async function buildLanguage(cfg, tagsWanted, coreSets) {
  const { base, tags } = await findTags(cfg.kaikki);
  const merged = new Map();
  const stats = { rows: 0, tagRows: {}, tagsFound: {}, unknownPos: {} };
  const dedupe = cfg.dedupe && cfg.dedupe.length ? cfg.dedupe : [cfg.name];
  const skipSet = new Set();
  for (const langName of dedupe) {
    const set = coreSets.get(langName.toLowerCase());
    if (set) for (const h of set) skipSet.add(h);
  }

  for (const tag of tagsWanted) {
    const info = tags[tag];
    if (!info) { stats.tagsFound[tag] = false; continue; }
    stats.tagsFound[tag] = base + info.path + '/index.html';
    const rows = await fetchTagRows(base, info.path);
    stats.tagRows[tag] = rows.length;
    stats.rows += rows.length;
    for (const row of rows) {
      const word = cleanHeadword(row.word);
      if (!word) continue;
      const key = word.normalize('NFC').toLowerCase();
      if (skipSet.has(key)) continue;
      let pos = POS_MAP[row.pos];
      if (!pos) {
        stats.unknownPos[row.pos] = (stats.unknownPos[row.pos] || 0) + 1;
        pos = null;
      }
      const gloss = cleanGloss(row.gloss);
      if (!gloss) continue;
      let item = merged.get(key);
      if (!item) {
        item = { headword: word, pos: new Set(), glosses: [], glossSet: new Set(), tags: new Set() };
        merged.set(key, item);
      }
      if (pos) item.pos.add(pos);
      if (!item.glossSet.has(gloss) && item.glosses.length < MAX_GLOSSES) {
        item.glossSet.add(gloss);
        item.glosses.push(gloss);
      }
      item.tags.add(tag);
    }
  }

  return { cfg, merged, stats };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const tagsWanted = config.tags || ['vulgar', 'offensive', 'slur'];
  const languages = config.languages || [];

  if (LIST_ONLY) {
    console.log(`Tags: ${tagsWanted.join(', ')}`);
    console.log(`${languages.length} languages configured:`);
    for (const l of languages) console.log(`  ${l.code.padEnd(4)} ${l.name} (${l.family}, ${l.branch})`);
    return;
  }

  const seenCodes = new Set();
  for (const l of languages) {
    if (seenCodes.has(l.code)) throw new Error(`Duplicate language code in data/languages.json: ${l.code}`);
    seenCodes.add(l.code);
  }
  const selected = ONLY ? languages.filter(l => ONLY.has(l.code) || ONLY.has(l.kaikki)) : languages;
  if (ONLY && !selected.length) throw new Error('No configured language matches --only=' + [...ONLY].join(','));

  // Existing IDs and reviewed headwords (skip duplicates from the bulk pass).
  const core = JSON.parse(fs.readFileSync(CORE_PATH, 'utf8'));
  const usedIds = new Set(core.map(e => e.id));
  const coreSets = new Map();
  for (const e of core) {
    const lang = e.language.toLowerCase();
    if (!coreSets.has(lang)) coreSets.set(lang, new Set());
    coreSets.get(lang).add(e.headword.normalize('NFC').toLowerCase());
  }

  fs.mkdirSync(LEXICON_DIR, { recursive: true });
  const POOL = 3;
  const started = Date.now();
  const results = await mapLimit(selected, POOL, async cfg => {
    const t0 = Date.now();
    const built = await buildLanguage(cfg, tagsWanted, coreSets);
    return built;
  });

  const summary = {
    generatedAt: new Date().toISOString(),
    source: SOURCE_NAME,
    tags: tagsWanted,
    languages: []
  };
  let grandTotal = 0;
  let grandMissing = 0;
  let grandSlurs = 0;
  let grandArchaic = 0;
  const allIds = new Set(core.map(e => e.id));
  const newSummaries = [];

  // Build entries language by language, sorted and with stable ids.
  for (const { cfg, merged, stats } of results) {
    const entries = [];
    let missingInfo = 0;
    let slurs = 0;
    const unknownPosCounts = stats.unknownPos;
    const skippedNoPos = [];
    const words = [...merged.values()].sort((a, b) => a.headword.localeCompare(b.headword, 'en', { sensitivity: 'base' }) || (a.headword < b.headword ? -1 : a.headword > b.headword ? 1 : 0));
    for (const item of words) {
      const shown = item.headword;
      const script = scriptFor(cfg, shown);
      if (!SCRIPTS.includes(script)) throw new Error(`Script not in the controlled list for ${cfg.name}: ${script}`);
      const pos = POS.filter(p => item.pos.has(p));
      if (!pos.length) { skippedNoPos.push(shown); continue; }
      const slur = item.tags.has('slur');
      const tagList = tagsWanted.filter(t => item.tags.has(t));
      const types = TYPES.filter(t => {
        if (t === 'Interjection') return pos.includes('Interjection');
        return tagList.some(tag => TAG_TYPE[tag] === t);
      });
      if (!types.length) throw new Error(`No type for ${cfg.name} word ${shown}`);
      const romanization = script === 'Latin' ? '' : MISSING;
      const literal = joinGlosses(item.glosses);
      const tagWords = tagList.map(t => TAG_LABELS[t]).filter(Boolean);
      const usage = `Wiktionary tags this word ${joinHuman(tagWords)}.`;
      const lowerPos = pos.map(p => p.toLowerCase());
      const grammar = `Works as ${joinHuman(lowerPos.map(withArticle))}.`;
      const slurTarget = slur
        ? `${MISSING}. Wiktionary tags this word as a slur, and its first definition there is: ${plainFirstGloss(item.glosses[0])} The word attacks people for who they are, so it can cause real harm.`
        : '';
      let id = idBase(cfg, shown, script);
      if (allIds.has(id)) {
        // Same slug in two languages or a clash with a reviewed entry.
        let n = 2;
        while (allIds.has(`${id}-${n}`)) n += 1;
        id = `${id}-${n}`;
      }
      allIds.add(id);
      const wiktWord = encodeURIComponent(shown.replace(/ /g, '_'));
      const wiktSection = encodeURIComponent(String(cfg.wikt || cfg.name).replace(/ /g, '_'));
      const sourceUrl = `https://en.wiktionary.org/wiki/${wiktWord}#${wiktSection}`;
      const tagNote = tagList.map(t => `"${t}"`).join(', ');
      const rating = rateBulkEntry({ language: cfg.name, headword: shown, pos, types, origins: ['Unknown / disputed'], literal });
      const entry = {
        id,
        headword: shown,
        romanization,
        script,
        language: cfg.name,
        family: cfg.family,
        branch: cfg.branch,
        regions: [REGION_NOT_RECORDED],
        area: MISSING,
        era: ERA_NOT_DATED,
        period: MISSING,
        literal,
        types,
        strength: rating.strength,
        strength_note: rating.strength_note,
        strength_system: rating.strength_system,
        strength_estimated: rating.strength_estimated,
        usage,
        grammar,
        etymology: MISSING,
        first_attested: MISSING,
        pos,
        origins: ['Unknown / disputed'],
        evidence: 'limited',
        evidence_note: "Wiktionary records the word and its meaning, but history, region, examples and a numeric strength rating aren't recorded yet.",
        slur,
        slur_target: slurTarget,
        archaic: false,
        related: [],
        example: MISSING,
        example_romanization: '',
        example_translation: MISSING,
        sources: [{
          title: `Wiktionary: ${shown} (${cfg.name})`,
          url: sourceUrl,
          note: `Wiktionary entry. Tagged ${tagNote}.`
        }]
      };
      entries.push(entry);
      missingInfo += 1;
      if (slur) slurs += 1;
    }
    entries.sort((a, b) => a.headword.localeCompare(b.headword, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
    const outFile = path.join(LEXICON_DIR, `${cfg.code}.json`);
    fs.writeFileSync(outFile, JSON.stringify(entries, null, 1) + '\n', 'utf8');
    const tagCounts = {};
    for (const tag of tagsWanted) tagCounts[tag] = stats.tagRows[tag] || 0;
    newSummaries.push({
      name: cfg.name,
      code: cfg.code,
      kaikki: cfg.kaikki,
      family: cfg.family,
      entries: entries.length,
      rawSenses: stats.rows,
      slurs,
      missingInfo,
      tagSenses: tagCounts,
      sourcePages: stats.tagsFound,
      skippedNoPos: skippedNoPos.length,
      unknownPos: unknownPosCounts
    });
    const tagText = tagsWanted.map(t => `${t}=${tagCounts[t] || 0}`).join(' ');
    console.log(`${cfg.code.padEnd(4)} ${cfg.name.padEnd(20)} ${String(entries.length).padStart(5)} entries  (${tagText})  slurs=${slurs}${skippedNoPos.length ? `  skipped(no pos)=${skippedNoPos.length}` : ''}`);
  }

  // A partial rebuild (--only=...) must keep the other language summaries.
  let merged = newSummaries;
  if (ONLY && fs.existsSync(SUMMARY_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(SUMMARY_PATH, 'utf8'));
      const selectedCodes = new Set(newSummaries.map(x => x.code));
      merged = (prev.languages || []).filter(x => !selectedCodes.has(x.code)).concat(newSummaries);
    } catch (err) { /* start fresh if the old summary cannot be read */ }
  }
  // Keep the config order stable and include languages that only have reviewed entries.
  const order = new Map((config.languages || []).map((l, i) => [l.code, i]));
  merged.sort((a, b) => (order.has(a.code) ? order.get(a.code) : 9999) - (order.has(b.code) ? order.get(b.code) : 9999));
  summary.languages = merged;
  for (const l of merged) {
    grandTotal += l.entries || 0;
    grandMissing += l.missingInfo || 0;
    grandSlurs += l.slurs || 0;
  }

  summary.totals = {
    entries: grandTotal,
    languages: summary.languages.length,
    slurs: grandSlurs,
    missingInfo: grandMissing
  };
  fs.writeFileSync(SUMMARY_PATH, JSON.stringify(summary, null, 2) + '\n', 'utf8');
  console.log(`\nWrote ${summary.languages.length} lexicon files with ${grandTotal} entries in ${Math.round((Date.now() - started) / 1000)}s. Missing-info entries: ${grandMissing}. Slur entries: ${grandSlurs}.`);
  console.log(`Summary: ${path.relative(ROOT, SUMMARY_PATH)}`);
}

main().catch(err => {
  console.error('\nExpansion stopped:', err && err.stack || err);
  process.exit(1);
});
