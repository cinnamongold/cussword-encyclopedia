'use strict';

// Rating systems used by the site. Every entry gets a 1-5 strength value so
// the Strength filter and sort keep working across the whole corpus. Classes
// that do not behave like a normal standalone word use their own scale.

const RATING_SYSTEMS = {
  standard: {
    label: 'Standard scale',
    shortRule: 'Rates a normal word by how strong it feels in its main speech community.'
  },
  'word-part': {
    label: 'Word-part scale',
    shortRule: 'Rates a root, prefix, suffix or other bound part by the force it adds when attached to another word.'
  },
  expression: {
    label: 'Expression scale',
    shortRule: 'Rates a compound, phrase or proverb as a whole, even when its parts have different force on their own.'
  },
  character: {
    label: 'Character scale',
    shortRule: 'Rates a letter, character or symbol by how the written form reads when it is used as a swear or insult.'
  },
  name: {
    label: 'Name scale',
    shortRule: 'Rates a proper name or nickname by how insulting it is when used for a person, place or group.'
  },
  gesture: {
    label: 'Gesture scale',
    shortRule: 'Rates a gesture name by how offensive the gesture is when someone shows it.'
  },
  japanese: {
    label: 'Japanese scale',
    shortRule: 'Rates Japanese words against everyday Japanese speech and broadcast standards, where many insults are milder than their English glosses suggest.'
  }
};

const RATING_SYSTEM_KEYS = Object.keys(RATING_SYSTEMS);
const SEVERITY_TAGS = ['Derogatory', 'Vulgar', 'Offensive', 'Slur', 'Taboo'];
const SEVERITY_KEYS = ['derogatory', 'vulgar', 'offensive', 'slur', 'taboo'];

const GESTURE_RE = /\b(?:hand gesture|middle finger|fig sign|physical gesture|disrespectful gesture|the finger\b)/i;

function ratingSystemFor(e, signals) {
  const pos = e.pos || [];
  const headword = e.headword || '';
  const literal = String(e.literal || '');
  if (GESTURE_RE.test(literal) && !/point the finger at/i.test(literal)) return 'gesture';
  if (pos.some(p => ['Prefix', 'Suffix', 'Infix', 'Interfix', 'Circumfix'].includes(p)) || /^-/.test(headword) || /-$/.test(headword)) return 'word-part';
  if (pos.some(p => ['Character', 'Letter', 'Symbol'].includes(p))) return 'character';
  if (pos.includes('Proper noun')) return 'name';
  if ((signals && (signals.isPhrase || signals.isCompound)) ||
      pos.some(p => ['Phrase', 'Proverb', 'Prepositional phrase'].includes(p)) ||
      /\s/.test(headword) || (e.origins || []).includes('Compound')) return 'expression';
  if (e.language === 'Japanese') return 'japanese';
  return 'standard';
}

const KIND_BY_SYSTEM = {
  standard: 'word',
  'word-part': 'word part',
  expression: 'expression',
  character: 'character',
  name: 'name',
  gesture: 'gesture name',
  japanese: 'word'
};

const BASE_BY_SEVERITY = { derogatory: 1.6, offensive: 2.1, vulgar: 2.55, slur: 3.35, taboo: 3.0 };

const REGISTER_ADJ = {
  slang: -0.05, colloquial: -0.08, informal: -0.06, formal: -0.18, literary: -0.12,
  archaic: -0.18, obsolete: -0.2, dated: -0.12, humorous: -0.22, euphemistic: -0.7,
  childish: -0.1, endearing: -0.15, rare: -0.15, uncommon: -0.12, historical: -0.05,
  nonstandard: -0.05, proscribed: 0.2, coarse: 0.3, obscene: 0.35, sarcastic: -0.05,
  ironic: -0.05, poetic: -0.1, pejorative: 0.15, impolite: 0.15, dialectal: -0.1,
  regional: -0.1
};

function joinWords(words) {
  if (!words.length) return '';
  if (words.length === 1) return words[0];
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

function quoteList(words) {
  const arr = words.map(w => `"${w}"`);
  return joinWords(arr);
}

function tagWordsFor(e) {
  const tags = (e.types || []).filter(t => SEVERITY_TAGS.includes(t));
  return tags.map(t => t === 'Slur' ? 'a slur' : t.toLowerCase());
}

// Older coarse helper kept for callers that only have tag names.
function strengthForTags(tags, system) {
  const has = t => tags.includes(t);
  let s = 2;
  if (has('Vulgar') || has('Offensive')) s = 3;
  if (has('Slur') || has('Taboo')) s = 4;
  if (system === 'japanese') {
    if (has('Taboo') && has('Vulgar')) s = 5;
    if (has('Slur') && (has('Vulgar') || has('Taboo'))) s = 5;
    return s;
  }
  const strongCount = ['Vulgar', 'Offensive', 'Slur', 'Taboo'].filter(has).length;
  if (strongCount >= 2) s = Math.max(s, 4);
  if ((has('Slur') && (has('Vulgar') || has('Taboo'))) || (has('Taboo') && has('Vulgar'))) s = 5;
  return s;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function severityTagsForSense(sense) {
  const tags = (sense.tags || []).map(t => String(t).toLowerCase());
  const found = SEVERITY_KEYS.filter(k => tags.includes(k));
  if (found.length) return found;
  if (sense.inferredSeverity) return sense.inferredSeverity.map(t => String(t).toLowerCase()).filter(t => SEVERITY_KEYS.includes(t));
  return [];
}

function severityForSense(sense, entrySlur) {
  const tags = (sense.tags || []).map(t => String(t).toLowerCase());
  const sev = severityTagsForSense(sense);
  let base = 0;
  if (sev.length) {
    const vals = sev.map(k => BASE_BY_SEVERITY[k] || 0);
    base = Math.max(...vals) + 0.32 * (vals.length - 1);
  }
  if (entrySlur && !sev.includes('slur')) base = Math.max(base, 3.4);
  // Modifiers that qualify the strength wording of a sense.
  if (tags.includes('mildly')) base -= 0.65;
  if (tags.includes('slightly')) base -= 0.55;
  if (tags.includes('somewhat')) base -= 0.5;
  if (tags.includes('possibly')) base -= 0.3;
  if (tags.includes('sometimes')) base -= 0.2;
  if (tags.includes('often')) base -= 0.08;
  if (tags.includes('usually')) base -= 0.08;
  if (tags.includes('strongly')) base += 0.65;
  if (tags.includes('extremely')) base += 0.75;
  if (tags.includes('very')) base += 0.55;
  if (tags.includes('highly')) base += 0.45;
  let reg = 0;
  for (const t of Object.keys(REGISTER_ADJ)) {
    if (tags.includes(t)) reg += REGISTER_ADJ[t];
  }
  base += clamp(reg, -0.85, 0.5);
  return base;
}

const REGISTER_LABEL_PRIORITY = [
  'vulgar', 'offensive', 'derogatory', 'taboo', 'slur', 'slang', 'colloquial', 'informal',
  'formal', 'literary', 'archaic', 'dated', 'obsolete', 'euphemistic', 'humorous', 'rare',
  'uncommon', 'regional', 'dialectal', 'pejorative', 'impolite', 'coarse', 'obscene'
];

function senseWording(sense, entrySlur) {
  const tags = (sense.tags || []).map(t => String(t).toLowerCase());
  const sev = severityTagsForSense(sense);
  const out = [];
  if (!sev.length && !entrySlur) return out;
  const baseSev = sev.length ? sev : ['slur'];
  // Keep the source's combined label wording where the tags show it.
  for (const k of baseSev) {
    if (k === 'slur') {
      if (tags.includes('ethnic')) out.push('ethnic slur');
      else if (tags.includes('religious')) out.push('religious slur');
      else if (tags.includes('racial')) out.push('racial slur');
      else out.push('slur');
    } else out.push(k);
  }
  const mild = ['mildly', 'slightly', 'somewhat', 'possibly', 'sometimes', 'often', 'usually'].filter(t => tags.includes(t));
  const strong = ['strongly', 'extremely', 'very', 'highly'].filter(t => tags.includes(t));
  if (mild.length) out.unshift(mild[0] + ' ' + baseSev[0]);
  else if (strong.length) out.unshift(strong[0] + ' ' + baseSev[0]);
  for (const t of REGISTER_LABEL_PRIORITY) {
    if (['vulgar', 'offensive', 'derogatory', 'taboo', 'slur'].includes(t)) continue;
    if (tags.includes(t)) out.push(t);
  }
  return [...new Set(out)];
}

function labelsForSignals(entry, signals) {
  const out = [];
  const add = s => {
    const t = String(s || '').trim();
    if (!t) return;
    if (!out.some(x => x.toLowerCase() === t.toLowerCase())) out.push(t);
  };
  const relevant = signals.relevantSenses || [];
  // Exact labels shown by the source's label template come first.
  for (const p of signals.tlbPhrases || []) {
    if (/(?:vulgar|offensive|derogatory|slur|taboo|slang|colloquial|informal|formal|literary|archaic|dated|obsolete|mildly|somewhat|slightly|strongly|very|extremely|humorous|euphemistic|regional|dialectal|rare|uncommon|ethnic|religious|racial|pejorative|impolite)/i.test(p)) add(p);
  }
  for (const s of relevant) for (const w of senseWording(s, Boolean(signals.isSlur))) add(w);
  if (!out.length) {
    for (const t of entry.types || []) add(t === 'Slur' ? 'a slur' : t.toLowerCase());
  }
  // Collapse simple single-word labels that repeat a phrase (for example
  // "mildly vulgar" and "vulgar"; keep "mildly vulgar", drop bare vulgar).
  const kept = [];
  for (const label of out) {
    if (kept.some(k => k.toLowerCase().includes(label.toLowerCase()) && k.toLowerCase() !== label.toLowerCase())) continue;
    for (let i = kept.length - 1; i >= 0; i -= 1) {
      if (label.toLowerCase().includes(kept[i].toLowerCase()) && label.toLowerCase() !== kept[i].toLowerCase()) kept.splice(i, 1);
    }
    if (kept.length < 4) kept.push(label);
  }
  return kept;
}

function senseLabelAt(sense, entrySlur) {
  const w = senseWording(sense, entrySlur);
  return w.length ? w[0] : '';
}

function computeRating(entry, signals) {
  const system = ratingSystemFor(entry, signals);
  const rel = (signals && signals.relevantSenses && signals.relevantSenses.length)
    ? signals.relevantSenses
    : [{ tags: (entry.types || []).map(t => t.toLowerCase()), glosses: [] }];
  const entrySlur = Boolean(signals && signals.isSlur) || entry.slur === true;
  const sevList = rel.map(s => severityForSense(s, entrySlur));
  const sorted = sevList.slice().sort((a, b) => a - b);
  const strongestBase = sorted[sorted.length - 1];
  const generalBase = sorted[Math.floor((sorted.length - 1) / 2)];
  let strongestSense = rel[sevList.indexOf(strongestBase)] || rel[0];
  let generalSense = rel[sevList.indexOf(generalBase)] || rel[0];

  // Apply label-template modifiers only when the sense tags did not already
  // carry the same modifier.
  const allRelTags = new Set();
  for (const s of rel) for (const t of s.tags || []) allRelTags.add(String(t).toLowerCase());
  const tlbText = (signals.tlbPhrases || []).join(' | ').toLowerCase();
  let tlbMod = 0;
  if (tlbText && /\b(?:mildly|somewhat|slightly|possibly|sometimes|often|usually)\b/.test(tlbText) &&
      !['mildly', 'slightly', 'somewhat', 'possibly', 'sometimes', 'often', 'usually'].some(t => allRelTags.has(t))) {
    tlbMod -= 0.45;
  }
  if (tlbText && /\b(?:strongly|very|extremely)\b/.test(tlbText) &&
      !['strongly', 'very', 'extremely'].some(t => allRelTags.has(t))) {
    tlbMod += 0.55;
  }

  const strongest = strongestBase + tlbMod;
  let general = generalBase + tlbMod;
  const diff = strongestBase - generalBase;
  let strongSenseNote = '';
  if (diff >= 0.95) {
    // Do not let a milder main sense average away a much stronger sense.
    general = Math.max(general, strongest - 0.7);
    const label = senseLabelAt(strongestSense, entrySlur) || 'much stronger';
    strongSenseNote = label;
  } else if (diff >= 0.45) {
    const label = senseLabelAt(strongestSense, entrySlur);
    if (label) strongSenseNote = label;
  }

  const pos = entry.pos || [];
  const posAdjMap = {
    Interjection: 0.25, Phrase: 0.08, Proverb: 0.08, 'Prepositional phrase': 0.08,
    Suffix: -0.12, Prefix: -0.12, Infix: -0.12, Interfix: -0.12, Circumfix: -0.12,
    'Proper noun': 0.05, Contraction: 0.05,
    Particle: -0.05, Pronoun: -0.05, Determiner: -0.05, Preposition: -0.05, Postposition: -0.05,
    Conjunction: -0.05, Numeral: -0.05, Article: -0.05,
    Noun: 0, Verb: 0, Adjective: 0, Adverb: 0, Letter: 0, Symbol: 0, Character: 0
  };
  const posAdj = pos.length ? pos.reduce((a, p) => a + (posAdjMap[p] ?? 0), 0) / pos.length : 0;

  const totalSenses = signals.totalSenses || rel.length;
  const senseAdj = totalSenses <= 1 ? 0.1 : totalSenses === 2 ? 0 : totalSenses === 3 ? -0.04 : totalSenses <= 5 ? -0.1 : -0.18;

  let slurAdj = 0;
  if (entrySlur) {
    slurAdj += 0.25;
    if (allRelTags.has('ethnic') || allRelTags.has('racial') || allRelTags.has('religious')) slurAdj += 0.08;
  }

  let regionAdj = 0;
  const rLabels = (signals.regions && signals.regions.labels) || [];
  const rBuckets = (signals.regions && signals.regions.buckets) || [];
  if (signals.regions && signals.regions.dialectal) regionAdj -= 0.08;
  if (rBuckets.includes('Global')) regionAdj += 0.1;
  else if (rBuckets.length >= 3) regionAdj += 0.08;
  else if (rBuckets.length === 2) regionAdj += 0.04;
  else if (rBuckets.length === 1 && !signals.regions.dialectal) regionAdj -= 0.04;

  const exampleAdj = signals.example ? 0.1 : 0;

  let systemAdj = 0;
  if (system === 'word-part') systemAdj -= 0.12;
  else if (system === 'expression') systemAdj += 0.07;

  let score = general + posAdj + senseAdj + slurAdj + regionAdj + exampleAdj + systemAdj;
  score = clamp(score, 0.5, 5.6);
  if (entrySlur) {
    score = Math.max(score, system === 'japanese' ? 3.15 : 3.6);
  }

  const thresholds = system === 'japanese'
    ? [1.65, 2.15, 3.15, 4.35]
    : [1.45, 1.95, 3.05, 4.25];
  let rating;
  if (score < thresholds[0]) rating = 1;
  else if (score < thresholds[1]) rating = 2;
  else if (score < thresholds[2]) rating = 3;
  else if (score < thresholds[3]) rating = 4;
  else rating = 5;

  // A word with a warning label from the cited source cannot sit at Mild (1).
  // Register modifiers and a high sense count may lower the score, but they
  // must not hide the warning label that put the word in the list.
  const hasWarningLabel = entrySlur || rel.some(s => severityTagsForSense(s).length > 0);
  if (hasWarningLabel && rating < 2) rating = 2;

  return {
    system, rating, score, strongest, general, diff, strongSenseNote,
    labels: labelsForSignals(entry, signals || { relevantSenses: rel, tlbPhrases: [] }),
    generalSense, strongestSense, rel
  };
}

function bulkStrengthNote(entry, system, signals, computed) {
  const info = computed || computeRating(entry, signals);
  const labels = info.labels || [];
  const posTextParts = (entry.pos || []).map(p => p.toLowerCase());
  const posText = posTextParts.length ? joinWords(posTextParts) : (KIND_BY_SYSTEM[system] || 'word');
  const labelPart = labels.length
    ? `Wiktionary uses ${quoteList(labels.slice(0, 4))} for this ${posText}`
    : `Wiktionary tags this ${posText} as a warning term`;
  const totalSenses = (signals && signals.totalSenses) || info.rel.length;
  const extras = [];
  extras.push(totalSenses === 1 ? 'one sense' : `${totalSenses} senses`);
  if (signals && signals.example) extras.push('an example of use');
  if (signals && signals.regions && signals.regions.labels && signals.regions.labels.length) {
    extras.push(`${joinWords(signals.regions.labels.slice(0, 3))} usage`);
  }
  if (signals && signals.isSlur) extras.push('a slur tag');
  if (signals && signals.isPhrase) extras.push('phrase or compound status');
  else if (signals && signals.isCompound) extras.push('compound status');
  if (signals && signals.archaic) extras.push('an archaic or obsolete label');
  let text = `Estimated from several Wiktionary signals. ${labelPart}, and records ${joinWords(extras)}.`;
  if (info.strongSenseNote) {
    text += ` One sense is stronger, and Wiktionary labels it "${info.strongSenseNote}".`;
  }
  text += ' Those signals set the rating because the dictionary doesn\'t print a 1 to 5 score.';
  const scaleNote = system === 'japanese'
    ? ' Rating uses the Japanese scale.'
    : system !== 'standard'
      ? ` Rating uses the ${RATING_SYSTEMS[system].label.toLowerCase()}.`
      : '';
  return text + scaleNote;
}

// Used for generated bulk entries. The dictionary labels and other source
// signals are real source data; the numeric rating is an estimate and stays
// marked as one.
function rateBulkEntry(e, signals) {
  if (signals) {
    const computed = computeRating(e, signals);
    return {
      strength: computed.rating,
      strength_note: bulkStrengthNote(e, computed.system, signals, computed),
      strength_system: computed.system,
      strength_estimated: true
    };
  }
  const system = ratingSystemFor(e);
  return {
    strength: strengthForTags((e.types || []).filter(t => SEVERITY_TAGS.includes(t)), system),
    strength_note: `Estimated on the dictionary tags. Wiktionary calls this ${KIND_BY_SYSTEM[system] || 'word'} ${joinWords(tagWordsFor(e) || ['a warning term'])}, but doesn't give a 1 to 5 rating.`,
    strength_system: system,
    strength_estimated: true
  };
}

module.exports = {
  RATING_SYSTEMS, RATING_SYSTEM_KEYS, SEVERITY_TAGS, SEVERITY_KEYS,
  ratingSystemFor, strengthForTags, bulkStrengthNote, rateBulkEntry, joinWords, tagWordsFor,
  computeRating, severityForSense, severityTagsForSense, senseWording, labelsForSignals
};
