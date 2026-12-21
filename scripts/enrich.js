#!/usr/bin/env node
'use strict';

/**
 * Enrich the bulk lexicon entries from the cited Wiktionary pages.
 *
 * Reads the cached Kaikki JSONL pages for each bulk entry and uses them for:
 *  - ratings built from every source signal (labels, wording, regions, POS,
 *    sense count, slur flag, compound or phrase status and examples),
 *  - regions, first recorded date or era, examples and short etymology,
 *  - tags and usage labels that match the cited sense,
 *  - slur target notes where the source states the target group.
 *
 * Every changed value stays an estimate where it is a rating. Facts the source
 * does not give keep the exact "Some information unavailable" notice.
 *
 * Usage: node scripts/enrich.js [--dry-run]
 */

const fs = require('fs');
const path = require('path');
const K = require('./lib/kaikki');
const R = require('./lib/ratings');
const { ROOT, MISSING, REGION_NOT_RECORDED, ERA_NOT_DATED, TYPES } = require('./lib/common');

const DRY = process.argv.includes('--dry-run');
const LEXICON_DIR = path.join(ROOT, 'data', 'lexicon');
const CORE_PATH = path.join(ROOT, 'data', 'entries.json');
const BATCH = 2000;

const DICT_TAG_TYPES = new Set(['Vulgar', 'Offensive', 'Derogatory', 'Taboo', 'Slur', 'Slang']);
const SEVERITY_TO_TYPE = { vulgar: 'Vulgar', offensive: 'Offensive', derogatory: 'Derogatory', taboo: 'Taboo', slur: 'Slur' };
const REGISTER_TAGS = ['slang', 'colloquial', 'informal'];
const USAGE_LABEL_ORDER = [
  ['vulgar', 'vulgar'], ['offensive', 'offensive'], ['derogatory', 'derogatory'],
  ['slur', 'a slur'], ['taboo', 'taboo'], ['slang', 'slang'], ['colloquial', 'colloquial'],
  ['informal', 'informal'], ['archaic', 'archaic'], ['obsolete', 'obsolete'],
  ['dated', 'dated'], ['rare', 'rare'], ['euphemistic', 'euphemistic'],
  ['humorous', 'humorous'], ['ethnic', 'ethnic'], ['religious', 'religious'],
  ['racial', 'racial'], ['pejorative', 'pejorative'], ['impolite', 'impolite'],
  ['coarse', 'coarse'], ['obscene', 'obscene'], ['proscribed', 'proscribed']
];

function sanitize(text) {
  let s = String(text == null ? '' : text);
  s = s.replace(/\u2014|&mdash;|&#8212;|&#x2014;/gi, ', ');
  s = s.replace(/\s+([,.;:!?])/g, '$1');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/(^|[.!?]\s+)(It is |This is )/g, (m, pre) => pre + 'That is ');
  return s;
}

function truncateText(text, max) {
  const s = String(text || '').trim();
  if (s.length <= max) return s;
  let cut = s.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  if (sp > max * 0.6) cut = cut.slice(0, sp);
  return cut.replace(/[,;:\s]+$/, '') + '...';
}

function makeEvidenceNote() {
  return 'Wiktionary records the word, its labels and the details shown here. The strength rating is an estimate from those signals, not a number printed in the dictionary.';
}

function isGlossExtra(entry) {
  const note = (entry.sources && entry.sources[0] && entry.sources[0].note) || '';
  return /definition on the same page is the source of the strength signal/.test(note);
}

// Added entries come from the slang, informal or colloquial lists. Their source
// label is mild, while the definition itself carries the strong sense. Say that
// plainly instead of pretending Wiktionary printed a vulgar or offensive tag.
function makeGlossStrengthNote(entry, system, signals) {
  const seen = new Set();
  const tags = [];
  for (const t of [...(signals.tagsRelevant || []), ...(signals.tagsAll || [])]) {
    const w = String(t).toLowerCase();
    if (['slang', 'colloquial', 'informal', 'formal', 'literary', 'archaic', 'dated', 'obsolete', 'vulgar', 'offensive', 'derogatory', 'slur', 'taboo'].includes(w) && !seen.has(w)) {
      seen.add(w);
      tags.push(w);
    }
  }
  const labelPart = tags.length
    ? `Wiktionary tags this word ${R.joinWords(tags.slice(0, 3).map(t => `"${t}"`))}`
    : 'Wiktionary lists this word under a usage label';
  const types = entry.types || [];
  let meaningPart;
  if (types.includes('Sexual') || types.includes('Anatomical') || types.includes('Scatological')) {
    meaningPart = 'The definition on the same page names an explicit sexual, bodily or scatological sense, so that meaning sets the strength.';
  } else if (types.includes('Insult') || types.includes('Derogatory')) {
    meaningPart = 'The definition on the same page is an insult, so that meaning sets the strength.';
  } else if (types.includes('Oath') || types.includes('Blasphemy') || types.includes('Offensive')) {
    meaningPart = 'The definition on the same page gives an oath or an offensive sense, so that meaning sets the strength.';
  } else {
    meaningPart = 'The definition on the same page gives the strong sense, so that meaning sets the strength.';
  }
  let text = `Estimated from the Wiktionary label and the definition wording. ${labelPart}. ${meaningPart} The dictionary doesn't print a 1 to 5 score.`;
  if (system === 'japanese') text += ' Rating uses the Japanese scale.';
  else if (system !== 'standard') text += ` Rating uses the ${R.RATING_SYSTEMS[system].label.toLowerCase()}.`;
  return text;
}

function hasSourceSeverity(signals) {
  return (signals.tagsRelevant || []).some(t => ['vulgar', 'offensive', 'derogatory', 'slur', 'taboo'].includes(String(t).toLowerCase())) ||
    (signals.tlbPhrases || []).some(p => /\b(?:vulgar|offensive|derogatory|slur|taboo)\b/i.test(p));
}

function applySourceTypes(entry, signals) {
  const sourceTags = new Set((signals.tagsRelevant || []).map(t => String(t).toLowerCase()));
  const kept = (entry.types || []).filter(t => TYPES.includes(t) && !DICT_TAG_TYPES.has(t));
  const next = new Set(kept);
  for (const [tag, type] of Object.entries(SEVERITY_TO_TYPE)) {
    if (sourceTags.has(tag)) next.add(type);
  }
  if (entry.slur || sourceTags.has('slur')) next.add('Slur');
  if (REGISTER_TAGS.some(t => sourceTags.has(t))) next.add('Slang');
  if (!next.size) {
    const old = (entry.types || []).find(t => TYPES.includes(t));
    next.add(old || 'Slang');
  }
  entry.types = TYPES.filter(t => next.has(t));
}

function applySourceUsage(entry, signals) {
  const sourceTags = new Set((signals.tagsRelevant || []).map(t => String(t).toLowerCase()));
  const labels = [];
  for (const [tag, word] of USAGE_LABEL_ORDER) {
    if (sourceTags.has(tag) && !labels.includes(word)) labels.push(word);
  }
  if (!labels.length) return;
  entry.usage = `Wiktionary labels this word ${R.joinWords(labels.slice(0, 6))}.`;
}

function makeSlurTargetNote(signals, entry) {
  const info = signals.slurTarget;
  if (!info) return null;
  const target = sanitize(info.target).replace(/[.,;:\s]+$/, '');
  if (!target) return null;
  let gloss = sanitize(info.gloss || entry.literal || '');
  gloss = truncateText(gloss.replace(/[.!?]+$/, ''), 210);
  gloss = gloss ? gloss + '.' : '';
  return `Wiktionary says this slur targets ${target}. Its first definition is: ${gloss} The word attacks people for who they are, so it can cause real harm.`;
}

function enforceEntry(entry) {
  // Guard every string field against the site copy rules.
  for (const k of Object.keys(entry)) {
    if (typeof entry[k] === 'string') entry[k] = sanitize(entry[k]);
    else if (Array.isArray(entry[k]) && entry[k].every(x => typeof x === 'string')) entry[k] = entry[k].map(sanitize);
  }
  if (Array.isArray(entry.sources)) {
    for (const s of entry.sources) {
      if (s && typeof s === 'object') {
        for (const k of ['title', 'url', 'note']) if (typeof s[k] === 'string' && k !== 'url') s[k] = sanitize(s[k]);
      }
    }
  }
  return entry;
}

function countRating(map, e) {
  if (!map[e.strength_system]) map[e.strength_system] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  map[e.strength_system][e.strength] += 1;
}

function addAll(map, e) {
  for (const b of [1, 2, 3, 4, 5]) {
    if (!map[b]) map[b] = 0;
  }
  map[e.strength] += 1;
}

function main() {
  const core = JSON.parse(fs.readFileSync(CORE_PATH, 'utf8'));
  const files = fs.readdirSync(LEXICON_DIR).filter(f => f.endsWith('.json')).sort();
  const allBulk = [];
  const byFile = new Map();
  for (const f of files) {
    const arr = JSON.parse(fs.readFileSync(path.join(LEXICON_DIR, f), 'utf8'));
    byFile.set(f, arr);
    allBulk.push(...arr);
  }

  const beforeAll = {}; const beforeByScale = {};
  for (const e of core.concat(allBulk)) { addAll(beforeAll, e); countRating(beforeByScale, e); }

  const urlMap = K.buildEntryUrlMap(allBulk);
  const stats = {
    generatedAt: new Date().toISOString(),
    totals: { bulk: allBulk.length, mapped: 0, updated: 0, corePreserved: core.length, glossExtras: allBulk.filter(isGlossExtra).length },
    before: { all: beforeAll, byScale: beforeByScale },
    after: { all: {}, byScale: {} },
    gained: {
      dateAny: 0, dateExplicit: 0, dateQuotation: 0,
      regions: 0, examples: 0, etymology: 0, slurTargets: 0,
      archaicLabels: 0
    },
    changed: {
      rating: 0, strengthNote: 0, types: 0, usage: 0,
      region: 0, regionsRemoved: 0, date: 0, dateRemoved: 0,
      exampleText: 0, exampleTranslation: 0, exampleRomanization: 0,
      slurTarget: 0, archaic: 0
    },
    slurs: { total: 0, withTarget: 0 },
    systemsChanged: 0
  };
  const beforeSlurWithTarget = allBulk.filter(e => e.slur && e.slur_target && !e.slur_target.startsWith(MISSING)).length;
  stats.slurs.totalBefore = allBulk.filter(e => e.slur).length;
  stats.slurs.withTargetBefore = beforeSlurWithTarget;

  let processed = 0;
  const started = Date.now();
  for (const [file, entries] of byFile) {
    for (const e of entries) {
      processed += 1;
      if (e.slur) stats.slurs.total += 1;
      const url = urlMap[e.id];
      if (url) {
        stats.totals.mapped += 1;
        const lines = K.loadLines(url);
        const signals = lines.length ? K.extractSignals(e, lines) : null;
        if (signals) {
          const glossExtra = isGlossExtra(e);
          const oldSystem = e.strength_system;
          const oldStrength = e.strength;
          const oldNote = e.strength_note;
          const oldTypes = JSON.stringify(e.types);
          const oldUsage = e.usage;
          const oldRegions = JSON.stringify(e.regions);
          const oldArea = e.area;
          const oldEra = e.era;
          const oldPeriod = e.period;
          const oldFirst = e.first_attested;
          const oldExample = e.example;
          const oldRoman = e.example_romanization;
          const oldTranslation = e.example_translation;
          const oldSlurTarget = e.slur_target;
          const oldArchaic = Boolean(e.archaic);

          applySourceTypes(e, signals);
          applySourceUsage(e, signals);
          if (JSON.stringify(e.types) !== oldTypes) stats.changed.types += 1;
          if (e.usage !== oldUsage) stats.changed.usage += 1;

          const computed = R.computeRating(e, signals);
          e.strength = computed.rating;
          e.strength_system = computed.system;
          e.strength_note = glossExtra && !hasSourceSeverity(signals)
            ? makeGlossStrengthNote(e, computed.system, signals)
            : R.bulkStrengthNote(e, computed.system, signals, computed);
          e.strength_estimated = true;
          if (oldSystem !== computed.system) stats.systemsChanged += 1;
          if (oldStrength !== e.strength) stats.changed.rating += 1;
          if (oldNote !== e.strength_note) stats.changed.strengthNote += 1;

          e.archaic = Boolean(signals.archaic);
          if (e.archaic && oldArchaic !== true) stats.gained.archaicLabels += 1;
          if (oldArchaic !== e.archaic) stats.changed.archaic += 1;

          if (signals.regions.buckets.length && signals.regions.area !== MISSING) {
            if (oldRegions === JSON.stringify([REGION_NOT_RECORDED])) stats.gained.regions += 1;
            e.regions = signals.regions.buckets;
            e.area = sanitize(signals.regions.area);
          } else {
            if (oldRegions !== JSON.stringify([REGION_NOT_RECORDED])) stats.changed.regionsRemoved += 1;
            e.regions = [REGION_NOT_RECORDED];
            e.area = MISSING;
          }
          if (JSON.stringify(e.regions) !== oldRegions || e.area !== oldArea) stats.changed.region += 1;

          if (signals.date) {
            if (oldFirst === MISSING) {
              stats.gained.dateAny += 1;
              if (signals.date.kind === 'attested') stats.gained.dateExplicit += 1;
              else if (signals.date.kind === 'quotation') stats.gained.dateQuotation += 1;
            }
            e.era = signals.date.era;
            e.period = sanitize(signals.date.period);
            e.first_attested = sanitize(signals.date.first_attested);
          } else {
            if (oldFirst !== MISSING) stats.changed.dateRemoved += 1;
            e.era = ERA_NOT_DATED;
            e.period = MISSING;
            e.first_attested = MISSING;
          }
          if (e.era !== oldEra || e.period !== oldPeriod || e.first_attested !== oldFirst) stats.changed.date += 1;

          if (signals.example) {
            if (oldExample === MISSING) stats.gained.examples += 1;
            e.example = sanitize(signals.example.text);
            e.example_romanization = signals.example.roman ? sanitize(signals.example.roman) : '';
            e.example_translation = signals.example.translation ? sanitize(signals.example.translation) : MISSING;
          } else {
            e.example = MISSING;
            e.example_romanization = '';
            e.example_translation = MISSING;
          }
          if (e.example !== oldExample) stats.changed.exampleText += 1;
          if (e.example_romanization !== oldRoman) stats.changed.exampleRomanization += 1;
          if (e.example_translation !== oldTranslation) stats.changed.exampleTranslation += 1;

          if (signals.etymology) {
            if (e.etymology === MISSING) stats.gained.etymology += 1;
            e.etymology = sanitize(signals.etymology);
          }

          if (e.slur) {
            const note = makeSlurTargetNote(signals, e);
            if (note) {
              if (!oldSlurTarget || oldSlurTarget.startsWith(MISSING)) stats.gained.slurTargets += 1;
              e.slur_target = sanitize(note);
            } else if (oldSlurTarget && !oldSlurTarget.startsWith(MISSING)) {
              // The source did not give a usable target group; restore the
              // missing-info notice instead of keeping a weak target guess.
              e.slur_target = `${MISSING}. Wiktionary tags this word as a slur, and its definition there is: ${sanitize(e.literal)} The word attacks people for who they are, so it can cause real harm.`;
            }
          } else {
            e.slur_target = '';
          }
          if (e.slur_target !== oldSlurTarget) stats.changed.slurTarget += 1;

          // Update the source note without adding a new source.
          if (Array.isArray(e.sources) && e.sources[0] && typeof e.sources[0].note === 'string' &&
              !/Labels, senses, examples and history/.test(e.sources[0].note)) {
            e.sources[0].note = sanitize(e.sources[0].note + ' Labels, senses, examples and history come from the same entry through the Kaikki.org extract.');
          }
          stats.totals.updated += 1;
        }
      }
      e.evidence_note = makeEvidenceNote();
      enforceEntry(e);
      if (processed % BATCH === 0) {
        console.log(`processed ${processed}/${allBulk.length} updated=${stats.totals.updated} sec=${Math.round((Date.now() - started) / 1000)}`);
      }
    }
    if (!DRY) {
      fs.writeFileSync(path.join(LEXICON_DIR, file), JSON.stringify(entries, null, 1) + '\n', 'utf8');
    }
  }

  const afterAll = {}; const afterByScale = {};
  for (const e of core.concat(allBulk)) { addAll(afterAll, e); countRating(afterByScale, e); }
  stats.after = { all: afterAll, byScale: afterByScale };
  stats.afterBulk = { all: {}, byScale: {} };
  for (const e of allBulk) { addAll(stats.afterBulk.all, e); countRating(stats.afterBulk.byScale, e); }
  stats.slurs.withTarget = allBulk.filter(e => e.slur && e.slur_target && !e.slur_target.startsWith(MISSING)).length;
  stats.ratingBulkBefore = {};
  stats.seconds = Math.round((Date.now() - started) / 1000);
  fs.writeFileSync('/tmp/enrich_stats.json', JSON.stringify(stats, null, 2) + '\n');
  console.log(JSON.stringify(stats, null, 2));
  console.log(DRY ? 'Dry run: no files written.' : 'Lexicon files updated.');
}

main();
