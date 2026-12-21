/* THE CUSSWORD ENCYCLOPEDIA — Browse and search
   Plain browser JavaScript. No dependencies, no network calls. */
(function () {
  'use strict';

  var dataEl = document.getElementById('encyclopedia-data');
  if (!dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); }
  catch (err) { console.error('Could not read the encyclopedia data.', err); return; }

  var entries = DATA.entries || [];
  var dims = DATA.dims || [];
  var dimMap = {};
  dims.forEach(function (d) { dimMap[d.key] = d; });

  var el = {
    q: document.getElementById('q'),
    clearQ: document.getElementById('clear-q'),
    sort: document.getElementById('sort'),
    toggle: document.getElementById('filter-toggle'),
    filterCount: document.getElementById('filter-count'),
    filters: document.getElementById('filters'),
    groups: document.getElementById('filter-groups'),
    reset: document.getElementById('reset-filters'),
    active: document.getElementById('active-filters'),
    summary: document.getElementById('results-summary'),
    results: document.getElementById('results')
  };
  if (!el.q || !el.results) return;

  var collator = new Intl.Collator('en', { sensitivity: 'base' });
  var SORTS = ['relevance', 'headword-asc', 'headword-desc', 'strength-desc', 'strength-asc', 'era-asc', 'era-desc', 'language-asc', 'length-asc', 'length-desc'];
  var OPEN_BY_DEFAULT = { language: true, family: true, type: true, strength: true };

  var state = { q: '', sort: 'relevance', filters: {}, tokens: [] };
  dims.forEach(function (d) { state.filters[d.key] = new Set(); });

  // ---------------------------------------------------------------------
  // Icons and small helpers
  // ---------------------------------------------------------------------
  var ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    sort: '<path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-12 2-12 7"/>',
    map: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.5"/>',
    meter: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    message: '<path d="M21 12a8 8 0 0 1-8 8H5l-3 2V12a8 8 0 0 1 8-8h3a8 8 0 0 1 8 8z"/><path d="M8 11h8M8 15h5"/>',
    root: '<circle cx="12" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><path d="M12 7v5M6 17v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 9v5M12 17.5v.5"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 6 5 6 5 9s-5 3-5 9M17 3c0 6-5 6-5 9s5 3 5 9"/>',
    ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M8 12l2 2M11 9l2 2M14 6l2 2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    empty: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M8 11h6"/>'
  };
  function icon(name, size) {
    var body = ICONS[name] || ICONS.info;
    return '<svg class="icon" width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function normalize(value) {
    var s = String(value == null ? '' : value);
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.toLowerCase();
  }
  function tokenize(q) { return normalize(q).split(/\s+/).filter(Boolean); }
  function byAlpha(a, b) { return collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0); }
  function firstSentence(text) {
    var m = String(text || '').match(/^(.+?[.!?])(?:\s|$)/);
    return m ? m[1] : String(text || '');
  }

  // ---------------------------------------------------------------------
  // URL state
  // ---------------------------------------------------------------------
  function readURL() {
    var p = new URLSearchParams(window.location.search);
    state.q = p.get('q') || '';
    var sort = p.get('sort');
    state.sort = SORTS.indexOf(sort) >= 0 ? sort : 'relevance';
    dims.forEach(function (d) {
      var values = p.getAll(d.key);
      values.concat(p.getAll(d.key + '[]')).forEach(function (v) {
        if (d.options.some(function (o) { return o.value === v; })) state.filters[d.key].add(v);
      });
    });
    el.q.value = state.q;
    el.sort.value = state.sort;
  }

  function syncURL() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.sort !== 'relevance') p.set('sort', state.sort);
    dims.forEach(function (d) {
      var set = state.filters[d.key];
      d.options.forEach(function (o) { if (set.has(o.value)) p.append(d.key, o.value); });
    });
    var s = p.toString();
    try { window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : '') + window.location.hash); } catch (err) { /* file:// or sandboxed contexts */ }
  }

  // ---------------------------------------------------------------------
  // Matching and scoring
  // ---------------------------------------------------------------------
  function entryValues(e, key) {
    switch (key) {
      case 'language': return [e.language];
      case 'family': return [e.family];
      case 'region': return e.regions;
      case 'era': return [e.era];
      case 'type': return e.types;
      case 'strength': return [String(e.strength)];
      case 'pos': return e.pos;
      case 'origin': return e.origins;
      case 'script': return [e.script];
      case 'slur': return [e.slur ? 'Yes' : 'No'];
      case 'archaic': return [e.archaic ? 'Yes' : 'No'];
      case 'length': return [e.lengthBucket];
      case 'evidence': return [e.evidence];
      default: return [];
    }
  }

  function scoreEntry(e, tokens) {
    if (!tokens.length) return 0;
    var s = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i], hit = 0;
      if (e.search.head.indexOf(t) >= 0) hit += 14;
      if (e.search.rom.indexOf(t) >= 0) hit += 8;
      if (e.search.lang.indexOf(t) >= 0) hit += 6;
      if (e.search.lit.indexOf(t) >= 0) hit += 4;
      if (e.search.tags.indexOf(t) >= 0) hit += 3;
      if (e.search.body.indexOf(t) >= 0) hit += 1;
      if (!hit) return 0;
      s += hit;
    }
    return s;
  }

  function matchesFilters(e, filters, tokens) {
    var i, j;
    for (i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (e.search.head.indexOf(t) < 0 && e.search.rom.indexOf(t) < 0 && e.search.lang.indexOf(t) < 0 && e.search.lit.indexOf(t) < 0 && e.search.tags.indexOf(t) < 0 && e.search.body.indexOf(t) < 0) return false;
    }
    for (i = 0; i < dims.length; i++) {
      var d = dims[i], set = filters[d.key];
      if (!set || !set.size) continue;
      var vals = entryValues(e, d.key), ok = false;
      for (j = 0; j < vals.length; j++) if (set.has(String(vals[j]))) { ok = true; break; }
      if (!ok) return false;
    }
    return true;
  }

  function sortList(list, sort, tokens) {
    var arr = list.slice();
    function alpha(a, b) { return byAlpha(a.headword, b.headword) || byAlpha(a.language, b.language); }
    switch (sort) {
      case 'headword-asc': arr.sort(alpha); break;
      case 'headword-desc': arr.sort(function (a, b) { return alpha(b, a); }); break;
      case 'strength-desc': arr.sort(function (a, b) { return (b.strength - a.strength) || alpha(a, b); }); break;
      case 'strength-asc': arr.sort(function (a, b) { return (a.strength - b.strength) || alpha(a, b); }); break;
      case 'era-asc': arr.sort(function (a, b) { return (a.eraIndex - b.eraIndex) || alpha(a, b); }); break;
      case 'era-desc': arr.sort(function (a, b) { return (b.eraIndex - a.eraIndex) || alpha(a, b); }); break;
      case 'language-asc': arr.sort(function (a, b) { return byAlpha(a.language, b.language) || alpha(a, b); }); break;
      case 'length-asc': arr.sort(function (a, b) { return (a.length - b.length) || alpha(a, b); }); break;
      case 'length-desc': arr.sort(function (a, b) { return (b.length - a.length) || alpha(a, b); }); break;
      default:
        if (tokens.length) {
          var scored = arr.map(function (e) { return { e: e, s: scoreEntry(e, tokens) }; });
          scored.sort(function (a, b) { return (b.s - a.s) || alpha(a.e, b.e); });
          arr = scored.map(function (x) { return x.e; });
        } else { arr.sort(alpha); }
    }
    return arr;
  }

  // ---------------------------------------------------------------------
  // Filter panel (built once, then only counts and checks update)
  // ---------------------------------------------------------------------
  function buildFilterGroups() {
    var html = '';
    dims.forEach(function (d) {
      var hasActive = state.filters[d.key].size > 0;
      var open = !!OPEN_BY_DEFAULT[d.key] || hasActive;
      var options = d.options.map(function (o, idx) {
        return '<label class="filter-option" data-dim="' + esc(d.key) + '" data-opt-index="' + idx + '" data-value="' + esc(o.display) + '">' +
          '<input type="checkbox" data-dim="' + esc(d.key) + '" value="' + esc(o.value) + '">' +
          '<span class="option-text">' + esc(o.display) + '</span>' +
          '<span class="count" data-option-count="0">0</span>' +
          '</label>';
      }).join('');
      html += '<details class="filter-group" data-dim="' + esc(d.key) + '"' + (open ? ' open' : '') + '>' +
        '<summary class="filter-summary"><span class="filter-group-name">' + icon(d.icon, 17) + '<span>' + esc(d.label) + '</span></span>' +
        '<span class="filter-group-meta"><span class="count" data-group-count="' + esc(d.key) + '">0</span><span class="chev">' + icon('chevron', 16) + '</span></span></summary>' +
        (d.key === 'language' ? '<div class="filter-search-wrap"><input class="filter-search" type="search" placeholder="Find a language…" aria-label="Find a language" autocomplete="off"></div>' : '') +
        '<div class="filter-options" role="group" aria-label="' + esc(d.label) + ' options">' + options + '</div>' +
        '</details>';
    });
    el.groups.innerHTML = html;
  }

  function syncFilterControls() {
    dims.forEach(function (d) {
      var set = state.filters[d.key];
      var labels = el.groups.querySelectorAll('label.filter-option[data-dim="' + d.key + '"]');
      for (var i = 0; i < labels.length; i++) {
        var box = labels[i].querySelector('input');
        if (!box) continue;
        box.checked = set.has(box.value);
        labels[i].classList.toggle('is-checked', box.checked);
      }
    });
  }

  function optionCountsFor(dimKey, tokens) {
    var pool = entries.filter(function (e) {
      // All other groups, plus search; skip only this dimension.
      if (tokens.length && scoreEntry(e, tokens) === 0) return false;
      for (var i = 0; i < dims.length; i++) {
        var d = dims[i];
        if (d.key === dimKey) continue;
        var set = state.filters[d.key];
        if (!set.size) continue;
        var vals = entryValues(e, d.key), ok = false;
        for (var j = 0; j < vals.length; j++) if (set.has(String(vals[j]))) { ok = true; break; }
        if (!ok) return false;
      }
      return true;
    });
    var counts = {};
    pool.forEach(function (e) {
      entryValues(e, dimKey).forEach(function (v) { v = String(v); counts[v] = (counts[v] || 0) + 1; });
    });
    return { counts: counts, poolSize: pool.length };
  }

  function updateFilterCounts(tokens) {
    dims.forEach(function (d) {
      var facet = optionCountsFor(d.key, tokens);
      var counts = facet.counts;
      var set = state.filters[d.key];
      var groupCount = el.groups.querySelector('[data-group-count="' + d.key + '"]');
      if (groupCount) groupCount.textContent = String(facet.poolSize);
      var labels = el.groups.querySelectorAll('label.filter-option[data-dim="' + d.key + '"]');
      for (var i = 0; i < labels.length; i++) {
        var o = d.options[Number(labels[i].getAttribute('data-opt-index'))];
        if (!o) continue;
        var n = counts[o.value] || 0;
        var countEl = labels[i].querySelector('.count');
        if (countEl) countEl.textContent = String(n);
        labels[i].classList.toggle('is-zero', n === 0 && !set.has(o.value));
      }
    });
  }

  // ---------------------------------------------------------------------
  // Chips, results, summary
  // ---------------------------------------------------------------------
  function activeChips() {
    var html = '';
    var count = 0;
    if (state.q) {
      count += 1;
      html += '<button type="button" class="filter-chip" data-clear-search aria-label="Clear search">' + icon('search', 14) + '<span>Search: “' + esc(state.q) + '”</span>' + icon('x', 14) + '</button>';
    }
    dims.forEach(function (d) {
      var set = state.filters[d.key];
      d.options.forEach(function (o) {
        if (!set.has(o.value)) return;
        count += 1;
        html += '<button type="button" class="filter-chip" data-remove-dim="' + esc(d.key) + '" data-remove-value="' + esc(o.value) + '" aria-label="Remove filter ' + esc(d.short + ': ' + o.display) + '">' +
          '<span>' + esc(d.short) + ': ' + esc(o.display) + '</span>' + icon('x', 14) + '</button>';
      });
    });
    if (count > 0) {
      html = '<span class="active-summary">' + count + ' active ' + (count === 1 ? 'filter' : 'filters') + '</span>' + html +
        '<button type="button" class="filter-clear" data-clear-all>' + icon('reset', 14) + 'Clear all</button>';
    }
    el.active.innerHTML = html;
    el.filterCount.textContent = String(count);
    el.toggle.setAttribute('aria-label', count ? 'Filters, ' + count + ' active' : 'Filters');
  }

  function strengthHTML(n, label) {
    var bars = '';
    for (var i = 1; i <= 5; i++) bars += '<span class="bar' + (i <= n ? ' on' : '') + '"></span>';
    return '<span class="strength strength-' + n + ' strength-compact" title="Strength ' + n + ' of 5: ' + esc(label) + '">' +
      '<span class="strength-bars" role="img" aria-label="Strength ' + n + ' of 5: ' + esc(label) + '">' + bars + '</span>' +
      '<span class="strength-text">' + esc(label) + '</span></span>';
  }

  function badgesHTML(e) {
    var evName = e.evidence === 'documented' ? 'Documented' : e.evidence === 'limited' ? 'Limited' : 'Folklore';
    var evClass = e.evidence === 'documented' ? 'badge-evidence' : e.evidence === 'limited' ? 'badge-limited' : 'badge-folklore';
    var evIcon = e.evidence === 'documented' ? 'check' : e.evidence === 'limited' ? 'info' : 'alert';
    var html = '<span class="badge ' + evClass + '" title="' + esc(evName) + ': see Method">' + icon(evIcon, 14) + esc(evName) + '</span>';
    if (e.archaic) html += '<span class="badge badge-archaic">' + icon('hourglass', 14) + 'Archaic</span>';
    if (e.slur) html += '<span class="badge badge-slur">' + icon('alert', 14) + 'Slur</span>';
    return html;
  }

  function resultCard(e) {
    var snippet = firstSentence(e.usage);
    var types = e.types.map(function (t) { return '<span class="pill pill-type">' + esc(t) + '</span>'; }).join('');
    return '<article class="result-card">' +
      '<div class="result-top"><div><h2 class="result-head"><a href="words/' + esc(e.id) + '.html">' + esc(e.headword) + '</a></h2>' +
      (e.romanization ? '<p class="romanization">' + esc(e.romanization) + '</p>' : '') + '</div>' + strengthHTML(e.strength, e.strengthLabel) + '</div>' +
      '<p class="result-meta">' + esc(e.language) + ' <span>·</span> ' + esc(e.family) + ' <span>·</span> ' + esc(e.script) + ' <span>·</span> ' + esc(e.era) + '</p>' +
      '<p class="result-literal">' + esc(e.literal) + '</p>' +
      '<p class="result-snippet">' + esc(snippet) + '</p>' +
      '<div class="entry-tags">' + types + badgesHTML(e) + '</div>' +
      '<div class="result-foot"><span class="entry-era">' + esc(e.regions.join(' · ')) + '</span><a class="text-link" href="words/' + esc(e.id) + '.html">Read entry ' + icon('arrowRight', 16) + '</a></div>' +
      '</article>';
  }

  function renderResults(list, tokens) {
    if (!list.length) {
      el.results.innerHTML = '<div class="empty-state"><div class="empty-icon">' + icon('empty', 26) + '</div><h2>No entries match</h2><p>Try a shorter search, a different spelling, or remove one or more filters. Search uses all the words you type, so every word must appear somewhere in the entry.</p><button type="button" class="btn btn-primary" data-clear-all>Clear all filters and search</button></div>';
      return;
    }
    el.results.innerHTML = '<div class="result-list">' + list.map(resultCard).join('') + '</div>';
  }

  function renderSummary(list, tokens) {
    var sortSelect = el.sort;
    var sortLabel = sortSelect.options[sortSelect.selectedIndex] ? sortSelect.options[sortSelect.selectedIndex].text : 'Best match';
    var qNote = state.q ? ' for “' + esc(state.q) + '”' : '';
    el.summary.innerHTML = '<p><strong>' + list.length + '</strong> of ' + entries.length + ' entries' + qNote + '</p><p>Sorted by <strong>' + esc(sortLabel) + '</strong></p>';
  }

  // ---------------------------------------------------------------------
  // Main update
  // ---------------------------------------------------------------------
  function updateUI() {
    state.tokens = tokenize(state.q);
    var tokens = state.tokens;
    el.clearQ.hidden = !state.q;
    var filtered = entries.filter(function (e) { return matchesFilters(e, state.filters, tokens); });
    var sorted = sortList(filtered, state.sort, tokens);
    if (tokens.length && state.sort === 'relevance') {
      // Entries whose fields matched are all here already; keep only real matches (score > 0).
      sorted = sorted.filter(function (e) { return scoreEntry(e, tokens) > 0; });
    }
    // For non-relevance sorts, entries must still match every search token.
    if (tokens.length) {
      sorted = sorted.filter(function (e) { return tokens.every(function (t) { return scoreEntry(e, [t]) > 0; }); });
    }
    // The base count for chips and group headers is the real, fully filtered result count.
    updateFilterCounts(tokens);
    syncFilterControls();
    activeChips();
    renderSummary(sorted, tokens);
    renderResults(sorted, tokens);
    syncURL();
  }

  function clearAll() {
    state.q = '';
    state.sort = 'relevance';
    dims.forEach(function (d) { state.filters[d.key].clear(); });
    el.q.value = '';
    el.sort.value = 'relevance';
    var searches = el.groups.querySelectorAll('.filter-search');
    for (var i = 0; i < searches.length; i++) {
      searches[i].value = '';
      var opts = searches[i].closest('.filter-group').querySelectorAll('.filter-option');
      for (var j = 0; j < opts.length; j++) opts[j].hidden = false;
    }
    updateUI();
    el.q.focus();
  }

  function setFilter(dimKey, value, on) {
    if (!state.filters[dimKey]) return;
    if (on) state.filters[dimKey].add(value); else state.filters[dimKey].delete(value);
    updateUI();
  }

  // ---------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------
  var qTimer = null;
  el.q.addEventListener('input', function () {
    window.clearTimeout(qTimer);
    qTimer = window.setTimeout(function () { state.q = el.q.value; updateUI(); }, 90);
  });
  el.clearQ.addEventListener('click', function () {
    el.q.value = ''; state.q = ''; updateUI(); el.q.focus();
  });
  el.sort.addEventListener('change', function () {
    state.sort = SORTS.indexOf(el.sort.value) >= 0 ? el.sort.value : 'relevance';
    updateUI();
  });
  el.toggle.addEventListener('click', function () {
    var open = el.filters.classList.toggle('is-open');
    el.toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  el.reset.addEventListener('click', clearAll);

  el.groups.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t && t.matches && t.matches('input[type="checkbox"][data-dim]')) {
      setFilter(t.getAttribute('data-dim'), t.value, t.checked);
    }
  });
  el.groups.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t || !t.classList || !t.classList.contains('filter-search')) return;
    var group = t.closest('.filter-group');
    if (!group) return;
    var needle = normalize(t.value).trim();
    var opts = group.querySelectorAll('.filter-option');
    for (var i = 0; i < opts.length; i++) {
      var text = normalize(opts[i].getAttribute('data-value') || '') + ' ' + normalize(opts[i].textContent || '');
      opts[i].hidden = needle ? text.indexOf(needle) < 0 : false;
    }
  });

  el.active.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('button') : null;
    if (!btn) return;
    if (btn.hasAttribute('data-clear-all')) { clearAll(); return; }
    if (btn.hasAttribute('data-clear-search')) { el.q.value = ''; state.q = ''; updateUI(); el.q.focus(); return; }
    var dim = btn.getAttribute('data-remove-dim'), val = btn.getAttribute('data-remove-value');
    if (dim && val != null) setFilter(dim, val, false);
  });

  el.results.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-clear-all]') : null;
    if (btn) clearAll();
  });

  // Collapse the mobile filter panel after an entry is clicked? Not needed; keep state.
  window.addEventListener('popstate', function () {
    dims.forEach(function (d) { state.filters[d.key].clear(); });
    readURL();
    buildFilterGroups();
    updateUI();
  });

  // ---------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------
  readURL();
  buildFilterGroups();
  syncFilterControls();
  updateUI();
  el.toggle.setAttribute('aria-expanded', 'false');
})();
