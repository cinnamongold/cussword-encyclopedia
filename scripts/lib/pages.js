'use strict';

const {
  esc, icon, normalize, ERAS, EVIDENCE_LABELS, STRENGTH_LABELS, STRENGTH_DESCRIPTIONS,
  DIMENSIONS, dimensionByKey, catValueSlug, catValueDisplay
} = require('./common');

const DIM_INTROS = {
  language: 'Every language represented in the corpus, from living languages to historical stages such as Latin and Old English.',
  family: 'Languages grouped by descent from a common ancestor.',
  region: 'Broad world regions where entries are used. An entry can belong to several regions.',
  era: 'Period of earliest securely documented use, or the modern period of the record where an early date is not established.',
  type: 'The kind of profanity: insult, sexual, scatological, blasphemy, slur, oath, intensifier, interjection or anatomical.',
  strength: 'A 1–5 rating for usual modern force in the main speech community. Context can change it; every entry explains how.',
  pos: 'How the word or phrase works in a sentence. An entry can have more than one part of speech.',
  origin: 'How the word entered the language: inherited, borrowed, derived, compound, minced oath, calque or disputed.',
  script: 'The writing system of the headword and example, shown in its own script with a romanised reading where given.',
  slur: 'Whether the entry targets a group of people. Slurs carry a plain note on their target and harm.',
  archaic: 'Whether the word has dropped out of ordinary use or belongs to a historical stage of its language.',
  length: 'Headword length in letters and digits: Short is 1–4, Medium is 5–8 and Long is 9 or more.',
  evidence: 'How well documented the entry is: documented, limited or folklore. The label is shown on every entry page.'
};
const {
  layout, entryGrid, entryCard, catLink, breadcrumbs, pageHeader, statCard, strengthMeter,
  typePills, flagBadges, catHref, sectionTitle
} = require('./ui');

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
            <img src="assets/branding/banner-1200.png" srcset="assets/branding/banner-480.png 480w, assets/branding/banner-800.png 800w, assets/branding/banner-1200.png 1200w" sizes="(max-width: 700px) calc(100vw - 32px), (max-width: 1228px) calc(100vw - 48px), 1132px" width="1600" height="520" alt="THE CUSSWORD ENCYCLOPEDIA — blue-to-magenta block letters arc around Earth, with the words shit, damn and fuck on white labels." fetchpriority="high" decoding="async">
          </picture>
        </h1>
      </div>
      <div class="hero-intro">
        <div class="hero-copy">
          <p class="kicker">${icon('spark', 16)} A sourced reference of profanity, insults, oaths and slurs</p>
          <p class="hero-lead">What people have called each other, sworn by, and muttered when things go wrong — across languages, regions and eras, with the evidence shown.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="browse.html">${icon('search', 19)} Browse &amp; search</a>
            <a class="btn btn-secondary btn-lg" href="categories.html">${icon('grid', 19)} All categories</a>
          </div>
          <p class="hero-small">Entries include offensive words. Slurs are explained neutrally, with notes on who they target and why they harm.</p>
        </div>
        <aside class="hero-panel" aria-label="Encyclopedia at a glance">
          <p class="panel-label">This edition</p>
          <div class="stat-grid">
            ${statCard(stats.entries, 'entries', 'book')}
            ${statCard(stats.languages, 'languages', 'globe')}
            ${statCard(stats.families, 'language families', 'branch')}
            ${statCard(stats.categories, 'category pages', 'grid')}
          </div>
          <div class="panel-foot">
            <p>${icon('check', 15)} ${stats.documented} documented · ${stats.limited} limited${stats.folklore ? ` · ${stats.folklore} folklore` : ''}</p>
            <p>${icon('alert', 15)} ${stats.slurs} slur entries with a target and harm note</p>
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
        <h2 id="scope-title">What this is — and what it is not</h2>
        <p>No book can hold every profane word ever spoken. This edition is a <strong>sourced selection of ${stats.entries} entries in ${stats.languages} languages and ${stats.families} language families</strong>, from ancient Latin and Old English to current slang. A word is here because a dictionary or other reference records it. Thin evidence is marked as limited. Uncertain origins are called uncertain. Nothing is invented.</p>
        <p><a class="text-link" href="method.html">Read the method and limits ${icon('arrow-right', 16)}</a></p>
      </div>
    </div>
  </section>

  <section class="wrap home-how" aria-labelledby="how-title">
    <div class="section-title"><p class="kicker">Three ways in</p><h2 id="how-title">How to browse</h2></div>
    <div class="how-grid">
      <article class="how-card">
        <span class="how-icon">${icon('search', 24)}</span>
        <h3>Search and filter</h3>
        <p>Use <a href="browse.html">Browse</a> to search every entry's text, then narrow the list by language, family, region, era, type, strength, part of speech, origin, script, slur status, archaic status, length or evidence.</p>
        <a class="text-link" href="browse.html">Open Browse ${icon('arrow-right', 16)}</a>
      </article>
      <article class="how-card">
        <span class="how-icon">${icon('grid', 24)}</span>
        <h3>Start from a category</h3>
        <p>Every filter value has its own page. Category pages show how many entries they hold, link to related categories and list every matching word or phrase.</p>
        <a class="text-link" href="categories.html">See all ${stats.categories} categories ${icon('arrow-right', 16)}</a>
      </article>
      <article class="how-card">
        <span class="how-icon">${icon('book', 24)}</span>
        <h3>Read an entry</h3>
        <p>Each word page gives meaning, usage, grammar, etymology, first attestation, an example with translation, related words, category links and its sources.</p>
        <a class="text-link" href="#featured">See sample entries ${icon('arrow-right', 16)}</a>
      </article>
    </div>
  </section>

  <section class="wrap home-featured" id="featured" aria-labelledby="featured-title">
    <div class="section-title-row">
      <div class="section-title"><p class="kicker">Sample entries</p><h2 id="featured-title">Six words to start with</h2></div>
      <a class="btn btn-secondary" href="browse.html">${icon('list', 18)} See all ${stats.entries} entries</a>
    </div>
    ${entryGrid(featured, '', { compact: true })}
  </section>

  <section class="wrap home-closing">
    <div class="closing-card">
      <div>
        <p class="kicker">Keep exploring</p>
        <h2>Slice the corpus your way.</h2>
        <p>${stats.categories} category pages and ${DIMENSIONS.length} ways to filter it. Every count on this site is generated from the same data file.</p>
      </div>
      <div class="closing-actions">
        <a class="btn btn-primary" href="browse.html">${icon('filter', 18)} Open Browse</a>
        <a class="btn btn-secondary" href="method.html">${icon('info', 18)} Read the method</a>
      </div>
    </div>
  </section>`;

  return layout({
    title: 'THE CUSSWORD ENCYCLOPEDIA',
    description: 'A sourced, searchable reference to profanity, insults, oaths and slurs across 50 languages and 13 language families, from ancient words to current slang.',
    base: '', active: 'home', body, bodyClass: 'page-home'
  });
}

// ---------------------------------------------------------------------------
// Browse and search
// ---------------------------------------------------------------------------

function browseRecord(e) {
  const head = normalize(e.headword);
  const rom = normalize(e.romanization);
  const lang = normalize(e.language);
  const lit = normalize(e.literal);
  const tags = normalize([e.types, e.pos, e.origins, e.script, String(e.strength), e.archaic ? 'archaic' : '', e.slur ? 'slur' : ''].flat().join(' '));
  const body = normalize([
    e.family, e.branch, e.regions, e.era, e.period, e.area, e.usage, e.grammar, e.etymology, e.first_attested,
    e.evidence_note, e.slur_target, e.related, e.example, e.example_romanization, e.example_translation,
    e.sources.map(s => s.title)
  ].flat().join(' '));
  return {
    id: e.id, headword: e.headword, romanization: e.romanization, script: e.script,
    language: e.language, family: e.family, branch: e.branch, regions: e.regions, area: e.area,
    era: e.era, eraIndex: ERAS.indexOf(e.era), period: e.period, literal: e.literal, types: e.types,
    strength: e.strength, strengthLabel: STRENGTH_LABELS[e.strength], pos: e.pos, origins: e.origins,
    evidence: e.evidence, evidenceLabel: EVIDENCE_LABELS[e.evidence], slur: e.slur, archaic: e.archaic,
    related: e.related, length: e._length, lengthBucket: e._lengthBucket, usage: e.usage,
    firstAttested: e.first_attested, exampleTranslation: e.example_translation, evidenceNote: e.evidence_note,
    slurTarget: e.slur_target, search: { head, rom, lang, lit, tags, body }
  };
}

function browseDims(model) {
  return model.dimensions.map(d => ({
    key: d.key, label: d.label, short: d.shortLabel || d.label, icon: d.icon, extra: !!d.extra,
    options: d.categories.map(c => ({ value: String(c.value), display: c.display, id: c.id }))
  }));
}

function renderBrowse(model) {
  const data = JSON.stringify({ dims: browseDims(model), entries: model.entries.map(browseRecord) }).replace(/</g, '\\u003c');
  const body = `
  <header class="page-header page-header-tight"><div class="wrap">
    <p class="kicker">${icon('search', 16)} Search the whole encyclopedia</p>
    <h1>Browse &amp; search</h1>
    <p class="lead">Search across meanings, usage, grammar, etymology, examples and source titles. Then combine any filters below. Every count updates as you narrow the list.</p>
  </div></header>

  <section class="wrap browse-shell" aria-label="Search and filter entries">
    <div class="browse-topbar">
      <label class="search-box" for="q">
        ${icon('search', 21)}
        <span class="sr-only">Full-text search</span>
        <input id="q" name="q" type="search" placeholder="Search words, meanings, languages, etymologies…" autocomplete="off" spellcheck="false">
        <button class="icon-button" id="clear-q" type="button" aria-label="Clear search" hidden>${icon('x', 18)}</button>
      </label>
      <button class="btn btn-secondary filter-toggle" id="filter-toggle" type="button" aria-expanded="false" aria-controls="filters">
        ${icon('filter', 18)} <span>Filters</span> <span class="count" id="filter-count">0</span>
      </button>
      <label class="sort-control" for="sort">
        <span class="sort-label">${icon('sort', 17)} Sort</span>
        <select id="sort">
          <option value="relevance">Best match</option>
          <option value="headword-asc">Headword A–Z</option>
          <option value="headword-desc">Headword Z–A</option>
          <option value="strength-desc">Strongest first</option>
          <option value="strength-asc">Mildest first</option>
          <option value="era-asc">Oldest first</option>
          <option value="era-desc">Newest first</option>
          <option value="language-asc">Language A–Z</option>
          <option value="length-asc">Shortest headword first</option>
          <option value="length-desc">Longest headword first</option>
        </select>
      </label>
    </div>

    <div class="active-row" id="active-filters" aria-live="polite"></div>

    <div class="browse-layout">
      <aside class="filters" id="filters" aria-label="Filter entries">
        <div class="filters-head">
          <div><p class="panel-label">Narrow the list</p><p class="filters-hint">Pick any number of values. Values inside one group are combined with OR; different groups are combined with AND.</p></div>
          <button class="btn btn-quiet" id="reset-filters" type="button">${icon('reset', 16)} Reset</button>
        </div>
        <div id="filter-groups" class="filter-groups"></div>
      </aside>

      <section class="results" aria-label="Search results">
        <div class="results-summary" id="results-summary" aria-live="polite"></div>
        <div id="results"></div>
      </section>
    </div>
  </section>
  <noscript>
    <div class="wrap"><div class="callout callout-info"><div class="callout-icon">${icon('info', 22)}</div><div><h2>JavaScript is needed for search and filters</h2><p>You can still read every entry through <a href="categories.html">the category index</a> or open a category such as <a href="categories/type-slur.html">Slur</a>.</p></div></div></div>
  </noscript>`;

  const extraScript = `<script id="encyclopedia-data" type="application/json">${data}</script>\n  <script src="assets/browse.js" defer></script>`;
  return layout({
    title: 'Browse & search',
    description: 'Search and filter every entry by language, family, region, era, type, strength, part of speech, origin, script, slur status, archaic status and length.',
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
        <div class="dimension-title"><span class="dimension-icon">${icon(d.icon, 23)}</span><div><h2 id="dim-${d.key}-title">${esc(d.label)}${d.extra ? '<span class="optional-tag">Also a filter</span>' : ''}</h2><p>${esc(DIM_INTROS[d.key] || '')}</p></div></div>
        <span class="dimension-meta">${d.categories.length} categories${d.extra ? '' : ' · filterable in Browse'}</span>
      </div>
      <div class="cat-grid">${tiles}</div>
    </section>`;
  }).join('');

  const body = `
  ${pageHeader({
    kicker: 'Category index',
    title: 'All categories',
    lead: `Every way to slice the encyclopedia, with live counts. There are <strong>${stats.categories} category pages</strong> across <strong>${dimensions.length} dimensions</strong>. Each page lists its entries and links to related categories.`,
    meta: `<a class="btn btn-primary" href="browse.html">${icon('search', 18)} Search and combine filters</a>`
  })}
  <div class="wrap">
    <nav class="jump-nav" aria-label="Jump to a category dimension">${jump}</nav>
    ${sections}
    <div class="closing-card"><div><p class="kicker">Need two filters at once?</p><h2>Combine them in Browse.</h2><p>Category pages show one slice each. Browse lets you combine any number of slices and search the text at the same time.</p></div><div class="closing-actions"><a class="btn btn-primary" href="browse.html">${icon('filter', 18)} Open Browse</a></div></div>
  </div>`;
  return layout({
    title: 'All categories',
    description: `Index of all ${stats.categories} category pages across languages, families, regions, eras, types, strength, grammar, origin, script, slur status, archaic status and length.`,
    base: '', active: 'categories', body, bodyClass: 'page-categories'
  });
}

// ---------------------------------------------------------------------------
// Single category page
// ---------------------------------------------------------------------------

function renderCategory(model, cat) {
  const base = '../';
  const dim = dimensionByKey(cat.dimKey);
  const params = new URLSearchParams();
  params.set(cat.dimKey, String(cat.value));
  const browseHref = `${base}browse.html?${params.toString()}`;
  const crumbs = breadcrumbs([
    { label: 'Home', href: `${base}index.html` },
    { label: 'Categories', href: `${base}categories.html` },
    { label: cat.dimLabel, href: `${base}categories.html#dim-${cat.dimKey}` },
    { label: cat.display }
  ]);
  const related = cat.related.length
    ? `<div class="related-cats">${cat.related.map(x => catLink(x.cat, base)).join('')}</div>`
    : `<p class="muted">No other category shares entries with this one.</p>`;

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
      <div class="section-title"><p class="kicker">Keep slicing</p><h2 id="related-cats-title">Related categories</h2></div>
      <p class="muted">These categories share entries with <strong>${esc(cat.display)}</strong>. The number is the total size of each category.</p>
      ${related}
    </section>

    <section aria-labelledby="cat-entries-title">
      <div class="section-title-row">
        <div class="section-title"><p class="kicker">${esc(cat.dimLabel)} · ${cat.count} ${cat.count === 1 ? 'entry' : 'entries'}</p><h2 id="cat-entries-title">Entries in this category</h2></div>
        <a class="text-link" href="${base}browse.html?${params.toString()}">${icon('search', 17)} Search within these entries</a>
      </div>
      ${entryGrid(cat.entries, base, { compact: true })}
    </section>

    <nav class="prev-next category-nav" aria-label="More categories">
      <a class="prev-next-link" href="${base}categories.html"><span class="pn-label">${icon('arrow-left', 16)} Back to</span><span class="pn-title">All categories</span></a>
      <a class="prev-next-link pn-right" href="${base}browse.html?${params.toString()}"><span class="pn-label">Combine with other filters ${icon('arrow-right', 16)}</span><span class="pn-title">Open Browse</span></a>
    </nav>
  </section>`;

  return layout({
    title: `${cat.dimLabel}: ${cat.display}`,
    description: `${cat.count} entries in the category ${cat.dimLabel}: ${cat.display}. ${cat.blurb}`,
    base, active: 'categories', body, bodyClass: 'page-category'
  });
}

module.exports = { renderHome, renderBrowse, renderCategories, renderCategory };
