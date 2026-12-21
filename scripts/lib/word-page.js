'use strict';

const {
  esc, icon, normalize, STRENGTH_LABELS, STRENGTH_DESCRIPTIONS, EVIDENCE_LABELS, EVIDENCE_DESCRIPTIONS,
  TYPE_DESCRIPTIONS, ORIGIN_DESCRIPTIONS, LENGTH_DESCRIPTION, letterCount, categoryId
} = require('./common');
const { layout, strengthMeter, typePills, flagBadges, catHref, breadcrumbs, entryCard } = require('./ui');

function linkTo(base, dimKey, value, label) {
  return `<a href="${base}categories/${categoryId(dimKey, value)}.html">${esc(label)}</a>`;
}

function fact(label, valueHtml, iconName) {
  return `<div class="fact"><dt>${icon(iconName, 15)}${esc(label)}</dt><dd>${valueHtml}</dd></div>`;
}

function renderWordPage(model, e, index) {
  const base = '../';
  const entryHref = `${base}words/${e.id}.html`;
  const langHref = catHref(base, 'language', e.language);
  const familyHref = catHref(base, 'family', e.family);
  const scriptHref = catHref(base, 'script', e.script);
  const slurLabel = e.slur ? 'Yes — see the slur note' : 'No';
  const romanized = e.romanization || (e.script === 'Latin' ? 'Not needed (Latin script)' : 'Not given');
  const strengthHref = catHref(base, 'strength', String(e.strength));
  const evidenceHref = catHref(base, 'evidence', e.evidence);
  const lengthHref = catHref(base, 'length', e._lengthBucket);

  const regionsHtml = e.regions.map(r => linkTo(base, 'region', r, r)).join(', ');
  const typesHtml = e.types.map(t => linkTo(base, 'type', t, t)).join(', ');
  const posHtml = e.pos.map(p => linkTo(base, 'pos', p, p)).join(', ');
  const originsHtml = e.origins.map(o => linkTo(base, 'origin', o, o)).join(', ');

  const slurBox = e.slur ? `
    <aside class="slur-note" id="slur-note" role="note" aria-labelledby="slur-note-title">
      <div class="slur-note-icon">${icon('alert', 24)}</div>
      <div>
        <p class="slur-kicker">Slur · target and harm</p>
        <h2 id="slur-note-title">This entry is a slur</h2>
        <p>${esc(e.slur_target)}</p>
        <p class="slur-caveat">The encyclopedia records this term to document its history and harm. It does not endorse it, and it is not repeated in the example as a slogan or joke.</p>
      </div>
    </aside>` : '';

  const relatedHtml = e._related.length ? `
    <ul class="related-list">
      ${e._related.map(item => {
        const links = item.matches.map(m => `<a href="${base}words/${m.id}.html">${esc(m.headword)} <span class="rel-lang">(${esc(m.language)})</span></a>`).join(' <span class="rel-sep">·</span> ');
        return `<li><span class="rel-term">${esc(item.term)}</span>${links ? `<span class="rel-arrow" aria-hidden="true">${icon('arrow-right', 15)}</span><span class="rel-links">${links}</span>` : ''}</li>`;
      }).join('')}
    </ul>
    <p class="fine-print">Terms in this list may be cross-references to other entries in the encyclopedia or related words recorded outside it. Links appear where the encyclopedia has an entry.</p>` : `<p class="muted">No related words are listed for this entry.</p>`;

  const seeAlsoHtml = e._seeAlso.length ? `
    <div class="see-also-grid">
      ${e._seeAlso.map(x => `<div class="see-also-item"><p class="see-also-reason">${x.reasons.map(r => `<span>${esc(r)}</span>`).join('')}</p>${entryCard(x.entry, base, { compact: true })}</div>`).join('')}
    </div>` : '';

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
          <p class="word-sub">${e.romanization ? `Romanised reading: <strong>${esc(e.romanization)}</strong> · ` : ''}${letterCount(e.headword)} letters/digits · ${esc(e._lengthBucket)} headword</p>
          <div class="entry-tags word-tags">${typePills(e, { base })}${flagBadges(e)}</div>
        </div>
        <aside class="strength-box" aria-label="Strength rating">
          <p class="panel-label">Strength</p>
          <a class="strength-box-link" href="${strengthHref}">${strengthMeter(e.strength)}</a>
          <p class="strength-short">${esc(STRENGTH_DESCRIPTIONS[e.strength])}</p>
        </aside>
      </div>
    </div></header>

    <div class="wrap narrow word-body">
      ${slurBox}

      <section aria-labelledby="glance-title">
        <h2 id="glance-title" class="visually-plain">At a glance</h2>
        <dl class="fact-grid">
          ${fact('Language', `${linkTo(base, 'language', e.language, e.language)}<span class="fact-sub">${esc(e.family)} · ${esc(e.branch)}</span>`, 'globe')}
          ${fact('Region and dialect', `${regionsHtml}<span class="fact-sub">${esc(e.area)}</span>`, 'map')}
          ${fact('Era', `${linkTo(base, 'era', e.era, e.era)}<span class="fact-sub">${esc(e.period)}</span>`, 'clock')}
          ${fact('Type of profanity', typesHtml, 'tag')}
          ${fact('Strength', `<a href="${strengthHref}">${e.strength}/5 · ${esc(STRENGTH_LABELS[e.strength])}</a>`, 'meter')}
          ${fact('Part of speech', posHtml, 'message')}
          ${fact('Origin type', originsHtml, 'root')}
          ${fact('Script and reading', `${linkTo(base, 'script', e.script, e.script)}<span class="fact-sub">${esc(romanized)}</span>`, 'pen')}
          ${fact('Evidence', `${linkTo(base, 'evidence', e.evidence, EVIDENCE_LABELS[e.evidence])}<span class="fact-sub">${e.evidence === 'documented' ? 'Recorded in reference works' : e.evidence === 'limited' ? 'Thin or variable documentation' : 'Claimed in folklore, not established'}</span>`, 'check')}
          ${fact('Archaic', `<a href="${catHref(base, 'archaic', e.archaic ? 'Yes' : 'No')}">${e.archaic ? 'Yes' : 'No'}</a><span class="fact-sub">${e.archaic ? 'No longer in ordinary productive use, or a historical language stage' : 'Still in current use in at least one community'}</span>`, 'hourglass')}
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
            <p class="fine-print">${esc(EVIDENCE_DESCRIPTIONS[e.evidence])} <a href="${base}method.html#evidence">How evidence labels work</a>.</p>
          </div>
        </section>
        <section class="callout callout-info" aria-labelledby="first-title">
          <div class="callout-icon">${icon('clock', 22)}</div>
          <div>
            <h2 id="first-title">First documented use</h2>
            <p>${esc(e.first_attested)}</p>
          </div>
        </section>
      </div>

      <section class="prose-section" id="meaning" aria-labelledby="meaning-title">
        <h2 id="meaning-title">Meaning and use</h2>
        <p class="literal-line"><span class="label">Literal meaning</span> ${esc(e.literal)}</p>
        <p>${esc(e.usage)}</p>
      </section>

      <section class="prose-section" id="strength-use" aria-labelledby="strength-use-title">
        <h2 id="strength-use-title">Strength in use</h2>
        <p>${esc(e.strength_note)}</p>
      </section>

      <section class="prose-section" id="grammar" aria-labelledby="grammar-title">
        <h2 id="grammar-title">Grammar and inflection</h2>
        <p>${esc(e.grammar)}</p>
      </section>

      <section class="prose-section" id="etymology" aria-labelledby="etymology-title">
        <h2 id="etymology-title">Etymology and first attestation</h2>
        <p>${esc(e.etymology)}</p>
        <p class="fine-print">First documented use: ${esc(e.first_attested)}</p>
      </section>

      <section class="prose-section" id="example" aria-labelledby="example-title">
        <h2 id="example-title">Example usage</h2>
        <figure class="example">
          <blockquote><p class="example-text">${esc(e.example)}</p>${e.example_romanization ? `<p class="example-roman">${esc(e.example_romanization)}</p>` : ''}</blockquote>
          <figcaption><span class="label">Translation</span> ${esc(e.example_translation)}</figcaption>
        </figure>
        ${e.slur ? '<p class="fine-print">This example shows the slur as an act of abuse or in a reported context. It is not an endorsement.</p>' : ''}
      </section>

      <section class="prose-section" id="related" aria-labelledby="related-title">
        <h2 id="related-title">Related words</h2>
        ${relatedHtml}
      </section>

      <section class="prose-section" id="see-also" aria-labelledby="see-also-title">
        <h2 id="see-also-title">See also in the encyclopedia</h2>
        <p class="section-note">Entries with the strongest overlap in language, family, type, origin, region or era. These links are calculated from the data, not hand-picked.</p>
        ${seeAlsoHtml}
      </section>

      <section class="prose-section" id="categories" aria-labelledby="categories-title">
        <h2 id="categories-title">Categories for this entry</h2>
        <p class="section-note">Every slice this entry belongs to. The number is the size of that category. Follow any chip to see the other entries.</p>
        <div class="related-cats">${categoryChips}</div>
      </section>

      <section class="prose-section" id="sources" aria-labelledby="sources-title">
        <h2 id="sources-title">Sources</h2>
        <p class="section-note">Sources are listed so a reader can check the entry and see where details disagree. Links open in a new tab.</p>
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
