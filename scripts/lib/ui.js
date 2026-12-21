'use strict';

const {
  esc, icon, normalize, byAlpha, STRENGTH_LABELS, EVIDENCE_LABELS,
  DIMENSIONS, dimensionByKey, catValueSlug, categoryId, TYPE_DESCRIPTIONS
} = require('./common');

const SITE_NAME = 'The Cussword Encyclopedia';

// The header and footer show Nico's logo. WebP is served first; the PNG is the
// fallback. The picture is decorative here because the link already has a label.
function brandLogo(base) {
  return `<picture class="brand-picture"><source type="image/webp" srcset="${base}assets/branding/logo-96.webp 1x, ${base}assets/branding/logo-192.webp 2x"><img src="${base}assets/branding/logo-96.png" srcset="${base}assets/branding/logo-96.png 1x, ${base}assets/branding/logo-192.png 2x" width="48" height="48" alt="" decoding="async"></picture>`;
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

function navItem(base, active, key, href, label, iconName) {
  const current = active === key ? ' aria-current="page"' : '';
  const cls = active === key ? 'nav-link is-active' : 'nav-link';
  return `<a class="${cls}" href="${base}${href}"${current}>${icon(iconName, 18)}<span>${label}</span></a>`;
}

function layout({ title, description, base = '', active = '', body = '', bodyClass = '', extraScript = '' }) {
  const fullTitle = title === 'THE CUSSWORD ENCYCLOPEDIA' ? title : `${title} · ${SITE_NAME}`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#05030d">
  <link rel="icon" href="${base}assets/branding/favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="${base}assets/branding/favicon-32.png">
  <link rel="icon" type="image/png" sizes="192x192" href="${base}assets/branding/favicon-192.png">
  <link rel="apple-touch-icon" href="${base}assets/branding/apple-touch-icon.png">
  <link rel="stylesheet" href="${base}assets/style.css">
  <link rel="stylesheet" href="${base}assets/retro.css">
</head>
<body class="${esc(bodyClass)}">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="${base}index.html" aria-label="${esc(SITE_NAME)} home">
        <span class="brand-mark" aria-hidden="true">${brandLogo(base)}</span>
        <span class="brand-text"><span class="brand-top">The Cussword</span><span class="brand-bottom">Encyclopedia</span></span>
      </a>
      <nav class="site-nav" aria-label="Main navigation">
        ${navItem(base, active, 'browse', 'browse.html', 'Browse', 'search')}
        ${navItem(base, active, 'categories', 'categories.html', 'Categories', 'grid')}
        ${navItem(base, active, 'method', 'method.html', 'Method', 'info')}
        ${navItem(base, active, 'sources', 'sources.html', 'Sources', 'link')}
      </nav>
    </div>
  </header>
  <main id="main" class="site-main">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div class="footer-about">
        <a class="brand brand-footer" href="${base}index.html">${brandLogo(base)}<span>${esc(SITE_NAME)}</span></a>
        <p>Swear words, insults, oaths and slurs from many languages and eras. We record offensive words for study and do not endorse them.</p>
      </div>
      <div>
        <h2 class="footer-heading">Pages</h2>
        <ul class="footer-links">
          <li><a href="${base}browse.html">Browse and search</a></li>
          <li><a href="${base}categories.html">All categories</a></li>
          <li><a href="${base}method.html">Method and limits</a></li>
          <li><a href="${base}sources.html">Sources</a></li>
        </ul>
      </div>
      <div>
        <h2 class="footer-heading">How we work</h2>
        <ul class="footer-links">
          <li>${icon('eye', 16)} We explain slurs and do not promote them.</li>
          <li>${icon('check', 16)} Every entry lists its sources.</li>
          <li>${icon('pen', 16)} When a fact is missing, we say so.</li>
        </ul>
      </div>
    </div>
    <div class="wrap footer-bottom">
      <p>Static site. No tracking, no accounts, no server needed to read it.</p>
      <p><a href="${base}method.html#add">How to add a word</a></p>
    </div>
  </footer>
  ${extraScript}
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Reusable pieces
// ---------------------------------------------------------------------------

function strengthMeter(n, { compact = false, showText = true } = {}) {
  const label = STRENGTH_LABELS[n];
  const bars = [1, 2, 3, 4, 5].map(i => `<span class="bar${i <= n ? ' on' : ''}"></span>`).join('');
  const text = compact ? `${n}/5` : `${n}/5 · ${label}`;
  return `<span class="strength strength-${n}${compact ? ' strength-compact' : ''}" title="Strength ${n} of 5: ${esc(label)}"><span class="strength-bars" role="img" aria-label="Strength ${n} of 5: ${esc(label)}">${bars}</span>${showText ? `<span class="strength-text">${esc(text)}</span>` : ''}</span>`;
}

function evidenceBadge(e) {
  const cls = e.evidence === 'documented' ? 'badge-evidence' : e.evidence === 'limited' ? 'badge-limited' : 'badge-folklore';
  return `<span class="badge ${cls}" title="${esc(EVIDENCE_LABELS[e.evidence])}: see the Method page">${icon(e.evidence === 'documented' ? 'check' : e.evidence === 'limited' ? 'info' : 'alert', 14)}${esc(EVIDENCE_LABELS[e.evidence])}</span>`;
}

function flagBadges(e, { includeStrength = false } = {}) {
  let html = evidenceBadge(e);
  if (e.archaic) html += `<span class="badge badge-archaic">${icon('hourglass', 14)}Archaic</span>`;
  if (e.slur) html += `<span class="badge badge-slur">${icon('alert', 14)}Slur</span>`;
  if (includeStrength) html += `<span class="badge badge-strength">${icon('meter', 14)}${esc(STRENGTH_LABELS[e.strength])}</span>`;
  return html;
}

function catHref(base, dimKey, value) {
  return `${base}categories/${categoryId(dimKey, value)}.html`;
}

function typePills(e, { base = null, max = 0 } = {}) {
  const shown = max ? e.types.slice(0, max) : e.types;
  let html = shown.map(t => base
    ? `<a class="pill pill-type" href="${catHref(base, 'type', t)}" title="All entries of type ${esc(t)}">${esc(t)}</a>`
    : `<span class="pill pill-type">${esc(t)}</span>`).join('');
  if (max && e.types.length > max) html += `<span class="pill pill-more">+${e.types.length - max}</span>`;
  return html;
}

function catLink(cat, base, { label = '' } = {}) {
  return `<a class="cat-link" href="${base}categories/${cat.id}.html"><span class="cat-link-label">${esc(label || `${cat.dimShort}: ${cat.display}`)}</span><span class="count" aria-label="${cat.count} entries">${cat.count}</span></a>`;
}

function entryCard(e, base, { headingLevel = 3, compact = false } = {}) {
  const h = `h${headingLevel}`;
  return `<article class="entry-card${compact ? ' entry-card-compact' : ''}">
    <div class="entry-card-top">
      <div class="entry-title-group">
        <${h} class="entry-head"><a href="${base}words/${e.id}.html">${esc(e.headword)}</a></${h}>
        ${e.romanization ? `<p class="romanization">${esc(e.romanization)}</p>` : ''}
      </div>
      ${e.strength == null ? '' : strengthMeter(e.strength, { compact: true })}
    </div>
    <p class="entry-meta">${esc(e.language)} <span aria-hidden="true">·</span> ${esc(e.family)}</p>
    <p class="entry-literal">${esc(e.literal)}</p>
    <div class="entry-tags">${typePills(e, { max: compact ? 2 : 3 })}${flagBadges(e)}</div>
    <div class="entry-card-foot">
      <span class="entry-era">${esc(e.era)}</span>
      <a class="text-link" href="${base}words/${e.id}.html">Read entry ${icon('arrow-right', 16)}</a>
    </div>
  </article>`;
}

function entryGrid(entries, base, { headingLevel = 3, compact = false } = {}) {
  return `<div class="entry-grid">${entries.map(e => entryCard(e, base, { headingLevel, compact })).join('')}</div>`;
}

function shortText(value, max = 170) {
  const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[,;.\s]+$/, '') + '...';
}

// A lighter row for long category lists. It keeps the marks and cuts long
// definitions so a page with many entries stays small.
function entryRow(e, base) {
  const evLabel = EVIDENCE_LABELS[e.evidence] || e.evidence;
  return `<article class="entry-row">
    <h3 class="entry-row-head"><a href="${base}words/${e.id}.html">${esc(e.headword)}</a>${e.romanization ? ` <span class="romanization">${esc(e.romanization)}</span>` : ''}</h3>
    <p class="entry-row-meta">${esc(e.language)} <span aria-hidden="true">·</span> ${esc(e.family)} <span aria-hidden="true">·</span> ${esc(e.era)}</p>
    <p class="entry-row-literal">${esc(shortText(e.literal))}</p>
    <div class="entry-tags">${typePills(e, { max: 3 })}${e.strength == null ? '' : strengthMeter(e.strength, { compact: true })}${e.archaic ? '<span class="badge badge-archaic">Archaic</span>' : ''}${e.slur ? '<span class="badge badge-slur">Slur</span>' : ''}<span class="badge badge-evidence">${esc(evLabel)}</span></div>
  </article>`;
}

function entryRowList(entries, base) {
  return `<div class="entry-rows">${entries.map(e => entryRow(e, base)).join('')}</div>`;
}

function breadcrumbs(items) {
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${items.map((it, i) => {
    const last = i === items.length - 1;
    return `<li>${it.href && !last ? `<a href="${it.href}">${esc(it.label)}</a>` : `<span aria-current="${last ? 'page' : 'false'}">${esc(it.label)}</span>`}</li>`;
  }).join('')}</ol></nav>`;
}

function sectionTitle(kicker, title, id = '') {
  return `<div class="section-title">${kicker ? `<p class="kicker">${esc(kicker)}</p>` : ''}<h2${id ? ` id="${esc(id)}"` : ''}>${esc(title)}</h2></div>`;
}

function pageHeader({ kicker = '', title, lead = '', meta = '' }) {
  return `<header class="page-header"><div class="wrap narrow">
    ${kicker ? `<p class="kicker">${esc(kicker)}</p>` : ''}
    <h1>${esc(title)}</h1>
    ${lead ? `<p class="lead">${lead}</p>` : ''}
    ${meta ? `<div class="page-meta">${meta}</div>` : ''}
  </div></header>`;
}

function statCard(value, label, iconName = '') {
  return `<div class="stat"><span class="stat-value">${esc(value)}</span><span class="stat-label">${iconName ? icon(iconName, 16) : ''}${esc(label)}</span></div>`;
}

function familyLabel(family) {
  return family === 'Language isolate' ? 'Language isolate' : family;
}

module.exports = {
  SITE_NAME, layout, strengthMeter, evidenceBadge, flagBadges, catHref, typePills,
  catLink, entryCard, entryGrid, entryRow, entryRowList, shortText, breadcrumbs, sectionTitle, pageHeader, statCard, familyLabel
};
