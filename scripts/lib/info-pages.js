'use strict';

const {
  esc, icon, EVIDENCE_LABELS, EVIDENCE_DESCRIPTIONS,
  STRENGTH_DESCRIPTIONS, TYPES, TYPE_DESCRIPTIONS
} = require('./common');
const { RATING_SYSTEMS } = require('./ratings');
const { layout, pageHeader, statCard, strengthMeter } = require('./ui');
const { pagerHtml } = require('./pages');

const SOURCE_PAGE_SIZE = 150;

// ---------------------------------------------------------------------------
// Method and limits
// ---------------------------------------------------------------------------

function renderMethod(model) {
  const { stats } = model;

  const evidenceOrder = ['documented', 'limited', 'folklore'];
  const evidenceCards = evidenceOrder.map(key => {
    const n = stats.evidenceMap.get(key) || 0;
    const cls = key === 'documented' ? 'ev-documented' : key === 'limited' ? 'ev-limited' : 'ev-folklore';
    return `<article class="info-card ${cls}">
      <div class="info-card-top"><span class="info-icon">${icon(key === 'documented' ? 'check' : key === 'limited' ? 'info' : 'alert', 22)}</span><span class="count">${n} ${n === 1 ? 'entry' : 'entries'}</span></div>
      <h3>${esc(EVIDENCE_LABELS[key])}</h3>
      <p>${esc(EVIDENCE_DESCRIPTIONS[key])}</p>
      ${key === 'folklore' && n === 0 ? '<p class="fine-print">No entry rests on folklore alone. Where a popular story surrounds a real word, the entry mentions it in the etymology or evidence note.</p>' : ''}
    </article>`;
  }).join('');

  const strengthRows = [1, 2, 3, 4, 5].map(n => `<tr><th scope="row">${strengthMeter(n)}</th><td>${esc(STRENGTH_DESCRIPTIONS[n])}</td></tr>`).join('');

  const systemRows = Object.entries(RATING_SYSTEMS).map(([key, sys]) => `<tr><th scope="row">${esc(sys.label)}</th><td class="num">${stats.ratingSystems.get(key) || 0}</td><td>${esc(sys.shortRule)}</td></tr>`).join('');

  const typeCards = TYPES.map(t => `<div class="mini-card"><h3>${esc(t)} <span class="count">${stats.types.get(t) || 0}</span></h3><p>${esc(TYPE_DESCRIPTIONS[t])}</p></div>`).join('');

  const estimated = stats.estimated || 0;
  const sourced = stats.rated - estimated;

  const body = `
  ${pageHeader({
    kicker: 'About',
    title: 'Method and limits',
    lead: `What the labels mean, how the ratings are set and how to add a word. The list has <strong>${stats.entries} entries in ${stats.languages} languages</strong>, grouped into ${stats.families} language families.`,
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
      <p>Entries cover insults, slurs, sexual and scatological words, blasphemy, oaths, intensifiers, interjections and body words, from old texts to current speech. Each entry cites at least one source. When a fact is missing, the entry says &ldquo;Some information unavailable&rdquo; instead of guessing.</p>
      <p>Of the ${stats.entries} entries, ${stats.documented} are documented and ${stats.limited} are limited${stats.folklore ? `, while ${stats.folklore} rest on folklore` : ''}. ${stats.slurs} entries are marked as slurs, ${stats.archaic} as archaic, and ${stats.withMissing} carry the missing-info notice in at least one field.</p>
      <p>Some languages have large historical dictionaries and slang studies, while others have only a handful of records. The list keeps growing as sources turn up, so the total is a snapshot rather than a final count.</p>
      <p class="fine-print"><a href="quality.html">Quality audit</a>: 200 entries checked against their cited sources before and after fixes, with the ten worst errors listed.</p>
    </section>

    <section id="evidence" class="method-section">
      <h2>Evidence labels</h2>
      <p>Each entry carries one evidence label for how much documentation sits behind it. Every entry is a recorded word.</p>
      <div class="info-grid">${evidenceCards}</div>
      <p class="fine-print">&ldquo;Limited&rdquo; means the record is thin, recent or strongly regional, not that the word is fake. &ldquo;Folklore&rdquo; means a real word whose status or origin rests on a popular claim that reliable sources don't support. When a word is well documented but a false story circulates about it, the entry stays Documented and the etymology names the false story.</p>
    </section>

    <section id="strength" class="method-section">
      <h2>Strength and rating scales</h2>
      <p>Every entry has a strength rating from 1 to 5 for how strong the word feels in its main speech community. Tone, setting and region can shift that number, and entries note exceptions where sources mention them. All ${stats.entries} entries are rated: ${sourced} come from the cited sources and ${estimated} are marked Estimated.</p>
      <div class="table-scroll">
        <table class="data-table strength-table">
          <caption>What each rating means on the standard scale</caption>
          <thead><tr><th scope="col">Rating</th><th scope="col">What it means</th></tr></thead>
          <tbody>${strengthRows}</tbody>
        </table>
      </div>
      <h3>Other scales</h3>
      <p>Some entries don't behave like an ordinary word, so they use a small scale of their own. Roots, prefixes and suffixes are rated by the force they add when attached to another word. Compounds, phrases and proverbs are rated as a whole, gestures by how offensive the gesture is, and characters or names by how they read when used as an insult. Japanese entries use a scale tied to Japanese speech and broadcast standards, where many insults are milder than their English glosses suggest. The scale name appears next to the rating on each entry.</p>
      <p>A rating marked Estimated is inferred from Wiktionary's tags or from how the cited source describes the word, and the entry says which. The rest come from the cited sources. Browse lets you filter and sort by the number across every scale.</p>
      <div class="table-scroll">
        <table class="data-table">
          <caption>Rating scales and how many entries use each one</caption>
          <thead><tr><th scope="col">Scale</th><th scope="col" class="num">Entries</th><th scope="col">What it rates</th></tr></thead>
          <tbody>${systemRows}</tbody>
        </table>
      </div>
    </section>

    <section id="types" class="method-section">
      <h2>Types of profanity</h2>
      <p>A word can have more than one type. The number beside each type is how many entries carry that label. Vulgar, Offensive and similar tags come from the cited dictionary and record how that dictionary describes the word.</p>
      <div class="mini-grid">${typeCards}</div>
    </section>

    <section id="reading" class="method-section">
      <h2>Dates, origin and length</h2>
      <p><strong>Era</strong> is the earliest period with a secure date. When no date is known, the entry sits under Date not recorded and shows the missing-info notice. For a living word with no checked early date, the era reflects the modern record and doesn't claim the word was coined then.</p>
      <p><strong>Archaic</strong> marks words out of ordinary use or from an older stage of a language such as Latin or Old English. <strong>Headword length</strong> counts letters and digits only, so spaces, punctuation and accent marks don't add to the total.</p>
    </section>

    <section id="slurs" class="method-section">
      <h2>Slurs</h2>
      <p>${stats.slurs} entries are marked as group slurs. A slur attacks a group of people, and each slur page opens with a note on who the word targets and why it harms. Examples show abuse or a reported use. Some insults are sexist or degrading without targeting a group; those aren't marked as group slurs, though their usage notes explain the force where it applies.</p>
      <p>Bulk entries from the dictionary expansion often lack a target detail. Their slur note says &ldquo;Some information unavailable&rdquo; and repeats the first definition from the cited dictionary.</p>
    </section>

    <section id="sources" class="method-section">
      <h2>Sources and corrections</h2>
      <p>Every entry lists its own sources and says what each one supports. The <a href="sources.html">Sources page</a> gathers all ${stats.sources} sources and shows which entries cite each one. Sources disagree on some dates, strengths and origins, and entries show where that happens. If a link has moved, a claim is wrong, or you have a better reference for a thin entry, fix it in the data file.</p>
    </section>

    <section id="add" class="method-section">
      <h2>How to add a word</h2>
      <p>Reviewed entries live in <code>data/entries.json</code>. Bulk entries live in <code>data/lexicon/</code>, one JSON file per language. Read <code>data/SCHEMA.md</code> for the fields, controlled values and the exact notice wording.</p>
      <ol class="method-steps">
        <li>To add a reviewed word, append an object to <code>data/entries.json</code> with a unique lowercase <code>id</code>. If the headword repeats in another language, add a language code such as <code>-fr</code> or <code>-ja</code>.</li>
        <li>Give the entry a <code>strength</code> from 1 to 5, a <code>strength_system</code>, a <code>strength_estimated</code> true or false value, and a <code>strength_note</code> that says how the rating was set. Mark it estimated when the source gives no numeric rating.</li>
        <li>To grow the bulk list, edit <code>data/languages.json</code> and run <code>npm run expand</code>. It reads Kaikki's Wiktionary extracts for tags such as vulgar, offensive and slur, then writes one file per language into <code>data/lexicon/</code>. Pass <code>--refresh</code> to fetch the cached pages again.</li>
        <li>Run <code>npm run check</code> to validate, and <code>npm run build</code> to write the site. The build stops on a missing field, a repeated <code>id</code>, a value outside the controlled lists, an em dash or a flagged copy line.</li>
        <li>Use <code>Some information unavailable</code> for a missing fact and cite at least one working source URL. Don't invent a word, meaning, etymology, rating source or count.</li>
      </ol>
      <p>The <a href="categories.html">filter index</a> shows every value and count, and <a href="browse.html">Browse</a> combines filters with search.</p>
    </section>
  </div>`;

  return layout({
    title: 'Method and limits',
    description: 'What the evidence labels mean, how strength ratings and scales are set, how counts work and how to add a word.',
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
    <p class="section-note">Links open in a new tab. Many entries from the dictionary expansion cite their own Wiktionary page.</p>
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

// ---------------------------------------------------------------------------
// Quality audit
// ---------------------------------------------------------------------------

function cleanDash(value) {
  return String(value == null ? '' : value).replace(/\u2014/g, ', ');
}

function renderQuality(model, { audit, fixes }) {
  const { stats } = model;
  const before = audit.before.summary;
  const after = audit.after.summary;
  const sample = audit.sample;
  const wrongBefore = before.oneWrong + before.badlyWrong;
  const fieldLabels = {
    language: 'Language', definition: 'Definition', rating: 'Rating', tags: 'Tags',
    region: 'Region', date: 'Date', example: 'Example', slur: 'Slur target'
  };
  const fieldRows = Object.keys(fieldLabels).map(f => `<tr><th scope="row">${esc(fieldLabels[f])}</th><td class="num">${before.fieldCounts[f].fail}</td><td class="num">${after.fieldCounts[f].fail}</td></tr>`).join('');

  const errorLabels = {
    example_translation: 'Example translation',
    missing_or_extra_slang: 'Slang label',
    wrong_severity_tag: 'Severity tag',
    rating_floor: 'Rating floor',
    wrong_region: 'Region',
    date_from_other_sense: 'Date from another sense',
    slur_target_wrong: 'Slur target'
  };
  const fixText = {
    example_translation: `Example fields rebuilt from the cited sense. ${fixes.changed.exampleTranslation.toLocaleString('en-US')} translation fields, ${fixes.changed.exampleRomanization.toLocaleString('en-US')} romanization fields and ${fixes.changed.exampleText.toLocaleString('en-US')} example texts changed. An example with no translation on the cited page shows the missing-info notice.`,
    missing_or_extra_slang: `Types rebuilt from the cited sense. ${fixes.changed.types.toLocaleString('en-US')} entries changed in total, covering this class and the severity tags. Slang appears only where the cited sense is labelled slang, colloquial or informal.`,
    wrong_severity_tag: `Severity tags now come only from the cited sense. Guessed tags on gloss-derived entries were removed. These changes sit inside the ${fixes.changed.types.toLocaleString('en-US')} type changes in the row above.`,
    rating_floor: `A warning label from the cited source now sets a floor of Moderate (2). ${(fixes.before.all['1'] - fixes.after.all['1']).toLocaleString('en-US')} entries moved off Mild (1), and ${fixes.changed.rating.toLocaleString('en-US')} ratings were recalculated in total.`,
    wrong_region: `Regions rebuilt from labels on the cited sense. ${fixes.changed.region.toLocaleString('en-US')} entries changed, and ${fixes.changed.regionsRemoved.toLocaleString('en-US')} unsupported region notes were reset to the missing-info notice.`,
    date_from_other_sense: `Dates read only from the cited sense and its dated quotations. ${fixes.changed.date.toLocaleString('en-US')} entries changed, ${fixes.changed.dateRemoved.toLocaleString('en-US')} unsupported dates were reset, and ${fixes.gained.dateAny.toLocaleString('en-US')} dates were added from a quotation in the right sense.`,
    slur_target_wrong: `Target extraction reads gloss phrases and synonym lists without automatic plurals. ${fixes.changed.slurTarget.toLocaleString('en-US')} slur target notes changed, ${fixes.gained.slurTargets.toLocaleString('en-US')} targets were added, and ${fixes.slurs.withTarget.toLocaleString('en-US')} of ${fixes.slurs.total.toLocaleString('en-US')} bulk slurs now name a target that appears in the cited definition.`
  };
  const errorRows = before.errorClasses.map(c => `<tr><th scope="row">${esc(errorLabels[c.name] || c.name)}</th><td class="num">${c.count}</td><td>${esc(fixText[c.name] || 'Fixed in the corpus pass.')}</td></tr>`).join('');

  const worstRows = before.worst.map((w, i) => {
    const why = w.errors.map(e => `${fieldLabels[e.field] || e.field}: ${cleanDash(e.detail)}`).join(' ');
    return `<tr><td class="num">${i + 1}</td><td><a href="words/${esc(w.id)}.html">${esc(w.headword)}</a></td><td>${esc(w.language)}</td><td>${esc(why)}</td></tr>`;
  }).join('');

  const estimated = stats.estimated || 0;
  const sourced = stats.rated - estimated;

  const body = `
  ${pageHeader({
    kicker: 'Audit',
    title: 'Quality audit',
    lead: `A fixed sample of <strong>${sample.size} entries</strong> was checked against each entry's cited source before and after a full fix pass. The same ${sample.size} entries were checked again on the final list.`,
    meta: `<a class="btn btn-secondary" href="method.html">${icon('info', 18)} Method and limits</a> <a class="btn btn-secondary" href="sources.html">${icon('link', 18)} Sources</a>`
  })}
  <div class="wrap narrow method-body">

    <section id="result" class="method-section">
      <h2>The result in plain numbers</h2>
      <div class="stat-grid stat-grid-light">
        ${statCard(sample.size, 'entries in the fixed sample', 'book')}
        ${statCard(`${before.fullyRight} / ${before.total}`, 'fully right before fixes', 'alert')}
        ${statCard(wrongBefore, 'entries with a wrong field before fixes', 'alert')}
        ${statCard(`${after.fullyRight} / ${after.total}`, 'fully right after fixes', 'check')}
      </div>
      <p>On the first pass, ${wrongBefore} of ${before.total} entries had at least one wrong field: ${before.oneWrong} had exactly one wrong field and ${before.badlyWrong} were badly wrong. The most common error was the example translation (${before.errorClasses[0].count} entries), followed by a missing or extra Slang label (${before.errorClasses[1].count} entries). Language and definition passed on all ${before.total} entries.</p>
      <p>The same ${after.total} entries were checked again after the fixes. All ${after.fullyRight} passed all eight field checks, with ${after.oneWrong} entries in the one wrong field group and ${after.badlyWrong} in the badly wrong group. The sample did not change between the two runs.</p>
    </section>

    <section id="method" class="method-section">
      <h2>How the sample was picked</h2>
      <p>The sample was drawn with fixed seed <code>${esc(sample.seed)}</code> from the ${sample.corpusSize.toLocaleString('en-US')}-entry corpus that existed before the fix pass. It was stored in <code>data/quality-sample.json</code> so the later 4,000-entry addition could not resample it. The ${sample.size} entries cover ${Object.keys(sample.scales).length} strength scales and ${Object.keys(sample.families).length} language families.</p>
      <p>Entries are sorted by id and pooled by strength scale, with at least 3 entries per scale and the rest apportioned by scale size. Within each scale, quotas are spread over language families by fourth-root weight of bulk count, and each family pool is shuffled with a generator seeded from the hash of the seed string.</p>
      <p>Of the ${sample.size} sampled entries, ${sample.size - sample.coreIds.length} are bulk entries checked against their cached Wiktionary source pages and ${sample.coreIds.length} is a reviewed entry checked by hand against its cited source.</p>
    </section>

    <section id="fields" class="method-section">
      <h2>What counted as wrong</h2>
      <p>Each entry was checked on eight fields: language, definition, rating, tags, region, date, example and slur target. An entry is fully right when all eight fields pass. It lands in one wrong field when exactly one field fails and neither definition nor slur target fails. It lands in badly wrong when two or more fields fail, or when the definition or slur target fails.</p>
      <p>Ratings were checked against the warning labels on the cited sense and the site's rating rules. They were not a survey of native speakers. Example checks compared the quoted sentence, its translation and its romanization with the cited page.</p>
      <div class="table-scroll">
        <table class="data-table">
          <caption>Entries failing each field before and after the fixes</caption>
          <thead><tr><th scope="col">Field</th><th scope="col" class="num">Before</th><th scope="col" class="num">After</th></tr></thead>
          <tbody>${fieldRows}</tbody>
        </table>
      </div>
    </section>

    <section id="fixes" class="method-section">
      <h2>Error classes and corpus-wide fixes</h2>
      <p>Each error class found in the sample was traced to its cause in the enrichment code and fixed for the whole corpus, not only for the sampled entries. The counts below cover the ${fixes.totals.bulk.toLocaleString('en-US')} bulk entries that existed before the two 2,000-entry batches were added. The new entries went through the same enrichment step.</p>
      <div class="table-scroll">
        <table class="data-table">
          <caption>Error classes found in the sample and the fix applied across the corpus</caption>
          <thead><tr><th scope="col">Error class</th><th scope="col" class="num">Before</th><th scope="col">Corpus-wide fix</th></tr></thead>
          <tbody>${errorRows}</tbody>
        </table>
      </div>
      <p>Other changes from the same pass: usage notes were rewritten from cited labels on all ${fixes.totals.bulk.toLocaleString('en-US')} bulk entries, archaic flags changed on ${fixes.changed.archaic} entries, and ${fixes.gained.regions} region notes, ${fixes.gained.dateAny} dates and ${fixes.gained.examples} examples were added where the source gives them. Entries whose source is silent keep the exact missing-info notice.</p>
    </section>

    <section id="worst" class="method-section">
      <h2>Ten worst entries before the fixes</h2>
      <p>These entries had the most wrong fields on the first pass. Entries with a wrong definition or slur target rank ahead of other entries with the same number of wrong fields.</p>
      <div class="table-scroll">
        <table class="data-table">
          <caption>The ten worst sampled entries before the fixes</caption>
          <thead><tr><th scope="col" class="num">#</th><th scope="col">Entry</th><th scope="col">Language</th><th scope="col">What was wrong</th></tr></thead>
          <tbody>${worstRows}</tbody>
        </table>
      </div>
    </section>

    <section id="limits" class="method-section">
      <h2>What this audit does not prove</h2>
      <p>Passing the eight checks means each field matches the cited source under the audit rules. It does not prove the source is right, and it does not prove that every speaker agrees with a rating or label.</p>
      <p>Most ratings remain estimates: ${estimated.toLocaleString('en-US')} of ${stats.rated.toLocaleString('en-US')} entries are marked Estimated, and ${sourced} come from cited sources. Entries built from a slang, colloquial or informal definition take their strength from the cited definition wording because the cited sense has no severity tag. The entry note says so.</p>
      <p>The fixed sample came from the ${sample.corpusSize.toLocaleString('en-US')}-entry corpus, before the last 4,000 entries were added. Those new entries passed the same data checks and enrichment, but they were not part of this sample audit.</p>
      <p>Coverage stays uneven. Many entries still lack a region, a date or a usage example, and those fields show the missing-info notice. Source detail is thinnest for low-resource languages. The sample has ${sample.size - sample.coreIds.length} bulk entries checked by fixed rules against cached Wiktionary pages and ${sample.coreIds.length} reviewed entry checked by hand. No native-speaker panel reviewed the sample.</p>
      <p class="fine-print">Raw files: <code>data/quality-sample.json</code> (sample ids), <code>data/quality-audit.json</code> (per-entry checks) and <code>data/quality-fixes.json</code> (corpus fix counts). Run <code>node scripts/audit.js --phase=after</code> to repeat the checks.</p>
      <p><a href="method.html">Method and limits</a> explains the fields and scales. <a href="browse.html">Browse</a> opens the full list.</p>
    </section>
  </div>`;

  return layout({
    title: 'Quality audit',
    description: `Quality audit of ${sample.size} sampled entries checked against their cited sources before and after fixes.`,
    base: '', active: 'method', body, bodyClass: 'page-method'
  });
}

module.exports = { renderMethod, renderQuality, renderSources, SOURCE_PAGE_SIZE };
