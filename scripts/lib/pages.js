'use strict';

const {
  esc, icon, normalize, ERAS, EVIDENCE_LABELS, STRENGTH_LABELS, STRENGTH_DESCRIPTIONS,
  DIMENSIONS, dimensionByKey, catValueSlug, catValueDisplay, MISSING, slugify
} = require('./common');

const CATEGORY_PAGE_SIZE = 80;

const DIM_INTROS = {
  language: 'Languages in the list, including historical stages such as Latin and Old English.',
  family: 'Languages grouped by the family they belong to.',
  region: 'Parts of the world where the words are used. An entry can have more than one region.',
  era: 'The period when the word was first recorded, where a date is known.',
  type: 'The kind of profanity: insult, sexual, scatological, blasphemy, slur, oath, intensifier, interjection, anatomical or a dictionary tag such as vulgar or offensive.',
  strength: 'A rating from 1 to 5 for how strong the word is in its main speech community. Context can change it.',
  pos: 'How the word works in a sentence. An entry can have more than one part of speech.',
  origin: 'How the word entered the language or was formed.',
  script: 'The writing system used for the headword and example.',
  slur: 'Whether the word targets a group of people. Slur pages explain who is targeted and why it harms.',
  archaic: 'Whether the word is out of everyday use or belongs to an older stage of the language.',
  length: 'How many letters and digits the headword has. Short is 1 to 4, Medium is 5 to 8 and Long is 9 or more.',
  evidence: 'How much documentation exists for the entry: documented, limited or folklore.'
};

const {
  layout, entryGrid, entryRowList, catLink, breadcrumbs, pageHeader, statCard, strengthMeter,
  typePills, flagBadges, catHref, sectionTitle
} = require('./ui');

// ---------------------------------------------------------------------------
// Pager for long lists (category pages, sources)
// ---------------------------------------------------------------------------

function pageNumbers(current, total) {
  const wanted = new Set([1, total, current - 2, current - 1, current, current + 1, current + 2]);
  const nums = [...wanted].filter(n => n >= 1 && n <= total).sort((a, b) => a - b);
  const out = [];
  let prev = 0;
  for (const n of nums) {
    if (prev && n - prev > 1) out.push('gap');
    out.push(n);
    prev = n;
  }
  return out;
}

function pagerHtml(current, total, hrefFor, label) {
  if (total <= 1) return '';
  const items = pageNumbers(current, total).map(n => {
    if (n === 'gap') return '<span class="pager-gap" aria-hidden="true">...</span>';
    if (n === current) return `<span class="pager-current" aria-current="page">${n}</span>`;
    return `<a class="pager-link" href="${hrefFor(n)}" aria-label="Page ${n}">${n}</a>`;
  }).join('');
  const prev = current > 1
    ? `<a class="pager-link pager-prev" href="${hrefFor(current - 1)}" rel="prev">${icon('arrow-left', 16)} Previous</a>`
    : `<span class="pager-link pager-prev is-disabled" aria-disabled="true">${icon('arrow-left', 16)} Previous</span>`;
  const next = current < total
    ? `<a class="pager-link pager-next" href="${hrefFor(current + 1)}" rel="next">Next ${icon('arrow-right', 16)}</a>`
    : `<span class="pager-link pager-next is-disabled" aria-disabled="true">Next ${icon('arrow-right', 16)}</span>`;
  return `<nav class="pager" aria-label="${esc(label)}">${prev}<span class="pager-pages">${items}</span>${next}<p class="pager-status">Page ${current} of ${total}</p></nav>`;
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

function renderHome(model) {
  const { stats, byId } = model;
  const featuredIds = ['futuo-la', 'merde-fr', 'khuy-ru', 'kuso-ja', 'kuma-sw', 'vittu-fi'];
  const featured = featuredIds.map(id => byId.get(id)).filter(Boolean);

  const body = `
  <section class="hero">
    <div class="wrap">
      <div class="hero-banner-frame">
        <h1 class="hero-banner">
          <picture>
            <source type="image/webp" srcset="assets/branding/banner-480.webp 480w, assets/branding/banner-800.webp 800w, assets/branding/banner-1200.webp 1200w, assets/branding/banner-1600.webp 1600w" sizes="(max-width: 700px) calc(100vw - 32px), (max-width: 1228px) calc(100vw - 48px), 1132px">
            <img src="assets/branding/banner-800.png" width="1600" height="520" alt="THE CUSSWORD ENCYCLOPEDIA in blue-to-magenta block letters around Earth. The words shit, damn and fuck appear on white labels." fetchpriority="high" decoding="async">
          </picture>
        </h1>
      </div>
      <div class="hero-intro">
        <div class="hero-copy">
          <p class="kicker">${icon('spark', 16)} Swear words, insults, oaths and slurs, with sources</p>
          <p class="hero-lead">A growing list of swear words, insults and slurs from many languages and eras. Every entry shows what the word means, where it is used and where the information comes from.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="browse.html">${icon('search', 19)} Browse and search</a>
            <a class="btn btn-secondary btn-lg" href="categories.html">${icon('grid', 19)} Browse categories</a>
          </div>
          <p class="hero-small">The list includes offensive words. Slur pages explain who a word targets and why it harms.</p>
        </div>
        <aside class="hero-panel" aria-label="The list at a glance">
          <p class="panel-label">At a glance</p>
          <div class="stat-grid">
            ${statCard(stats.entries, 'entries', 'book')}
            ${statCard(stats.languages, 'languages', 'globe')}
            ${statCard(stats.families, 'language families', 'branch')}
            ${statCard(stats.categories, 'categories', 'grid')}
          </div>
          <div class="panel-foot">
            <p>${icon('check', 15)} ${stats.documented} documented · ${stats.limited} limited${stats.folklore ? ` · ${stats.folklore} folklore` : ''}</p>
            <p>${icon('alert', 15)} ${stats.slurs} slur entries, each with a note on its target and harm</p>
            <p>${icon('hourglass', 15)} ${stats.archaic} archaic entries</p>
          </div>
        </aside>
      </div>
    </div>
  </section>

  <section class="wrap home-honesty" aria-labelledby="scope-title">
    <div class="honesty-card">
      <div class="honesty-icon">${icon('info', 24)}</div>
      <div>
        <h2 id="scope-title">What is in this list</h2>
        <p>No list can hold every swear word ever spoken. This one has <strong>${stats.entries} entries in ${stats.languages} languages</strong> so far. We add a word only when a dictionary or other reference records it. If a detail is missing, the entry says &ldquo;Some information unavailable&rdquo;.</p>
        <p><a class="text-link" href="method.html">How we build the list ${icon('arrow-right', 16)}</a></p>
      </div>
    </div>
  </section>

  <section class="wrap home-how" aria-labelledby="how-title">
    <div class="section-title"><p class="kicker">Start here</p><h2 id="how-title">Ways to browse</h2></div>
    <div class="how-grid">
      <article class="how-card">
        <span class="how-icon">${icon('search', 24)}</span>
        <h3>Search and filter</h3>
        <p>Search the text of every entry. Then narrow the list by language, region, era, strength, type or any other filter.</p>
        <a class="text-link" href="browse.html">Open Browse ${icon('arrow-right', 16)}</a>
      </article>
      <article class="how-card">
        <span class="how-icon">${icon('grid', 24)}</span>
        <h3>Start from a category</h3>
        <p>Every filter value has its own page. Open one to see the matching words and links to nearby categories.</p>
        <a class="text-link" href="categories.html">See all ${stats.categories} categories ${icon('arrow-right', 16)}</a>
      </article>
      <article class="how-card">
        <span class="how-icon">${icon('book', 24)}</span>
        <h3>Read an entry</h3>
        <p>Each word page shows the meaning, usage, grammar, history, an example and sources. When a detail is missing, the page says so.</p>
        <a class="text-link" href="#featured">See sample entries ${icon('arrow-right', 16)}</a>
      </article>
    </div>
  </section>

  <section class="wrap home-featured" id="featured" aria-labelledby="featured-title">
    <div class="section-title-row">
      <div class="section-title"><p class="kicker">Sample entries</p><h2 id="featured-title">A few entries to start with</h2></div>
      <a class="btn btn-secondary" href="browse.html">${icon('list', 18)} See all ${stats.entries} entries</a>
    </div>
    ${entryGrid(featured, '', { compact: true })}
  </section>

  <section class="wrap home-closing">
    <div class="closing-card">
      <div>
        <p class="kicker">Keep browsing</p>
        <h2>Narrow the list your way.</h2>
        <p>${stats.categories} categories and ${DIMENSIONS.length} filters, all built from the same data file.</p>
      </div>
      <div class="closing-actions">
        <a class="btn btn-primary" href="browse.html">${icon('filter', 18)} Open Browse</a>
        <a class="btn btn-secondary" href="method.html">${icon('info', 18)} Read the method</a>
      </div>
    </div>
  </section>`;

  return layout({
    title: 'THE CUSSWORD ENCYCLOPEDIA',
    description: `A searchable list of ${stats.entries} swear words, insults, oaths and slurs in ${stats.languages} languages and ${stats.families} language families. Every entry lists its sources.`,
    base: '', active: 'home', body, bodyClass: 'page-home'
  });
}

// ---------------------------------------------------------------------------
// Browse and search
// ---------------------------------------------------------------------------

function firstSentenceText(text) {
  const m = String(text == null ? '' : text).match(/^(.+?[.!?])(?:\s|$)/);
  return m ? m[1] : String(text == null ? '' : text);
}

function searchTagsFor(e) {
  return [].concat(
    e.types, e.pos, e.origins, [e.script], [e.strength == null ? 'not rated' : String(e.strength)],
    e.archaic ? ['archaic'] : [], e.slur ? ['slur'] : [], [e.family], e.regions, [e.era]
  ).join(' ');
}

// Only recorded content goes into the search body. Missing-info notices, empty
// placeholders and fields already present in the index are left out so the
// search chunks stay small. Family, regions and era are searched through tags.
function searchBodyFor(e) {
  return normalize([
    e.branch, e.period, e.area, e.usage, e.grammar, e.etymology, e.first_attested,
    e.evidence_note, e.slur_target, e.related, e.example, e.example_romanization, e.example_translation,
    e.sources.map(s => s.title)
  ].flat().filter(v => v && v !== MISSING && v !== 'Not recorded' && v !== 'Not dated').join(' '));
}

const SEARCH_CHUNK_SIZE = 180;
const TRI_BUCKETS = 64;

function triBucket(g) {
  let h = 0;
  for (let i = 0; i < g.length; i += 1) h = ((h * 31) + g.charCodeAt(i)) >>> 0;
  return h % TRI_BUCKETS;
}

function addTrigrams(text, cid, map) {
  for (let i = 0; i <= text.length - 3; i += 1) {
    const g = text.slice(i, i + 3);
    let set = map.get(g);
    if (!set) { set = new Set(); map.set(g, set); }
    set.add(cid);
  }
}

function browseDims(model) {
  return model.dimensions.map(d => ({
    key: d.key, label: d.label, short: d.shortLabel || d.label, icon: d.icon,
    options: d.categories.map(c => ({ value: String(c.value), display: c.display }))
  }));
}

// Browse data is split into four parts:
//   1. a small global index with facet codes, sort keys and ids for every entry
//   2. one display chunk per language (definition and first usage sentence)
//   3. search chunks split by language, 180 entries per chunk
//   4. 64 small trigram index buckets that map query text to search chunks
// The page loads the index first. Display chunks load for the languages on the
// current page. A search loads only the trigram buckets for its letters and the
// search chunks that can contain every query token.
function buildBrowseFiles(model) {
  const dims = browseDims(model);
  const optIndex = {};
  model.dimensions.forEach(d => {
    optIndex[d.key] = new Map(d.categories.map((c, i) => [String(c.value), i]));
  });
  const idx = (key, value) => {
    const map = optIndex[key];
    const i = map ? map.get(String(value)) : undefined;
    if (i === undefined) throw new Error(`Browse index: no option ${key}=${value}`);
    return i;
  };

  const records = model.entries.map(e => [
    e.id, e.headword,
    idx('language', e.language), idx('family', e.family),
    e.regions.map(r => idx('region', r)),
    idx('era', e.era), e.strength,
    e.types.map(t => idx('type', t)),
    e.pos.map(p => idx('pos', p)),
    e.origins.map(o => idx('origin', o)),
    idx('script', e.script), idx('evidence', e.evidence),
    e.archaic ? 1 : 0, e.slur ? 1 : 0,
    idx('length', e._lengthBucket), e._length
  ]);

  const displaySlugs = {};
  const displayChunks = [];
  const searchChunks = [];
  const trigrams = new Map();

  const byLanguage = new Map();
  model.entries.forEach(e => {
    if (!byLanguage.has(e.language)) byLanguage.set(e.language, []);
    byLanguage.get(e.language).push(e);
  });

  let nextCid = 0;
  for (const [language, list] of byLanguage) {
    const slug = slugify(language);
    displaySlugs[language] = slug;
    const rows = list.map(e => {
      const row = [e.literal, firstSentenceText(e.usage)];
      const rom = e.romanization === MISSING ? '' : e.romanization;
      if (rom) row.push(rom);
      return row;
    });
    const js = `window.__CUSS_DISPLAY__=window.__CUSS_DISPLAY__||{};window.__CUSS_DISPLAY__[${JSON.stringify(slug)}]=${JSON.stringify(rows).replace(/</g, '\\u003c')};\n`;
    displayChunks.push({ slug, language, count: rows.length, js, bytes: Buffer.byteLength(js) });

    for (let start = 0; start < list.length; start += SEARCH_CHUNK_SIZE) {
      const slice = list.slice(start, start + SEARCH_CHUNK_SIZE);
      const cid = nextCid;
      nextCid += 1;
      const searchRows = slice.map(e => {
        const body = searchBodyFor(e);
        const rom = e.romanization === MISSING ? '' : e.romanization || '';
        const row = [normalize(e.literal), body, e.literal, firstSentenceText(e.usage), rom];
        const full = normalize([
          e.headword, rom, e.language, searchTagsFor(e), e.literal, body
        ].join(' '));
        addTrigrams(full, cid, trigrams);
        return row;
      });
      const js = `window.__CUSS_SEARCH__=window.__CUSS_SEARCH__||{};window.__CUSS_SEARCH__[${cid}]=${JSON.stringify(searchRows).replace(/</g, '\\u003c')};\n`;
      searchChunks.push({ cid, language, start, count: slice.length, js, bytes: Buffer.byteLength(js) });
    }
  }

  const bucketMaps = Array.from({ length: TRI_BUCKETS }, () => new Map());
  for (const [g, set] of trigrams) {
    bucketMaps[triBucket(g)].set(g, [...set].sort((a, b) => a - b).join(','));
  }
  const searchIndexFiles = bucketMaps.map((map, bucket) => {
    const obj = Object.fromEntries(map);
    const js = `window.__CUSS_TRI__=window.__CUSS_TRI__||{};window.__CUSS_TRI__[${bucket}]=${JSON.stringify(obj).replace(/</g, '\\u003c')};\n`;
    return { bucket, js, bytes: Buffer.byteLength(js) };
  });

  const index = {
    v: 2,
    total: records.length,
    baseDisplay: 'assets/browse-chunks/',
    baseSearch: 'assets/browse-search/',
    baseSearchIndex: 'assets/browse-search-index/',
    searchChunkSize: SEARCH_CHUNK_SIZE,
    searchBuckets: TRI_BUCKETS,
    display: displaySlugs,
    eraOrder: ERAS,
    strengthLabels: STRENGTH_LABELS,
    evidenceLabels: EVIDENCE_LABELS,
    dims,
    entries: records
  };
  const indexJs = `window.__CUSS_INDEX__=${JSON.stringify(index).replace(/</g, '\\u003c')};\n`;
  return {
    indexJs, displayChunks, searchChunks, searchIndexFiles,
    stats: {
      indexBytes: Buffer.byteLength(indexJs),
      displayChunkFiles: displayChunks.length,
      searchChunkFiles: searchChunks.length,
      displayChunkBytes: displayChunks.reduce((s, c) => s + c.bytes, 0),
      searchChunkBytes: searchChunks.reduce((s, c) => s + c.bytes, 0),
      searchIndexFiles: searchIndexFiles.length,
      searchIndexBytes: searchIndexFiles.reduce((s, c) => s + c.bytes, 0)
    }
  };
}

function renderBrowse(model) {
  const { stats } = model;
  const body = `
  <header class="page-header page-header-tight"><div class="wrap">
    <p class="kicker">${icon('search', 16)} Search and filter</p>
    <h1>Browse and search</h1>
    <p class="lead">Search the text of every entry. Then use the filters to narrow the list. Counts update as you go.</p>
  </div></header>

  <section class="wrap browse-shell" aria-label="Search and filter entries">
    <div class="browse-topbar">
      <label class="search-box" for="q">
        ${icon('search', 21)}
        <span class="sr-only">Search all entries</span>
        <input id="q" name="q" type="search" placeholder="Search words, meanings, languages, sources" autocomplete="off" spellcheck="false">
        <button class="icon-button" id="clear-q" type="button" aria-label="Clear search" hidden>${icon('x', 18)}</button>
      </label>
      <button class="btn btn-secondary filter-toggle" id="filter-toggle" type="button" aria-expanded="false" aria-controls="filters">
        ${icon('filter', 18)} <span>Filters</span> <span class="count" id="filter-count">0</span>
      </button>
      <label class="sort-control" for="sort">
        <span class="sort-label">${icon('sort', 17)} Sort</span>
        <select id="sort">
          <option value="relevance">Best match</option>
          <option value="headword-asc">Headword A-Z</option>
          <option value="headword-desc">Headword Z-A</option>
          <option value="strength-desc">Strongest first</option>
          <option value="strength-asc">Mildest first</option>
          <option value="era-asc">Oldest first</option>
          <option value="era-desc">Newest first</option>
          <option value="language-asc">Language A-Z</option>
          <option value="length-asc">Shortest headword first</option>
          <option value="length-desc">Longest headword first</option>
        </select>
      </label>
    </div>

    <div class="active-row" id="active-filters" aria-live="polite"></div>

    <div class="browse-layout">
      <aside class="filters" id="filters" aria-label="Filters">
        <div class="filters-head">
          <div><p class="panel-label">Filters</p><p class="filters-hint">Pick as many values as you like. Inside one group, a word needs to match at least one value. Across groups, it must match every group.</p></div>
          <button class="btn btn-quiet" id="reset-filters" type="button">${icon('reset', 16)} Reset</button>
        </div>
        <div id="filter-groups" class="filter-groups"></div>
      </aside>

      <section class="results" aria-label="Search results">
        <div class="results-summary" id="results-summary" aria-live="polite"></div>
        <div id="results"></div>
        <nav class="pager" id="pager" aria-label="Result pages"></nav>
      </section>
    </div>
  </section>
  <noscript>
    <div class="wrap"><div class="callout callout-info"><div class="callout-icon">${icon('info', 22)}</div><div><h2>Search and filters need JavaScript</h2><p>You can still read every entry from <a href="categories.html">the category index</a> or open a category such as <a href="categories/type-slur.html">Slur</a>.</p></div></div></div>
  </noscript>`;

  const extraScript = `<script src="assets/browse-index.js" defer></script>\n  <script src="assets/browse.js" defer></script>`;
  return layout({
    title: 'Browse and search',
    description: `Search and filter all ${stats.entries} entries by language, family, region, era, type, strength, part of speech, origin, script, slur status, archaic status and length.`,
    base: '', active: 'browse', body, bodyClass: 'page-browse', extraScript
  });
}

// ---------------------------------------------------------------------------
// Category index
// ---------------------------------------------------------------------------

function renderCategories(model) {
  const { stats, dimensions } = model;
  const jump = dimensions.map(d => `<a class="jump-link" href="#dim-${d.key}">${icon(d.icon, 16)}<span>${esc(d.label)}</span><span class="count">${d.categories.length}</span></a>`).join('');
  const sections = dimensions.map(d => {
    const tiles = d.categories.map(c => `<a class="category-tile" href="categories/${c.id}.html">
        <span class="tile-name">${esc(c.display)}</span>
        <span class="count" aria-label="${c.count} entries">${c.count}</span>
      </a>`).join('');
    return `<section class="dimension-section" id="dim-${d.key}" aria-labelledby="dim-${d.key}-title">
      <div class="dimension-head">
        <div class="dimension-title"><span class="dimension-icon">${icon(d.icon, 23)}</span><div><h2 id="dim-${d.key}-title">${esc(d.label)}</h2><p>${esc(DIM_INTROS[d.key] || '')}</p></div></div>
        <span class="dimension-meta">${d.categories.length} categories</span>
      </div>
      <div class="cat-grid">${tiles}</div>
    </section>`;
  }).join('');

  const body = `
  ${pageHeader({
    kicker: 'Categories',
    title: 'All categories',
    lead: `Every filter value has its own page. Right now there are <strong>${stats.categories} categories</strong> across <strong>${dimensions.length} fields</strong>. Open a category to see its entries and related categories.`,
    meta: `<a class="btn btn-primary" href="browse.html">${icon('search', 18)} Browse and search</a>`
  })}
  <div class="wrap">
    <nav class="jump-nav" aria-label="Jump to a filter field">${jump}</nav>
    ${sections}
    <div class="closing-card"><div><p class="kicker">Need two filters?</p><h2>Combine them in Browse.</h2><p>A category page shows one value at a time. Browse lets you combine filters and search the text at the same time.</p></div><div class="closing-actions"><a class="btn btn-primary" href="browse.html">${icon('filter', 18)} Open Browse</a></div></div>
  </div>`;
  return layout({
    title: 'All categories',
    description: `All ${stats.categories} categories across languages, families, regions, eras, types, strength, grammar, origin, script, slur status, archaic status and length.`,
    base: '', active: 'categories', body, bodyClass: 'page-categories'
  });
}

// ---------------------------------------------------------------------------
// Single category page (with optional paging for large categories)
// ---------------------------------------------------------------------------

function renderCategory(model, cat, { page = 1, pageSize = CATEGORY_PAGE_SIZE } = {}) {
  const base = '../';
  const dim = dimensionByKey(cat.dimKey);
  const params = new URLSearchParams();
  params.set(cat.dimKey, String(cat.value));
  const browseHref = `${base}browse.html?${params.toString()}`;
  const totalPages = Math.max(1, Math.ceil(cat.entries.length / pageSize));
  const cur = Math.min(Math.max(1, page), totalPages);
  const shown = cat.entries.slice((cur - 1) * pageSize, cur * pageSize);
  const pageHref = n => `${cat.id}${n === 1 ? '' : `-p${n}`}.html`;
  const pager = pagerHtml(cur, totalPages, pageHref, `Pages in ${cat.dimLabel}: ${cat.display}`);
  const pagerTop = totalPages > 1 ? pager : '';
  const crumbs = breadcrumbs([
    { label: 'Home', href: `${base}index.html` },
    { label: 'Categories', href: `${base}categories.html` },
    { label: cat.dimLabel, href: `${base}categories.html#dim-${cat.dimKey}` },
    { label: cat.display }
  ]);
  const related = cat.related.length
    ? `<div class="related-cats">${cat.related.map(x => catLink(x.cat, base)).join('')}</div>`
    : `<p class="muted">No other category shares entries with this one yet.</p>`;
  const pageNote = totalPages > 1 ? ` Page ${cur} of ${totalPages}.` : '';

  const body = `
  <header class="page-header category-header"><div class="wrap">
    ${crumbs}
    <p class="kicker">${icon(cat.dimIcon, 16)} ${esc(cat.dimLabel)} category</p>
    <h1>${esc(cat.display)}</h1>
    <p class="lead">${esc(cat.blurb)}</p>
    <div class="page-meta">
      <span class="meta-pill">${icon('book', 16)} ${cat.count} ${cat.count === 1 ? 'entry' : 'entries'}</span>
      <a class="btn btn-primary" href="${browseHref}">${icon('filter', 18)} Open in Browse</a>
      <a class="btn btn-secondary" href="${base}categories.html">${icon('grid', 18)} All categories</a>
    </div>
  </div></header>

  <section class="wrap category-body">
    <section class="related-panel" aria-labelledby="related-cats-title">
      <div class="section-title"><p class="kicker">Related</p><h2 id="related-cats-title">Related categories</h2></div>
      <p class="muted">These categories share entries with <strong>${esc(cat.display)}</strong>. The number on each link is the size of that category.</p>
      ${related}
    </section>

    <section aria-labelledby="cat-entries-title">
      <div class="section-title-row">
        <div class="section-title"><p class="kicker">${cat.count} ${cat.count === 1 ? 'entry' : 'entries'}${totalPages > 1 ? ` · page ${cur} of ${totalPages}` : ''}</p><h2 id="cat-entries-title">Entries in this category</h2></div>
        <a class="text-link" href="${base}browse.html?${params.toString()}">${icon('search', 17)} Search within these entries</a>
      </div>
      ${pagerTop}
      ${entryRowList(shown, base)}
      ${pager}
    </section>

    <nav class="prev-next category-nav" aria-label="More categories">
      <a class="prev-next-link" href="${base}categories.html"><span class="pn-label">${icon('arrow-left', 16)} Back to</span><span class="pn-title">All categories</span></a>
      <a class="prev-next-link pn-right" href="${base}browse.html?${params.toString()}"><span class="pn-label">Add more filters ${icon('arrow-right', 16)}</span><span class="pn-title">Open in Browse</span></a>
    </nav>
  </section>`;

  return layout({
    title: `${cat.dimLabel}: ${cat.display}${cur > 1 ? ` (page ${cur})` : ''}`,
    description: `${cat.count} entries in the category ${cat.dimLabel}: ${cat.display}. ${cat.blurb}${pageNote}`,
    base, active: 'categories', body, bodyClass: 'page-category'
  });
}

module.exports = {
  renderHome, renderBrowse, buildBrowseFiles, renderCategories, renderCategory,
  pagerHtml, pageNumbers, CATEGORY_PAGE_SIZE
};
