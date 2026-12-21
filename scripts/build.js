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
const { renderHome, renderBrowse, buildBrowseFiles, renderCategories, renderCategoryShell, CATEGORY_PAGE_SIZE } = require('./lib/pages');
const { renderWordPage } = require('./lib/word-page');
const { renderMethod, renderQuality, renderSources, SOURCE_PAGE_SIZE } = require('./lib/info-pages');
const { runCopyCheck } = require('./check-copy');

// GitHub Pages serves sites up to 1 GiB. Keep the published build below
// 900 MiB so the next data pass has headroom and cannot cross the limit.
const SIZE_WARN_BYTES = 850 * 1024 * 1024;
const SIZE_LIMIT_BYTES = 900 * 1024 * 1024;

function squeeze(html) {
  return html
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .replace(/>\n</g, '><')
    .trim() + '\n';
}

function write(file, html) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, squeeze(html), 'utf8');
}

function syncReadmeStats(model) {
  const file = path.join(ROOT, 'README.md');
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  const start = '<!-- stats:start -->';
  const end = '<!-- stats:end -->';
  const a = text.indexOf(start);
  const b = text.indexOf(end);
  if (a < 0 || b < 0 || b < a) return;
  const { stats } = model;
  const block = [
    start,
    `- **${stats.entries} entries** in **${stats.languages} languages** and **${stats.families} language families**`,
    `- **${stats.categories} filter values** across **${stats.dimensions} filter fields**`,
    `- **${stats.sources} sources**`,
    `- **${stats.documented} documented**, **${stats.limited} limited**, **${stats.folklore} folklore**`,
    `- **${stats.slurs} slur entries**, each with a target and harm note`,
    `- **${stats.archaic} archaic entries**`,
    `- **${stats.withMissing} entries** with at least one "Some information unavailable" field`,
    `- **${stats.rated} entries rated**: **${stats.estimated} estimated** and **${stats.rated - stats.estimated} from cited sources**`,
    end
  ].join('\n');
  const next = text.slice(0, a) + block + text.slice(b + end.length);
  if (next !== text) fs.writeFileSync(file, next, 'utf8');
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
    console.error('\nFix the data and run the build again.\n');
    process.exit(1);
  }

  const { stats, entries, categories } = model;

  let copyResult;
  try {
    copyResult = runCopyCheck({ root: ROOT, entries });
  } catch (err) {
    console.error('\nBuild stopped: copy check failed.\n');
    console.error(err.message);
    process.exit(1);
  }

  if (checkOnly) {
    console.log(`Data is valid: ${stats.entries} entries, ${stats.languages} languages, ${stats.families} language families.`);
    console.log(`Evidence: ${stats.documented} documented, ${stats.limited} limited, ${stats.folklore} folklore. ${stats.slurs} slur entries.`);
    console.log(`Categories: ${stats.categories}. Unique sources: ${stats.sources}. Entries with missing-info notice: ${stats.withMissing}. Rated: ${stats.rated} (${stats.estimated} estimated).`);
    console.log(copyResult.summary);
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
  const qualityAudit = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'quality-audit.json'), 'utf8'));
  const qualityFixes = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'quality-fixes.json'), 'utf8'));
  write(path.join(OUT_DIR, 'quality.html'), renderQuality(model, { audit: qualityAudit, fixes: qualityFixes }));

  // Browse loads a small index first. Display chunks load for the languages on
  // the current page, and search chunks load once on the first search.
  const browse = buildBrowseFiles(model);
  write(path.join(OUT_DIR, 'assets', 'browse-index.js'), browse.indexJs);
  for (const chunk of browse.displayChunks) {
    write(path.join(OUT_DIR, 'assets', 'browse-chunks', `${chunk.slug}.js`), chunk.js);
  }
  for (const chunk of browse.searchChunks) {
    write(path.join(OUT_DIR, 'assets', 'browse-search', `${chunk.cid}.js`), chunk.js);
  }
  for (const bucket of browse.searchIndexFiles) {
    write(path.join(OUT_DIR, 'assets', 'browse-search-index', `${bucket.bucket}.js`), bucket.js);
  }

  // One page per word or phrase.
  entries.forEach((e, i) => {
    write(path.join(OUT_DIR, 'words', `${e.id}.html`), renderWordPage(model, e, i));
  });

  // Old category URLs become thin redirect shells that open the matching
  // Browse filter. This keeps bookmarks working without the megabytes of
  // pre-rendered entry lists.
  const orderedCats = [...categories].sort((a, b) => byAlpha(a.dimKey, b.dimKey) || byAlpha(a.display, b.display));
  let categoryShellFiles = 0;
  for (const cat of orderedCats) {
    const totalPages = Math.max(1, Math.ceil(cat.entries.length / CATEGORY_PAGE_SIZE));
    for (let page = 1; page <= totalPages; page += 1) {
      const name = `${cat.id}${page === 1 ? '' : `-p${page}`}.html`;
      write(path.join(OUT_DIR, 'categories', name), renderCategoryShell(cat, { page }));
      categoryShellFiles += 1;
    }
  }

  // Sources, split into shorter pages when there are many references.
  const sourcePages = Math.max(1, Math.ceil(model.sources.length / SOURCE_PAGE_SIZE));
  for (let page = 1; page <= sourcePages; page += 1) {
    write(path.join(OUT_DIR, `sources${page === 1 ? '' : `-p${page}`}.html`), renderSources(model, { page }));
  }

  // Tell GitHub Pages to serve the files as-is (no Jekyll processing).
  write(path.join(OUT_DIR, '.nojekyll'), '');

  const dirBytes = dir => fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, item) => {
    const full = path.join(dir, item.name);
    return sum + (item.isDirectory() ? dirBytes(full) : fs.statSync(full).size);
  }, 0);

  // A tiny machine-readable build report, useful for checks and docs.
  const buildInfo = {
    generatedAt: new Date().toISOString(),
    entries: stats.entries,
    wordPages: entries.length,
    categories: stats.categories,
    categoryPageFiles: 0,
    categoryShellFiles,
    categoryPageSize: CATEGORY_PAGE_SIZE,
    browseIndexBytes: browse.stats.indexBytes,
    browseDisplayChunkFiles: browse.stats.displayChunkFiles,
    browseSearchChunkFiles: browse.stats.searchChunkFiles,
    browseDisplayChunkBytes: browse.stats.displayChunkBytes,
    browseSearchChunkBytes: browse.stats.searchChunkBytes,
    browseSearchIndexFiles: browse.stats.searchIndexFiles,
    browseSearchIndexBytes: browse.stats.searchIndexBytes,
    sourcePages,
    sourcePageSize: SOURCE_PAGE_SIZE,
    languages: stats.languages,
    families: stats.families,
    uniqueSources: stats.sources,
    evidence: { documented: stats.documented, limited: stats.limited, folklore: stats.folklore },
    slurs: stats.slurs,
    archaic: stats.archaic,
    withMissingInfo: stats.withMissing,
    unrated: stats.unrated,
    rated: stats.rated,
    estimatedRatings: stats.estimated,
    ratingScales: Object.fromEntries(stats.ratingSystems),
    copyCheck: copyResult.summary,
    sizeLimitBytes: SIZE_LIMIT_BYTES
  };
  const infoJson = JSON.stringify(buildInfo, null, 2) + '\n';
  buildInfo.totalBytes = dirBytes(OUT_DIR) + Buffer.byteLength(infoJson) + 1;
  write(path.join(OUT_DIR, 'build-info.json'), JSON.stringify(buildInfo, null, 2) + '\n');

  if (buildInfo.totalBytes > SIZE_LIMIT_BYTES) {
    console.error(`Build stopped: site size ${(buildInfo.totalBytes / 1048576).toFixed(1)} MiB (${buildInfo.totalBytes} bytes) is over the ${(SIZE_LIMIT_BYTES / 1048576).toFixed(0)} MiB limit. Do not publish this build.`);
    process.exit(1);
  }

  syncReadmeStats(model);

  const ms = Date.now() - started;
  console.log(`Built ${entries.length} word pages, ${categoryShellFiles} category redirect shells (${categories.length} categories) and ${sourcePages} source pages in ${ms} ms.`);
  console.log(`${stats.languages} languages, ${stats.families} language families, ${stats.sources} unique sources.`);
  console.log(`Entries with missing-info notice: ${stats.withMissing}. Rated: ${stats.rated} (${stats.estimated} estimated, ${stats.rated - stats.estimated} from cited sources).`);
  console.log(copyResult.summary);
  console.log(`Site size: ${(buildInfo.totalBytes / 1048576).toFixed(1)} MiB (${buildInfo.totalBytes} bytes). Limit: ${(SIZE_LIMIT_BYTES / 1048576).toFixed(0)} MiB.`);
  if (buildInfo.totalBytes > SIZE_WARN_BYTES) console.log(`Warning: site size is over the ${(SIZE_WARN_BYTES / 1048576).toFixed(0)} MiB warning line. Trim data or pages before adding more entries.`);
  console.log(`Output: ${path.relative(ROOT, OUT_DIR)}/index.html (open directly, or serve the dist/ folder).`);
}

main();
