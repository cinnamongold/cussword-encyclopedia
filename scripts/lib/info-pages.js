'use strict';

const {
  esc, icon, ERAS, EVIDENCE_LABELS, EVIDENCE_DESCRIPTIONS, STRENGTH_LABELS, STRENGTH_DESCRIPTIONS,
  TYPES, TYPE_DESCRIPTIONS, ORIGIN_DESCRIPTIONS, LENGTH_BUCKETS, LENGTH_DESCRIPTION, FAMILIES,
  REGION_ORDER, DIMENSIONS, EVIDENCE_ORDER, MISSING, ERA_NOT_DATED
} = require('./common');
const { layout, pageHeader, statCard, strengthMeter, catHref } = require('./ui');
const { pagerHtml } = require('./pages');

const SOURCE_PAGE_SIZE = 150;

// ---------------------------------------------------------------------------
// Method and limits
// ---------------------------------------------------------------------------

function renderMethod(model) {
  const { stats, dimensions } = model;

  const evidenceCards = EVIDENCE_ORDER.map(key => {
    const n = stats.evidenceMap.get(key) || 0;
    const cls = key === 'documented' ? 'ev-documented' : key === 'limited' ? 'ev-limited' : 'ev-folklore';
    return `<article class="info-card ${cls}">
      <div class="info-card-top"><span class="info-icon">${icon(key === 'documented' ? 'check' : key === 'limited' ? 'info' : 'alert', 22)}</span><span class="count">${n} ${n === 1 ? 'entry' : 'entries'}</span></div>
      <h3>${esc(EVIDENCE_LABELS[key])}</h3>
      <p>${esc(EVIDENCE_DESCRIPTIONS[key])}</p>
      ${key === 'folklore' && n === 0 ? '<p class="fine-print">No entry currently rests only on folklore. Where a popular folk story surrounds a real word, the entry says so in its etymology or evidence note.</p>' : ''}
    </article>`;
  }).join('');

  const strengthRows = [1, 2, 3, 4, 5].map(n => `<tr><th scope="row">${strengthMeter(n)}</th><td>${esc(STRENGTH_DESCRIPTIONS[n])}</td></tr>`).join('');

  const typeCards = TYPES.map(t => `<div class="mini-card"><h3>${esc(t)} <span class="count">${stats.types.get(t) || 0}</span></h3><p>${esc(TYPE_DESCRIPTIONS[t])}</p></div>`).join('');

  const eraRows = ERAS.map(era => `<tr><th scope="row">${esc(era === ERA_NOT_DATED ? 'Date not recorded' : era)}</th><td class="num">${stats.eras.get(era) || 0}</td></tr>`).join('');

  const langsByFamily = new Map();
  for (const e of model.entries) {
    if (!langsByFamily.has(e.family)) langsByFamily.set(e.family, new Set());
    langsByFamily.get(e.family).add(e.language);
  }
  const familyRows = FAMILIES.filter(f => stats.familiesMap.get(f)).map(f => `<tr><th scope="row">${esc(f)}</th><td class="num">${stats.familiesMap.get(f)}</td><td>${[...langsByFamily.get(f)].sort((a, b) => a.localeCompare(b)).map(esc).join(', ')}</td></tr>`).join('');
  const missingFamilies = FAMILIES.filter(f => !stats.familiesMap.get(f));

  const dimRows = dimensions.map(d => `<tr><th scope="row">${esc(d.label)}</th><td class="num">${d.categories.length}</td><td>${d.categories.map(c => `${esc(c.display)} (${c.count})`).join(', ')}</td></tr>`).join('');

  const originCards = Object.entries(ORIGIN_DESCRIPTIONS).map(([k, v]) => `<div class="mini-card"><h3>${esc(k)}</h3><p>${esc(v)}</p></div>`).join('');

  const body = `
  ${pageHeader({
    kicker: 'About',
    title: 'Method and limits',
    lead: `How we choose words, what the labels mean and where the list stops. Right now the site has <strong>${stats.entries} entries in ${stats.languages} languages and ${stats.families} language families</strong>, with ${stats.categories} categories.`,
    meta: `<a class="btn btn-secondary" href="browse.html">${icon('search', 18)} Browse the entries</a> <a class="btn btn-secondary" href="sources.html">${icon('link', 18)} Sources</a>`
  })}
  <div class="wrap narrow method-body">

    <section id="scope" class="method-section">
      <h2>What the list covers</h2>
      <div class="stat-grid stat-grid-light">
        ${statCard(stats.entries, 'entries', 'book')}
        ${statCard(stats.languages, 'languages', 'globe')}
        ${statCard(stats.families, 'language families', 'branch')}
        ${statCard(stats.sources, 'sources', 'link')}
      </div>
      <p>The list covers insults, slurs, sexual and scatological words, blasphemy, oaths, intensifiers, interjections and body words. It includes old words and new ones. Every entry cites at least one source.</p>
      <p>Of the ${stats.entries} entries, ${stats.documented} are documented and ${stats.limited} are limited${stats.folklore ? `, and ${stats.folklore} rest on folklore` : ''}. ${stats.slurs} entries are marked as slurs, ${stats.archaic} are marked as archaic, and ${stats.withMissing} show &ldquo;Some information unavailable&rdquo; for at least one field.</p>
      <p>Some languages have large historical dictionaries and slang studies. Others have only a few dictionary entries. The table shows how the list is spread across language families.</p>
      <div class="table-scroll">
        <table class="data-table">
          <caption>Entries by language family</caption>
          <thead><tr><th scope="col">Family</th><th scope="col" class="num">Entries</th><th scope="col">Languages represented</th></tr></thead>
          <tbody>${familyRows}</tbody>
        </table>
      </div>
    </section>

    <section id="not-complete" class="method-section">
      <h2>Why the list cannot be complete</h2>
      <div class="callout callout-info"><div class="callout-icon">${icon('info', 22)}</div><div><p><strong>No one can list every swear word ever spoken.</strong> This site keeps adding words as we find reliable sources. It is not a final count.</p></div></div>
      <ul class="method-list">
        <li><strong>Language changes.</strong> People make up new insults and forget old ones, and most swearing is never written down.</li>
        <li><strong>The written record is uneven.</strong> Some languages have many dictionaries and slang studies. Others have few.</li>
        <li><strong>Strength depends on context.</strong> A word can be mild in one place and severe in another.</li>
        <li><strong>Categories overlap.</strong> A slur can also be an insult or a body word, so an entry can have more than one type.</li>
        <li><strong>Some families are still thin or missing here.</strong> ${missingFamilies.length ? `Controlled families with no entries yet: ${missingFamilies.map(esc).join(', ')}. Other families are not on our list at all.` : 'Every family on our list has at least one entry, but many families of the world are still missing.'}</li>
      </ul>
    </section>

    <section id="evidence" class="method-section">
      <h2>Evidence labels</h2>
      <p>Every entry has an evidence label. The label says how much documentation exists for the word. Every entry is a recorded word.</p>
      <div class="info-grid">${evidenceCards}</div>
      <p class="fine-print">&ldquo;Limited&rdquo; does not mean a word is fake. It means the record is thin, recent or strongly regional. &ldquo;Folklore&rdquo; is for a real word whose status or origin rests on a popular claim that reliable sources do not support. If a word is well documented but a false story circulates about it, the entry is still marked Documented, and the etymology names the false story.</p>
    </section>

    <section id="strength" class="method-section">
      <h2>Strength scale</h2>
      <p>Strength runs from 1 to 5 for the usual modern use in the main speech community. Tone, setting, relationship and region can change it. Each entry explains exceptions where we know them.</p>
      <div class="table-scroll">
        <table class="data-table strength-table">
          <caption>What each rating means</caption>
          <thead><tr><th scope="col">Rating</th><th scope="col">What it means</th></tr></thead>
          <tbody>${strengthRows}</tbody>
        </table>
      </div>
      <p>${stats.unrated
        ? `${stats.unrated} entries do not have a strength rating yet. They sit under Not rated in the Strength filter, and their pages show &ldquo;Some information unavailable&rdquo; instead of a guess.`
        : 'Every entry currently has a strength rating.'}</p>
    </section>

    <section id="types" class="method-section">
      <h2>Types of profanity</h2>
      <p>An entry can have more than one type. The number beside each type is the count of entries with that label. Vulgar and Offensive are dictionary tags from the bulk expansion. They record how the cited dictionary labels the word.</p>
      <div class="mini-grid">${typeCards}</div>
    </section>

    <section id="reading" class="method-section">
      <h2>Dates, origins and word length</h2>
      <p><strong>Era.</strong> The era is the earliest period with a secure date. If we have no date, the entry goes under Date not recorded and the page shows &ldquo;Some information unavailable&rdquo;. Where a living word has no checked early date, the modern period of the record is used. That is a record date, not a claim that the word was coined then.</p>
      <div class="table-scroll">
        <table class="data-table">
          <caption>Entries by era</caption>
          <thead><tr><th scope="col">Era</th><th scope="col" class="num">Entries</th></tr></thead>
          <tbody>${eraRows}</tbody>
        </table>
      </div>
      <p><strong>Archaic.</strong> An entry is marked archaic when it is out of ordinary use or belongs to an older stage of a language, such as Latin, Old English or Classical Sanskrit. These entries explain what replaced the word or where it survives. A word not marked archaic may still be dated or regional in some places.</p>
      <p><strong>Origin type.</strong> Origin labels describe how the word entered the language, not its deepest prehistoric root. An entry can have more than one label. For example, it can be Inherited and Unknown / disputed at the same time when the descent is clear but the deeper origin is not. Entries with no recorded etymology show &ldquo;Some information unavailable&rdquo;.</p>
      <div class="mini-grid">${originCards}</div>
      <p><strong>Headword length.</strong> We count letters and digits in the headword only. Spaces, punctuation and marks do not count.</p>
      <ul class="inline-buckets">
        ${LENGTH_BUCKETS.map(b => `<li><strong>${b}</strong>: ${esc(LENGTH_DESCRIPTION[b])}</li>`).join('')}
      </ul>
    </section>

    <section id="slurs" class="method-section">
      <h2>Slurs</h2>
      <p>${stats.slurs} entries are marked as slurs. A slur targets a group of people. Each slur page opens with a note on who the word targets and why it harms, and the entry carries the Slur type. Example sentences show abuse or a reported context. We record the word to document its history and harm. We do not endorse it.</p>
      <p>Some insults are sexist or degrading without targeting a group. They are not marked as group slurs, but their usage notes explain the force where it applies.</p>
      <p>Entries from the dictionary expansion often lack a target detail. Their slur note starts with &ldquo;Some information unavailable&rdquo; and repeats the definition from the cited dictionary.</p>
    </section>

    <section id="folklore" class="method-section">
      <h2>Folklore and false etymologies</h2>
      <p>Popular stories about swear words are often wrong. This site does not repeat them as fact. When a well-known story is false, the entry says so in its etymology or evidence note. Examples include the acronym stories for <em>fuck</em> and <em>shit</em>, the &ldquo;without papers&rdquo; story for <em>wop</em>, the &ldquo;by Our Lady&rdquo; story for <em>bloody</em> (one of several proposed explanations, not a secure one), and the false claim that <em>squaw</em> comes from a word for female genitalia. When an origin is uncertain, the entry says so.</p>
    </section>

    <section id="sources" class="method-section">
      <h2>Sources and corrections</h2>
      <p>Every entry lists its own sources and says what each one supports. The <a href="sources.html">Sources page</a> gathers all ${stats.sources} sources and shows which entries cite each one. Sources disagree on some dates, strengths and origins. The entries show where they disagree. If a link has moved, if a claim is wrong, or if you have a better reference for a thinly documented word, the data file is the place to fix it.</p>
    </section>

    <section id="add" class="method-section">
      <h2>How to add a word</h2>
      <p>The reviewed entries live in <code>data/entries.json</code>. The bulk entries live in <code>data/lexicon/</code>, with one JSON file per language. The build reads both and checks every entry before it writes a page.</p>
      <ol class="method-steps">
        <li>Read <code>data/SCHEMA.md</code> for the fields, the controlled values and the notice wording.</li>
        <li>To add one reviewed entry, append an object to <code>data/entries.json</code>. Give it a unique lowercase <code>id</code>. If the headword repeats in another language, add a language code such as <code>-fr</code> or <code>-ja</code>.</li>
        <li>To grow the bulk list, edit <code>data/languages.json</code> and run <code>npm run expand</code>. The script reads Kaikki's Wiktionary extracts for the chosen tags, such as vulgar, offensive and slur, and writes one file per language into <code>data/lexicon/</code>. Cached source pages go in <code>.cache/</code>; pass <code>--refresh</code> to fetch them again.</li>
        <li>Run <code>npm run build</code>. The build stops if a field is missing, an <code>id</code> repeats, a value is outside the controlled lists, or an em dash appears in the data.</li>
        <li>Each entry needs at least one working source URL. Write <code>Some information unavailable</code> when a fact is missing, and <code>Not securely dated</code> when a date is unknown. Never invent a word, a meaning, an etymology or a count.</li>
      </ol>
      <p>The <a href="categories.html">category index</a> shows every category and count. The <a href="browse.html">Browse page</a> lets you combine filters and search the text. To check the build without writing pages, run <code>npm run check</code>.</p>
    </section>

    <section id="dimensions" class="method-section">
      <h2>Filter fields and categories</h2>
      <p>Browse has ${dimensions.length} filter groups, and the category index has one page for every value. Here is the full list with counts. Large category pages are split into shorter pages.</p>
      <div class="table-scroll">
        <table class="data-table dim-table">
          <caption>Categories and values (entry counts in brackets)</caption>
          <thead><tr><th scope="col">Field</th><th scope="col" class="num">Categories</th><th scope="col">Values</th></tr></thead>
          <tbody>${dimRows}</tbody>
        </table>
      </div>
    </section>
  </div>`;

  return layout({
    title: 'Method and limits',
    description: 'How we build THE CUSSWORD ENCYCLOPEDIA: what the list covers, what the evidence labels mean, the strength scale, types, slurs, folklore, dates and how to add a word.',
    base: '', active: 'method', body, bodyClass: 'page-method'
  });
}

// ---------------------------------------------------------------------------
// Sources index
// ---------------------------------------------------------------------------

function renderSources(model, { page = 1, pageSize = SOURCE_PAGE_SIZE } = {}) {
  const { sources, byId, stats } = model;
  const total = sources.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const cur = Math.min(Math.max(1, page), totalPages);
  const start = (cur - 1) * pageSize;
  const slice = sources.slice(start, start + pageSize);

  const groups = new Map();
  for (const s of slice) {
    const first = s.title.trim().charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(first) ? first : '#';
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(s);
  }
  const letters = [...groups.keys()].sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));

  let count = start;
  const sections = letters.map(letter => {
    const items = groups.get(letter).map(s => {
      count += 1;
      const links = s.entries.map(id => `<a href="words/${id}.html">${esc(byId.get(id).headword)}</a>`).join(' · ');
      return `<li class="source-item" id="src-${count}">
        <div class="source-number">${count}</div>
        <div class="source-main">
          <a class="source-title" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ${icon('external', 14)}</a>
          <p class="source-cited">Cited in ${s.entries.length} ${s.entries.length === 1 ? 'entry' : 'entries'}: ${links}</p>
        </div>
      </li>`;
    }).join('');
    return `<section class="source-letter" aria-labelledby="src-letter-${letter === '#' ? 'other' : letter}">
      <h2 id="src-letter-${letter === '#' ? 'other' : letter}">${esc(letter)}</h2>
      <ol class="source-index">${items}</ol>
    </section>`;
  }).join('');

  // Jump links point to the page where each letter first appears.
  const firstByLetter = new Map();
  sources.forEach((s, i) => {
    const first = s.title.trim().charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(first) ? first : '#';
    if (!firstByLetter.has(letter)) firstByLetter.set(letter, i);
  });
  const allLetters = [...firstByLetter.keys()].sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));
  const jump = allLetters.map(l => {
    const p = Math.floor(firstByLetter.get(l) / pageSize) + 1;
    const file = `sources${p === 1 ? '' : `-p${p}`}.html`;
    return `<a class="jump-link" href="${file}#src-letter-${l === '#' ? 'other' : l}">${esc(l)}</a>`;
  }).join('');
  const hrefFor = n => `sources${n === 1 ? '' : `-p${n}`}.html`;
  const pager = pagerHtml(cur, totalPages, hrefFor, 'Source pages');
  const pageTitle = cur > 1 ? `Sources (page ${cur})` : 'Sources';

  const body = `
  ${pageHeader({
    kicker: 'References',
    title: pageTitle,
    lead: `All <strong>${stats.sources} sources</strong> cited by the ${stats.entries} entries, grouped by title. Each entry also lists its own sources with a note on what they support.`,
    meta: `<a class="btn btn-secondary" href="method.html">${icon('info', 18)} Method and limits</a>`
  })}
  <div class="wrap sources-body">
    <nav class="jump-nav" aria-label="Jump to sources by title letter">${jump}</nav>
    <p class="section-note">Every entry links to at least one source. Many entries from the dictionary expansion cite their own Wiktionary page. Each source links to its original site, and links open in a new tab.</p>
    ${pager}
    ${sections}
    ${pager}
  </div>`;
  return layout({
    title: pageTitle,
    description: `All ${stats.sources} sources cited in THE CUSSWORD ENCYCLOPEDIA, with links to every entry that uses each source.`,
    base: '', active: 'sources', body, bodyClass: 'page-sources'
  });
}

module.exports = { renderMethod, renderSources, SOURCE_PAGE_SIZE };
