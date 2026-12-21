#!/usr/bin/env node
'use strict';

/**
 * Build THE CUSSWORD ENCYCLOPEDIA as a plain static site.
 *
 * Usage:
 *   node scripts/build.js          validate data, then write dist/
 *   node scripts/build.js --check  validate data and print a summary only
 *
 * No dependencies. Node 18 or newer (uses only built-in modules).
 */

const fs = require('fs');
const path = require('path');
const { ROOT, OUT_DIR, ASSETS_DIR, loadEntries, buildModel, byAlpha } = require('./lib/common');
const { renderHome, renderBrowse, renderCategories, renderCategory } = require('./lib/pages');
const { renderWordPage } = require('./lib/word-page');
const { renderMethod, renderSources } = require('./lib/info-pages');

function write(file, html) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html, 'utf8');
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const started = Date.now();

  let model;
  try {
    model = buildModel(loadEntries());
  } catch (err) {
    console.error('\nBuild stopped: data validation failed.\n');
    console.error(err.message);
    console.error('\nFix data/entries.json and run the build again.\n');
    process.exit(1);
  }

  const { stats, entries, categories } = model;

  if (checkOnly) {
    console.log(`Data is valid: ${stats.entries} entries, ${stats.languages} languages, ${stats.families} language families.`);
    console.log(`Evidence: ${stats.documented} documented, ${stats.limited} limited, ${stats.folklore} folklore. ${stats.slurs} slur entries.`);
    console.log(`Categories: ${stats.categories}. Unique sources: ${stats.sources}.`);
    return;
  }

  // Clean output so removed entries never leave stale pages behind.
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Copy static assets first, including nested branding artwork. The original
  // source PNGs stay in the repo under assets/branding/source/ but are not
  // needed by the published site, so keep them out of dist/.
  fs.cpSync(ASSETS_DIR, path.join(OUT_DIR, 'assets'), { recursive: true });
  fs.rmSync(path.join(OUT_DIR, 'assets', 'branding', 'source'), { recursive: true, force: true });

  // Root pages.
  write(path.join(OUT_DIR, 'index.html'), renderHome(model));
  write(path.join(OUT_DIR, 'browse.html'), renderBrowse(model));
  write(path.join(OUT_DIR, 'categories.html'), renderCategories(model));
  write(path.join(OUT_DIR, 'method.html'), renderMethod(model));
  write(path.join(OUT_DIR, 'sources.html'), renderSources(model));

  // One page per word or phrase.
  entries.forEach((e, i) => {
    write(path.join(OUT_DIR, 'words', `${e.id}.html`), renderWordPage(model, e, i));
  });

  // One page per category value.
  const orderedCats = [...categories].sort((a, b) => byAlpha(a.dimKey, b.dimKey) || byAlpha(a.display, b.display));
  for (const cat of orderedCats) {
    write(path.join(OUT_DIR, 'categories', `${cat.id}.html`), renderCategory(model, cat));
  }

  // Tell GitHub Pages to serve the files as-is (no Jekyll processing).
  write(path.join(OUT_DIR, '.nojekyll'), '');

  // A tiny machine-readable build report, useful for checks and for the README.
  write(path.join(OUT_DIR, 'build-info.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    entries: stats.entries,
    wordPages: entries.length,
    categoryPages: categories.length,
    languages: stats.languages,
    families: stats.families,
    uniqueSources: stats.sources,
    evidence: { documented: stats.documented, limited: stats.limited, folklore: stats.folklore },
    slurs: stats.slurs,
    archaic: stats.archaic
  }, null, 2) + '\n');

  const ms = Date.now() - started;
  console.log(`Built ${stats.entries} word pages and ${stats.categories} category pages in ${ms} ms.`);
  console.log(`${stats.languages} languages, ${stats.families} language families, ${stats.sources} unique sources.`);
  console.log(`Output: ${path.relative(ROOT, OUT_DIR)}/index.html (open directly, or serve the dist/ folder).`);
}

main();
