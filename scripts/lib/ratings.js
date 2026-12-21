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

const GESTURE_RE = /\b(?:hand gesture|middle finger|fig sign|physical gesture|disrespectful gesture|the finger\b)/i;

function ratingSystemFor(e) {
  const pos = e.pos || [];
  const headword = e.headword || '';
  const literal = String(e.literal || '');
  if (GESTURE_RE.test(literal) && !/point the finger at/i.test(literal)) return 'gesture';
  if (pos.some(p => ['Prefix', 'Suffix', 'Infix', 'Interfix', 'Circumfix'].includes(p)) || /^-/.test(headword) || /-$/.test(headword)) return 'word-part';
  if (pos.some(p => ['Character', 'Letter', 'Symbol'].includes(p))) return 'character';
  if (pos.includes('Proper noun')) return 'name';
  if (pos.some(p => ['Phrase', 'Proverb', 'Prepositional phrase'].includes(p)) || /\s/.test(headword) || (e.origins || []).includes('Compound')) return 'expression';
  if (e.language === 'Japanese') return 'japanese';
  return 'standard';
}

function tagWordsFor(e) {
  const tags = (e.types || []).filter(t => SEVERITY_TAGS.includes(t));
  return tags.map(t => t === 'Slur' ? 'a slur' : t.toLowerCase());
}

function joinWords(words) {
  if (!words.length) return '';
  if (words.length === 1) return words[0];
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

function strengthForTags(tags, system) {
  const has = t => tags.includes(t);
  const strongCount = ['Vulgar', 'Offensive', 'Slur', 'Taboo'].filter(has).length;
  let s = 2; // every bulk entry carries at least one warning tag
  if (has('Vulgar') || has('Offensive')) s = 3;
  if (has('Slur') || has('Taboo')) s = 4;
  if (system === 'japanese') {
    // Japanese scale: keep ordinary insults and vulgar slang out of the top band;
    // only the hardest slurs and taboo combinations reach Extreme.
    if (has('Taboo') && has('Vulgar')) s = 5;
    if (has('Slur') && (has('Vulgar') || has('Taboo'))) s = 5;
    return s;
  }
  if (strongCount >= 2) s = Math.max(s, 4);
  if ((has('Slur') && (has('Vulgar') || has('Taboo'))) || (has('Taboo') && has('Vulgar'))) s = 5;
  return s;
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

function bulkStrengthNote(e, system) {
  const tags = (e.types || []).filter(t => SEVERITY_TAGS.includes(t));
  const words = joinWords(tagWordsFor(e));
  const kind = KIND_BY_SYSTEM[system] || 'word';
  const scale = system === 'japanese' ? ' on the Japanese scale' : '';
  return `Estimated${scale} from the dictionary tags. Wiktionary calls this ${kind} ${words}, but doesn't give a 1 to 5 rating.`;
}

// Used for generated bulk entries. The dictionary tags are real source data;
// the numeric rating is an estimate and is marked as one.
function rateBulkEntry(e) {
  const system = ratingSystemFor(e);
  return {
    strength: strengthForTags((e.types || []).filter(t => SEVERITY_TAGS.includes(t)), system),
    strength_note: bulkStrengthNote(e, system),
    strength_system: system,
    strength_estimated: true
  };
}

module.exports = {
  RATING_SYSTEMS, RATING_SYSTEM_KEYS, SEVERITY_TAGS,
  ratingSystemFor, strengthForTags, bulkStrengthNote, rateBulkEntry, joinWords, tagWordsFor
};
