#!/usr/bin/env node
'use strict';

// Copy checks for the site, docs and entry notes.
// - An em dash is rejected everywhere.
// - Any sentence that starts with "It is " or "This is " is flagged.
//   A flagged string that is truly wanted can be added to KEPT_FLAGGED with a
//   reason; the build prints the kept list so it stays visible.

const fs = require('fs');
const path = require('path');

const KEPT_FLAGGED = [
  // Examples: { file: 'scripts/lib/pages.js', text: 'This is ...', reason: '...' }
];

const SOURCE_FILES = [
  'scripts/lib/common.js',
  'scripts/lib/ui.js',
  'scripts/lib/pages.js',
  'scripts/lib/word-page.js',
  'scripts/lib/info-pages.js',
  'scripts/lib/ratings.js',
  'scripts/expand.js',
  'scripts/build.js',
  'assets/browse.js',
  'README.md',
  'CHANGELOG.md',
  'data/SCHEMA.md',
  'data/verification.md',
  'assets/branding/README.md',
  'package.json'
];

const EM_DASH_RE = /\u2014|&mdash;|&#8212;|&#x2014;/i;
const START_RE = /(?:^|[.!?:>"'`(\[]\s*|\n[ \t]*(?:[-*+]|\d+\.|#+|>)?[ \t]*)(It is |This is )/gm;

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function checkString(value, where, problems, flagged, keptSet, keptUsed) {
  if (typeof value !== 'string') return;
  if (EM_DASH_RE.test(value)) problems.push(`${where}: contains an em dash`);
  const starts = [];
  const re = /(?:^|[.!?]\s+)(It is |This is )/g;
  let m;
  while ((m = re.exec(value))) {
    const excerpt = value.slice(Math.max(0, m.index), Math.min(value.length, m.index + 90)).replace(/\s+/g, ' ').trim();
    starts.push(excerpt);
  }
  for (const excerpt of starts) {
    const key = `${where}|${excerpt}`;
    if (keptSet.has(key)) { keptUsed.add(key); continue; }
    flagged.push(`${where}: starts with "It is " or "This is " (${excerpt})`);
  }
}

function runCopyCheck({ root, entries }) {
  const problems = [];
  const flagged = [];
  const keptSet = new Set(KEPT_FLAGGED.map(k => `${k.file}|${k.text}`));
  const keptUsed = new Set();
  const keptByKey = new Map(KEPT_FLAGGED.map(k => [`${k.file}|${k.text}`, k]));

  for (const rel of SOURCE_FILES) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      if (EM_DASH_RE.test(lines[i])) problems.push(`${rel}:${i + 1}: contains an em dash`);
    }
    START_RE.lastIndex = 0;
    let m;
    while ((m = START_RE.exec(text))) {
      const line = lineOf(text, m.index + m[0].indexOf(m[1]));
      const lineText = lines[line - 1].trim().replace(/\s+/g, ' ');
      const excerpt = lineText.slice(0, 140);
      const key = `${rel}|${excerpt}`;
      // Exact allowlist entries are matched on the trimmed line excerpt.
      let allowed = false;
      for (const k of KEPT_FLAGGED) {
        if (k.file === rel && excerpt.includes(k.text)) {
          allowed = true;
          keptUsed.add(`${k.file}|${k.text}`);
        }
      }
      if (!allowed) flagged.push(`${rel}:${line}: starts with "${m[1].trim()}" (${excerpt})`);
    }
  }

  for (const e of entries || []) {
    for (const [k, v] of Object.entries(e || {})) {
      if (k === 'sources' && Array.isArray(v)) {
        v.forEach((s, i) => {
          for (const sk of ['title', 'note', 'url']) checkString(s && s[sk], `${e.id}.sources[${i}].${sk}`, problems, flagged, keptSet, keptUsed);
        });
        continue;
      }
      if (typeof v === 'string') checkString(v, `${e.id}.${k}`, problems, flagged, keptSet, keptUsed);
    }
  }

  // Markdown and JSON data docs not covered by entries.
  for (const rel of ['data/languages.json', 'data/lexicon-summary.json']) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file, 'utf8');
    if (EM_DASH_RE.test(raw)) problems.push(`${rel}: contains an em dash`);
    try {
      const data = JSON.parse(raw);
      const walk = (v, where) => {
        if (typeof v === 'string') {
          checkString(v, where, problems, flagged, keptSet, keptUsed);
        } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
        else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
      };
      walk(data, rel);
    } catch (err) {
      problems.push(`${rel}: invalid JSON`);
    }
  }

  const keptList = [...keptUsed].map(key => keptByKey.get(key)).filter(Boolean);

  if (flagged.length) {
    const err = new Error(`Copy check flagged ${flagged.length} sentence(s) starting with "It is " or "This is ":\n- ${flagged.slice(0, 80).join('\n- ')}${flagged.length > 80 ? '\n- ...' : ''}`);
    err.copyCheck = { problems, flagged, keptList };
    throw err;
  }
  if (problems.length) {
    const err = new Error(`Copy check rejected ${problems.length} em dash(es):\n- ${problems.slice(0, 80).join('\n- ')}`);
    err.copyCheck = { problems, flagged, keptList };
    throw err;
  }
  return {
    emDashes: 0,
    flaggedKept: keptList,
    summary: keptList.length
      ? `Copy check: no em dashes. Flagged starts kept: ${keptList.map(k => `${k.file} (${k.reason})`).join('; ')}.`
      : 'Copy check: no em dashes. Flagged "It is " / "This is " starts kept: none.'
  };
}

module.exports = { runCopyCheck, KEPT_FLAGGED, SOURCE_FILES };

if (require.main === module) {
  const ROOT = path.resolve(__dirname, '..');
  const { loadEntries } = require('./lib/common');
  try {
    const result = runCopyCheck({ root: ROOT, entries: loadEntries() });
    console.log(result.summary);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
