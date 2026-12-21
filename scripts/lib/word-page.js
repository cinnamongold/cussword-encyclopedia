'use strict';

const {
  esc, icon, normalize, STRENGTH_LABELS, STRENGTH_DESCRIPTIONS, EVIDENCE_LABELS, EVIDENCE_DESCRIPTIONS,
  TYPE_DESCRIPTIONS, ORIGIN_DESCRIPTIONS, LENGTH_DESCRIPTION, letterCount, categoryId,
  MISSING, ERA_NOT_DATED, REGION_NOT_RECORDED
} = require('./common');
const { layout, strengthMeter, typePills, flagBadges, catHref, breadcrumbs } = require('./ui');

function linkTo(base, dimKey, value, label) {
  return `<a href="${base}categories/${categoryId(dimKey, value)}.html">${esc(label)}</a>`;
}

function fact(label, valueHtml, iconName) {
  return `<div class="fact"><dt>${icon(iconName, 15)}${esc(label)}</dt><dd>${valueHtml}</dd></div>`;
}

// Fields that can hold the "Some information unavailable" notice get a small
// visual marker, while the exact wording stays in the text.
function prose(value) {
  if (value === MISSING) return `<span class="notice-missing">${esc(MISSING)}</span>`;
  return esc(value);
}

function missingSpan() {
  return `<span class="notice-missing">${esc(MISSING)}</span>`;
}

function renderWordPage(model, e, index) {
  const base = '../';
  const langHref = catHref(base, 'language', e.language);
  const familyHref = catHref(base, 'family', e.family);
  const scriptHref = catHref(base, 'script', e.script);
  const slurLabel = e.slur ? 'Yes (see the note below)' : 'No';
  const rated = e.strength != null;
  const strengthHref = catHref(base, 'strength', rated ? String(e.strength) : 'unknown');
  const evidenceHref = catHref(base, 'evidence', e.evidence);
  const lengthHref = catHref(base, 'length', e._lengthBucket);
  const romanizedHtml = e.romanization
    ? (e.romanization === MISSING ? missingSpan() : `<strong>${esc(e.romanization)}</strong>`)
    : (e.script === 'Latin' ? 'Not needed (Latin script)' : missingSpan());
  const romanPrefix = e.romanization ? 'Romanised reading: ' : '';

  const regionUnrecorded = e.regions.length === 1 && e.regions[0] === REGION_NOT_RECORDED;
  const regionsHtml = regionUnrecorded
    ? `<a href="${catHref(base, 'region', REGION_NOT_RECORDED)}">${missingSpan()}</a>`
    : e.regions.map(r => linkTo(base, 'region', r, r)).join(', ');
  const areaHtml = e.area === MISSING ? '' : `<span class="fact-sub">${esc(e.area)}</span>`;

  const eraUnrecorded = e.era === ERA_NOT_DATED;
  const eraHtml = eraUnrecorded
    ? `<a href="${catHref(base, 'era', ERA_NOT_DATED)}">${missingSpan()}</a>`
    : `${linkTo(base, 'era', e.era, e.era)}<span class="fact-sub">${prose(e.period)}</span>`;

  const typesHtml = e.types.map(t => linkTo(base, 'type', t, t)).join(', ');
  const posHtml = e.pos.map(p => linkTo(base, 'pos', p, p)).join(', ');
  const originsHtml = e.origins.map(o => linkTo(base, 'origin', o, o)).join(', ');

  const slurBox = e.slur ? `
    <aside class="slur-note" id="slur-note" role="note" aria-labelledby="slur-note-title">
      <div class="slur-note-icon">${icon('alert', 24)}</div>
      <div>
        <p class="slur-kicker">Slur: target and harm</p>
        <h2 id="slur-note-title">This entry is a slur</h2>
        <p>${esc(e.slur_target)}</p>
        <p class="slur-caveat">We record this term to document its history and harm. We do not endorse it. When we give an example, it shows abuse or a reported context, not a slogan or a joke.</p>
      </div>
    </aside>` : '';

  const relatedHtml = e._related.length ? `
    <ul class="related-list">
      ${e._related.map(item => {
        const links = item.matches.map(m => `<a href="${base}words/${m.id}.html">${esc(m.headword)} <span class="rel-lang">(${esc(m.language)})</span></a>`).join(' <span class="rel-sep">·</span> ');
        return `<li><span class="rel-term">${esc(item.term)}</span>${links ? `<span class="rel-arrow" aria-hidden="true">${icon('arrow-right', 15)}</span><span class="rel-links">${links}</span>` : ''}</li>`;
      }).join('')}
    </ul>
    <p class="fine-print">Some terms here link to other entries in the list. Others are related words that do not have a page yet.</p>` : `<p class="muted">No related words are listed yet.</p>`;

  const seeAlsoHtml = e._seeAlso.length ? `
    <ul class="see-also-list">
      ${e._seeAlso.map(x => `<li><a href="${base}words/${x.entry.id}.html">${esc(x.entry.headword)}</a> <span class="see-also-lang">${esc(x.entry.language)}</span> <span class="see-also-why">${esc(x.reasons.join(' · '))}</span></li>`).join('')}
    </ul>` : '';

  const categoryChips = e._categories.map(cid => {
    const cat = model.catById.get(cid);
    if (!cat) return '';
    return `<a class="cat-link" href="${base}categories/${cat.id}.html"><span class="cat-link-label">${esc(cat.dimShort)}: ${esc(cat.display)}</span><span class="count">${cat.count}</span></a>`;
  }).join('');

  const sourcesHtml = e.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ${icon('external', 14)}</a><p>${esc(s.note)}</p></li>`).join('');

  const browseLangHref = `${base}browse.html?${new URLSearchParams({ language: e.language }).toString()}`;
  const prev = index > 0 ? model.entries[index - 1] : model.entries[model.entries.length - 1];
  const next = index < model.entries.length - 1 ? model.entries[index + 1] : model.entries[0];

  const crumbs = breadcrumbs([
    { label: 'Home', href: `${base}index.html` },
    { label: 'Categories', href: `${base}categories.html` },
    { label: `Language: ${e.language}`, href: langHref },
    { label: e.headword }
  ]);

  const body = `
  <article class="word-page">
    <header class="word-header"><div class="wrap narrow">
      ${crumbs}
      <p class="kicker">${linkTo(base, 'language', e.language, e.language)} <span aria-hidden="true">·</span> ${linkTo(base, 'family', e.family, e.family)} <span aria-hidden="true">·</span> ${linkTo(base, 'script', e.script, e.script)}</p>
      <div class="word-title-row">
        <div>
          <h1 class="word-title">${esc(e.headword)}</h1>
          <p class="word-sub">${romanPrefix}${romanizedHtml} <span aria-hidden="true">·</span> ${letterCount(e.headword)} letters or digits <span aria-hidden="true">·</span> ${esc(e._lengthBucket)} headword</p>
          <div class="entry-tags word-tags">${typePills(e, { base })}${flagBadges(e)}</div>
        </div>
        <aside class="strength-box" aria-label="Strength rating">
          <p class="panel-label">Strength</p>
          <a class="strength-box-link" href="${strengthHref}">${rated ? strengthMeter(e.strength) : missingSpan()}</a>
          <p class="strength-short">${rated ? esc(STRENGTH_DESCRIPTIONS[e.strength]) : 'No strength rating yet.'}</p>
        </aside>
      </div>
    </div></header>

    <div class="wrap narrow word-body">
      ${slurBox}

      <section aria-labelledby="glance-title">
        <h2 id="glance-title" class="visually-plain">At a glance</h2>
        <dl class="fact-grid">
          ${fact('Language', `${linkTo(base, 'language', e.language, e.language)}<span class="fact-sub">${esc(e.family)} · ${esc(e.branch)}</span>`, 'globe')}
          ${fact('Region and dialect', `${regionsHtml}${areaHtml}`, 'map')}
          ${fact('Era', eraHtml, 'clock')}
          ${fact('Type of profanity', typesHtml, 'tag')}
          ${fact('Strength', rated ? `<a href="${strengthHref}">${e.strength}/5 · ${esc(STRENGTH_LABELS[e.strength])}</a>` : `<a href="${strengthHref}">${missingSpan()}</a><span class="fact-sub">No strength rating yet</span>`, 'meter')}
          ${fact('Part of speech', posHtml, 'message')}
          ${fact('Origin type', originsHtml, 'root')}
          ${fact('Script and reading', `${linkTo(base, 'script', e.script, e.script)}<span class="fact-sub">${romanizedHtml}</span>`, 'pen')}
          ${fact('Evidence', `${linkTo(base, 'evidence', e.evidence, EVIDENCE_LABELS[e.evidence])}<span class="fact-sub">${e.evidence === 'documented' ? 'Listed in a reference work' : e.evidence === 'limited' ? 'Recorded, with few details' : 'Popular claim, not supported by reliable sources'}</span>`, 'check')}
          ${fact('Archaic', `<a href="${catHref(base, 'archaic', e.archaic ? 'Yes' : 'No')}">${e.archaic ? 'Yes' : 'No'}</a><span class="fact-sub">${e.archaic ? 'Out of everyday use, or an older stage of the language' : 'Still used in at least one community'}</span>`, 'hourglass')}
          ${fact('Slur', e.slur ? `<a href="#slur-note">${esc(slurLabel)}</a>` : `<a href="${catHref(base, 'slur', 'No')}">No</a>`, 'alert')}
          ${fact('Headword length', `${linkTo(base, 'length', e._lengthBucket, e._lengthBucket)}<span class="fact-sub">${e._length} letters or digits; ${esc(LENGTH_DESCRIPTION[e._lengthBucket])}</span>`, 'ruler')}
        </dl>
      </section>

      <div class="callout-grid">
        <section class="callout callout-evidence evidence-${e.evidence}" aria-labelledby="evidence-title">
          <div class="callout-icon">${icon(e.evidence === 'documented' ? 'check' : e.evidence === 'limited' ? 'info' : 'alert', 22)}</div>
          <div>
            <h2 id="evidence-title">Evidence: ${esc(EVIDENCE_LABELS[e.evidence])}</h2>
            <p>${esc(e.evidence_note)}</p>
            <p class="fine-print">${esc(EVIDENCE_DESCRIPTIONS[e.evidence])} <a href="${base}method.html#evidence">What the labels mean</a>.</p>
          </div>
        </section>
        <section class="callout callout-info" aria-labelledby="first-title">
          <div class="callout-icon">${icon('clock', 22)}</div>
          <div>
            <h2 id="first-title">First documented use</h2>
            <p>${prose(e.first_attested)}</p>
          </div>
        </section>
      </div>

      <section class="prose-section" id="meaning" aria-labelledby="meaning-title">
        <h2 id="meaning-title">Meaning and use</h2>
        <p class="literal-line"><span class="label">Literal meaning</span> ${esc(e.literal)}</p>
        <p>${prose(e.usage)}</p>
      </section>

      <section class="prose-section" id="strength-use" aria-labelledby="strength-use-title">
        <h2 id="strength-use-title">Strength</h2>
        <p>${prose(e.strength_note)}</p>
      </section>

      <section class="prose-section" id="grammar" aria-labelledby="grammar-title">
        <h2 id="grammar-title">Grammar</h2>
        <p>${prose(e.grammar)}</p>
      </section>

      <section class="prose-section" id="etymology" aria-labelledby="etymology-title">
        <h2 id="etymology-title">Etymology</h2>
        <p>${prose(e.etymology)}</p>
      </section>

      <section class="prose-section" id="example" aria-labelledby="example-title">
        <h2 id="example-title">Example</h2>
        <figure class="example">
          <blockquote><p class="example-text">${prose(e.example)}</p>${e.example_romanization ? `<p class="example-roman">${esc(e.example_romanization)}</p>` : ''}</blockquote>
          <figcaption><span class="label">Translation</span> ${prose(e.example_translation)}</figcaption>
        </figure>
        ${e.slur ? '<p class="fine-print">This example shows abuse or a reported use. It is not an endorsement.</p>' : ''}
      </section>

      <section class="prose-section" id="related" aria-labelledby="related-title">
        <h2 id="related-title">Related words</h2>
        ${relatedHtml}
      </section>

      <section class="prose-section" id="see-also" aria-labelledby="see-also-title">
        <h2 id="see-also-title">See also</h2>
        <p class="section-note">Other entries that share a language, family, type, origin, region or era with this one. The list comes from the data.</p>
        ${seeAlsoHtml}
      </section>

      <section class="prose-section" id="categories" aria-labelledby="categories-title">
        <h2 id="categories-title">Categories</h2>
        <p class="section-note">Every category this entry belongs to. The number shows how many entries the category has.</p>
        <div class="related-cats">${categoryChips}</div>
      </section>

      <section class="prose-section" id="sources" aria-labelledby="sources-title">
        <h2 id="sources-title">Sources</h2>
        <p class="section-note">Use these links to check the entry. They open in a new tab.</p>
        <ol class="source-list">${sourcesHtml}</ol>
      </section>

      <nav class="prev-next" aria-label="Previous and next entries">
        <a class="prev-next-link" href="${base}words/${prev.id}.html"><span class="pn-label">${icon('arrow-left', 16)} Previous entry</span><span class="pn-title">${esc(prev.headword)} <span class="pn-lang">${esc(prev.language)}</span></span></a>
        <a class="prev-next-link pn-right" href="${base}words/${next.id}.html"><span class="pn-label">Next entry ${icon('arrow-right', 16)}</span><span class="pn-title">${esc(next.headword)} <span class="pn-lang">${esc(next.language)}</span></span></a>
      </nav>
      <p class="word-browse-more"><a class="btn btn-secondary" href="${esc(browseLangHref)}">${icon('search', 18)} Search all ${esc(e.language)} entries in Browse</a></p>
    </div>
  </article>`;

  const desc = e.slur
    ? `${e.headword} (${e.language}): a slur. Literal meaning: ${e.literal} Read its documented target, harm and history.`
    : `${e.headword} (${e.language}): ${e.literal}`;

  return layout({
    title: `${e.headword} (${e.language})`,
    description: desc,
    base, active: '', body, bodyClass: 'page-word'
  });
}

module.exports = { renderWordPage };
