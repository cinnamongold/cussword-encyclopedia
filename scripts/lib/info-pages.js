'use strict';

const {
  esc, icon, ERAS, EVIDENCE_LABELS, EVIDENCE_DESCRIPTIONS, STRENGTH_LABELS, STRENGTH_DESCRIPTIONS,
  TYPES, TYPE_DESCRIPTIONS, ORIGIN_DESCRIPTIONS, LENGTH_BUCKETS, LENGTH_DESCRIPTION, FAMILIES,
  REGION_ORDER, DIMENSIONS, EVIDENCE_ORDER
} = require('./common');
const { layout, pageHeader, statCard, strengthMeter, catHref } = require('./ui');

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
      ${key === 'folklore' && n === 0 ? '<p class="fine-print">No current entry rests only on folklore. Where a popular folk claim surrounds a real word, the entry says so in its etymology or evidence note.</p>' : ''}
    </article>`;
  }).join('');

  const strengthRows = [1, 2, 3, 4, 5].map(n => `<tr><th scope="row">${strengthMeter(n)}</th><td>${esc(STRENGTH_DESCRIPTIONS[n])}</td></tr>`).join('');

  const typeCards = TYPES.map(t => `<div class="mini-card"><h3>${esc(t)} <span class="count">${stats.types.get(t) || 0}</span></h3><p>${esc(TYPE_DESCRIPTIONS[t])}</p></div>`).join('');

  const eraRows = ERAS.map(era => `<tr><th scope="row">${esc(era)}</th><td class="num">${stats.eras.get(era) || 0}</td></tr>`).join('');

  const familyRows = FAMILIES.filter(f => stats.familiesMap.get(f)).map(f => `<tr><th scope="row">${esc(f)}</th><td class="num">${stats.familiesMap.get(f)}</td><td>${[...stats.languagesMap.keys()].filter(l => model.entries.some(e => e.language === l && e.family === f)).sort((a, b) => a.localeCompare(b)).map(esc).join(', ')}</td></tr>`).join('');

  const dimRows = dimensions.map(d => `<tr><th scope="row">${esc(d.label)}</th><td class="num">${d.categories.length}</td><td>${d.categories.map(c => `${esc(c.display)} (${c.count})`).join(', ')}</td></tr>`).join('');

  const originCards = Object.entries(ORIGIN_DESCRIPTIONS).map(([k, v]) => `<div class="mini-card"><h3>${esc(k)}</h3><p>${esc(v)}</p></div>`).join('');

  const body = `
  ${pageHeader({
    kicker: 'Reference',
    title: 'Method and limits',
    lead: `How the encyclopedia is built, what its labels mean, and where its coverage stops. This edition has <strong>${stats.entries} entries in ${stats.languages} languages and ${stats.families} language families</strong>, with ${stats.categories} category pages.`,
    meta: `<a class="btn btn-secondary" href="browse.html">${icon('search', 18)} Browse the entries</a> <a class="btn btn-secondary" href="sources.html">${icon('link', 18)} Sources</a>`
  })}
  <div class="wrap narrow method-body">

    <section id="scope" class="method-section">
      <h2>What this edition covers</h2>
      <div class="stat-grid stat-grid-light">
        ${statCard(stats.entries, 'entries', 'book')}
        ${statCard(stats.languages, 'languages', 'globe')}
        ${statCard(stats.families, 'language families', 'branch')}
        ${statCard(stats.sources, 'unique sources', 'link')}
      </div>
      <p>The corpus spans ancient, medieval, early modern, 19th-century, 20th-century and contemporary material. It includes everyday insults, sexual and scatological vulgarities, blasphemous oaths, intensifiers, interjections, group slurs and archaic words that have dropped out of ordinary use. Every entry lists at least one source, all ten era buckets are populated, and every entry explains how strong the word is and how certain the evidence is.</p>
      <p>Coverage is uneven, as the documentary record is uneven. Some languages have detailed historical dictionaries and slang studies; others have only modern dictionary entries. The table below shows exactly where this edition's entries sit.</p>
      <div class="table-scroll">
        <table class="data-table">
          <caption>Entries by language family</caption>
          <thead><tr><th scope="col">Family</th><th scope="col" class="num">Entries</th><th scope="col">Languages represented</th></tr></thead>
          <tbody>${familyRows}</tbody>
        </table>
      </div>
    </section>

    <section id="not-complete" class="method-section">
      <h2>Why this is not “every cuss word ever”</h2>
      <div class="callout callout-info"><div class="callout-icon">${icon('info', 22)}</div><div><p><strong>A complete list of every profane word ever spoken cannot be built.</strong> This site does not pretend otherwise. It is a documented, growing selection, not a final census.</p></div></div>
      <ul class="method-list">
        <li><strong>Speech is open-ended.</strong> New words, compounds, euphemisms and gestures appear constantly, and most are never written down.</li>
        <li><strong>The record is uneven.</strong> Many languages have little historical slang scholarship, and oral, rural, signed and minority languages are under-documented.</li>
        <li><strong>What counts as profanity varies.</strong> A word may be an ordinary body term in one place, a mild oath in another and a severe insult in a third. Context changes the answer.</li>
        <li><strong>Definitions have edges.</strong> Insults, slurs, swears, curses, vulgarities and taboo body words overlap. This encyclopedia uses the type labels in the next section and gives each entry more than one label where needed.</li>
        <li><strong>Some families are missing.</strong> Major families in this edition include Indo-European, Afro-Asiatic, Sino-Tibetan, Niger-Congo, Austronesian, Kra-Dai and others, but Quechuan, Uto-Aztecan, Na-Dene, Mongolic, Trans-New Guinea and many others are not yet represented.</li>
      </ul>
    </section>

    <section id="evidence" class="method-section">
      <h2>Evidence labels</h2>
      <p>Every entry has an evidence label, shown on the entry page and in Browse. The label describes the documentation for the word, not whether the word is “real” — every entry is a recorded word.</p>
      <div class="info-grid">${evidenceCards}</div>
      <p class="fine-print">“Limited” is not a judgement that a word is fake. It means the record is thin, recent or strongly regional. “Folklore” would mean a real word whose status or origin rests on a popular claim that reliable sources do not support. If a word is well documented but a false story circulates about it, the entry is still “Documented” and the false story is named in the etymology.</p>
    </section>

    <section id="strength" class="method-section">
      <h2>Strength scale</h2>
      <p>Strength is rated from 1 to 5 for the usual modern use in the main speech community. It is context-dependent: tone, setting, relationship and region can all change the force of a word. Each entry carries a note that explains those exceptions.</p>
      <div class="table-scroll">
        <table class="data-table strength-table">
          <caption>How the 1–5 scale is defined</caption>
          <thead><tr><th scope="col">Rating</th><th scope="col">What it means</th></tr></thead>
          <tbody>${strengthRows}</tbody>
        </table>
      </div>
    </section>

    <section id="types" class="method-section">
      <h2>Types of profanity</h2>
      <p>Entries can have more than one type. The count beside each type is the number of entries carrying that label.</p>
      <div class="mini-grid">${typeCards}</div>
    </section>

    <section id="reading" class="method-section">
      <h2>Era, origin, length and archaism</h2>
      <p><strong>Era.</strong> The era is the earliest securely documented period when sources support one. For living words without a securely checked early date, the modern period of the record is used; this is a record date, not a claim that the word was coined then. Words with earlier histories but uncertain first dates should be read with that limit in mind.</p>
      <div class="table-scroll">
        <table class="data-table">
          <caption>Entries by era</caption>
          <thead><tr><th scope="col">Era</th><th scope="col" class="num">Entries</th></tr></thead>
          <tbody>${eraRows}</tbody>
        </table>
      </div>
      <p><strong>Archaic.</strong> An entry is marked archaic when it is no longer in ordinary productive use, or belongs to a historical stage of a language (Latin, Old English, Old Norse, Classical Sanskrit). Such entries explain what replaced the word or where it survives. A word not marked archaic may still be dated or regional in some settings.</p>
      <p><strong>Origin type.</strong> Origin labels describe how the word entered the language, not its ultimate prehistoric root. Entries can carry more than one label, for example “Inherited” plus “Unknown / disputed” when the descent is clear but the deeper origin is not.</p>
      <div class="mini-grid">${originCards}</div>
      <p><strong>Headword length.</strong> Length counts letters and digits in the headword only; spaces, punctuation and marks do not count. Short = 1–4, Medium = 5–8, Long = 9 or more.</p>
      <ul class="inline-buckets">
        ${LENGTH_BUCKETS.map(b => `<li><strong>${b}</strong>: ${esc(LENGTH_DESCRIPTION[b])}</li>`).join('')}
      </ul>
    </section>

    <section id="slurs" class="method-section">
      <h2>Slurs and neutral description</h2>
      <p>${stats.slurs} entries are marked as slurs. A slur targets a group of people. Each slur entry gives a plain description of who is targeted and why the term harms, at the top of the page, and is tagged with the “Slur” type. The description is encyclopedic: it documents the term and its harm, does not endorse it, and does not use it as a punchline. Example sentences for slurs show an act of abuse or a reported context.</p>
      <p>Some entries are gendered or sexual insults without being marked as group slurs, because the encyclopedia reserves the label for terms that target a group. Their usage notes still explain the sexist or degrading force where it applies.</p>
    </section>

    <section id="folklore" class="method-section">
      <h2>Folklore and false etymologies</h2>
      <p>Popular stories about swear words are often wrong. This edition repeats none of them as fact. Where a well-known false story exists, the entry names it as false in the etymology or evidence note. Examples include acronym stories for <em>fuck</em> and <em>shit</em>, the “without papers” story for <em>wop</em>, the “by Our Lady” etymology for <em>bloody</em> (one of several proposed explanations, not a secure one), and the false claim that <em>squaw</em> comes from a word for female genitalia. When an origin is uncertain, the entry says so.</p>
    </section>

    <section id="sources" class="method-section">
      <h2>Sources, errors and corrections</h2>
      <p>Every entry lists its own sources with notes on what each source supports. The <a href="sources.html">Sources page</a> collects all ${stats.sources} unique references and shows which entries cite each one. Sources disagree on some dates, strengths and etymologies; the entries try to show where the disagreement lies rather than hiding it. If a source link has moved, if a claim is wrong, or if you can supply a better reference for a thinly documented word, that is useful information: the data file is designed to be corrected.</p>
    </section>

    <section id="add" class="method-section">
      <h2>How to add or correct a word</h2>
      <p>The single source of truth is <code>data/entries.json</code>. Add one object to the array, then run the build. Nothing is typed twice: word pages, category pages, counts, related entries, the home-page statistics and the Browse index all come from that file.</p>
      <ol class="method-steps">
        <li>Read <code>data/SCHEMA.md</code> for the fields and controlled values.</li>
        <li>Copy an existing entry as a model. Give the new one a unique lowercase <code>id</code>; where a headword repeats in another language, add a language code such as <code>-fr</code> or <code>-ja</code>.</li>
        <li>Add at least one working source URL. Say <code>Not securely dated</code> if you cannot support a date. Use <code>limited</code> evidence if the record is thin, and never invent a word or an etymology.</li>
        <li>Run <code>node scripts/build.js</code>. The build checks the schema and stops if a field is missing or a value is outside the controlled lists.</li>
      </ol>
      <p>The <a href="categories.html">category index</a> shows every category and count. The <a href="browse.html">Browse page</a> lets you combine filters and search. If you only want to check the build, open <code>dist/index.html</code>; no server is needed.</p>
    </section>

    <section id="dimensions" class="method-section">
      <h2>All slice dimensions and their categories</h2>
      <p>Browse offers ${dimensions.length} filter groups; the category index has one page for every value. Here is the full list with counts.</p>
      <div class="table-scroll">
        <table class="data-table dim-table">
          <caption>Filter dimensions and category values (entry counts in brackets)</caption>
          <thead><tr><th scope="col">Dimension</th><th scope="col" class="num">Categories</th><th scope="col">Values</th></tr></thead>
          <tbody>${dimRows}</tbody>
        </table>
      </div>
    </section>
  </div>`;

  return layout({
    title: 'Method and limits',
    description: 'How THE CUSSWORD ENCYCLOPEDIA is built: scope, evidence labels, strength scale, types, slurs policy, folklore, era and length rules, and how to add a word.',
    base: '', active: 'method', body, bodyClass: 'page-method'
  });
}

// ---------------------------------------------------------------------------
// Sources index
// ---------------------------------------------------------------------------

function renderSources(model) {
  const { sources, byId, stats } = model;
  const groups = new Map();
  for (const s of sources) {
    const first = s.title.trim().charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(first) ? first : '#';
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(s);
  }
  const letters = [...groups.keys()].sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));
  let count = 0;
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

  const jump = letters.map(l => `<a class="jump-link" href="#src-letter-${l === '#' ? 'other' : l}">${esc(l)}</a>`).join('');
  const body = `
  ${pageHeader({
    kicker: 'Bibliography',
    title: 'Sources',
    lead: `All <strong>${stats.sources} unique sources</strong> cited by the ${stats.entries} entries, grouped by title. Each entry also lists its own sources with a note on what they support.`,
    meta: `<a class="btn btn-secondary" href="method.html">${icon('info', 18)} Method and limits</a>`
  })}
  <div class="wrap sources-body">
    <nav class="jump-nav" aria-label="Jump to sources by title letter">${jump}</nav>
    <p class="section-note">Entries with thinly documented words often rely on Wiktionary and a smaller number of regional or historical references. Each source links out to its original site; links open in a new tab.</p>
    ${sections}
  </div>`;
  return layout({
    title: 'Sources',
    description: `All ${stats.sources} unique sources cited in THE CUSSWORD ENCYCLOPEDIA, with links to every entry that uses each source.`,
    base: '', active: 'sources', body, bodyClass: 'page-sources'
  });
}

module.exports = { renderMethod, renderSources };
