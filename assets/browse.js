/* THE CUSSWORD ENCYCLOPEDIA - Browse and search
   Plain browser JavaScript. No dependencies, no outside network calls. */
(function () {
  'use strict';

  var INDEX = window.__CUSS_INDEX__;
  var dataEl = document.getElementById('results');
  if (!INDEX || !dataEl) {
    if (dataEl) dataEl.innerHTML = '<div class="empty-state"><h2>Search data did not load</h2><p>Reload the page. If the problem stays, open the category index instead.</p></div>';
    return;
  }

  var dims = INDEX.dims || [];
  var dimMap = {};
  dims.forEach(function (d) { dimMap[d.key] = d; });
  var PAGE_SIZE = 48;

  function optionValue(dimKey, i) {
    var d = dimMap[dimKey];
    return d && d.options && d.options[i] ? d.options[i].value : '';
  }
  function optionValues(dimKey, arr) {
    return (arr || []).map(function (i) { return optionValue(dimKey, i); });
  }
  function strengthLabel(n) {
    if (n == null) return 'Some information unavailable';
    var labels = INDEX.strengthLabels || {};
    return labels[n] || labels[String(n)] || String(n);
  }

  // The index stores short codes. Build the entry objects Browse uses here.
  var entries = (INDEX.entries || []).map(function (r) {
    var language = optionValue('language', r[2]);
    var family = optionValue('family', r[3]);
    var regions = optionValues('region', r[4]);
    var era = optionValue('era', r[5]);
    var strength = r[6] == null ? null : r[6];
    var types = optionValues('type', r[7]);
    var pos = optionValues('pos', r[8]);
    var origins = optionValues('origin', r[9]);
    var script = optionValue('script', r[10]);
    var evidence = optionValue('evidence', r[11]);
    var archaic = !!r[12];
    var slur = !!r[13];
    var lengthBucket = optionValue('length', r[14]);
    var tagParts = [].concat(types, pos, origins, [script], [strength == null ? 'not rated' : String(strength)], archaic ? ['archaic'] : [], slur ? ['slur'] : [], [family], regions, [era]).join(' ');
    return {
      id: r[0], headword: r[1], romanization: '', language: language, family: family, regions: regions,
      era: era, eraIndex: INDEX.eraOrder ? INDEX.eraOrder.indexOf(era) : -1, strength: strength,
      strengthLabel: strengthLabel(strength), types: types, pos: pos, origins: origins, script: script,
      evidence: evidence, evidenceLabel: INDEX.evidenceLabels ? (INDEX.evidenceLabels[evidence] || evidence) : evidence,
      archaic: archaic, slur: slur, lengthBucket: lengthBucket, length: r[15], literal: '', usage: '',
      search: { head: normalize(r[1]), rom: '', lang: normalize(language), lit: '', tags: normalize(tagParts), body: '' }
    };
  });

  // Entries grouped in the same order the build used for its chunks.
  var entriesByLanguage = Object.create(null);
  entries.forEach(function (e) {
    (entriesByLanguage[e.language] || (entriesByLanguage[e.language] = [])).push(e);
  });
  var SEARCH_CHUNK_SIZE = INDEX.searchChunkSize || 180;
  var SEARCH_BUCKETS = INDEX.searchBuckets || 64;
  var searchChunks = [];
  var nextCid = 0;
  Object.keys(entriesByLanguage).forEach(function (lang) {
    var list = entriesByLanguage[lang];
    for (var start = 0; start < list.length; start += SEARCH_CHUNK_SIZE) {
      var cid = nextCid++;
      searchChunks.push({ cid: cid, lang: lang, start: start, list: list });
      for (var i = start; i < list.length && i < start + SEARCH_CHUNK_SIZE; i++) list[i]._cid = cid;
    }
  });

  var displaySlug = INDEX.display || {};
  var displayPromises = Object.create(null);
  var searchChunkPromises = Object.create(null);
  var triPromises = Object.create(null);
  var triData = Object.create(null);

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
    results: document.getElementById('results'),
    pager: document.getElementById('pager')
  };
  if (!el.q || !el.results) return;

  var collator = new Intl.Collator('en', { sensitivity: 'base' });
  var SORTS = ['relevance', 'headword-asc', 'headword-desc', 'strength-desc', 'strength-asc', 'era-asc', 'era-desc', 'language-asc', 'length-asc', 'length-desc'];
  var OPEN_BY_DEFAULT = { language: true, family: true, type: true, strength: true };

  var state = { q: '', sort: 'relevance', filters: {}, tokens: [], page: 1, activeChunks: null };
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
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 9v5M12 17.5v.5"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 6 5 6 5 9s-5 3-5 9M17 3c0 6-5 6-5 9s5 3 5 9"/>',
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
      case 'strength': return [e.strength == null ? 'unknown' : String(e.strength)];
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

  function inSearchScope(e, tokens) {
    if (!tokens.length) return true;
    return !state.activeChunks || state.activeChunks.has(e._cid);
  }

  function matchesFilters(e, filters, tokens) {
    var i, j;
    if (!inSearchScope(e, tokens)) return false;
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

  function eraSortValue(e) { return e.eraIndex < 0 ? 99 : e.eraIndex; }
  function sortList(list, sort, tokens) {
    var arr = list.slice();
    function alpha(a, b) { return byAlpha(a.headword, b.headword) || byAlpha(a.language, b.language); }
    function strengthValue(e) { return e.strength == null ? -1 : e.strength; }
    switch (sort) {
      case 'headword-asc': arr.sort(alpha); break;
      case 'headword-desc': arr.sort(function (a, b) { return alpha(b, a); }); break;
      case 'strength-desc': arr.sort(function (a, b) { return (strengthValue(b) - strengthValue(a)) || alpha(a, b); }); break;
      case 'strength-asc':
        arr.sort(function (a, b) {
          var av = a.strength == null ? 99 : a.strength;
          var bv = b.strength == null ? 99 : b.strength;
          return (av - bv) || alpha(a, b);
        });
        break;
      case 'era-asc': arr.sort(function (a, b) { return (eraSortValue(a) - eraSortValue(b)) || alpha(a, b); }); break;
      case 'era-desc':
        arr.sort(function (a, b) {
          var av = a.eraIndex < 0 ? -1 : (a.era === 'Not dated' ? -1 : a.eraIndex);
          var bv = b.eraIndex < 0 ? -1 : (b.era === 'Not dated' ? -1 : b.eraIndex);
          return (bv - av) || alpha(a, b);
        });
        break;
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
        (d.key === 'language' ? '<div class="filter-search-wrap"><input class="filter-search" type="search" placeholder="Find a language" aria-label="Find a language" autocomplete="off"></div>' : '') +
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
      if (tokens.length && (!inSearchScope(e, tokens) || scoreEntry(e, tokens) === 0)) return false;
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
      html += '<button type="button" class="filter-chip" data-clear-search aria-label="Clear search">' + icon('search', 14) + '<span>Search: \u201c' + esc(state.q) + '\u201d</span>' + icon('x', 14) + '</button>';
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
    if (n == null) {
      return '<span class="strength strength-compact strength-unrated" title="No strength rating yet"><span class="strength-text">Not rated</span></span>';
    }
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
    var html = '<span class="badge ' + evClass + '" title="' + esc(evName) + ': see the Method page">' + icon(evIcon, 14) + esc(evName) + '</span>';
    if (e.archaic) html += '<span class="badge badge-archaic">' + icon('hourglass', 14) + 'Archaic</span>';
    if (e.slur) html += '<span class="badge badge-slur">' + icon('alert', 14) + 'Slur</span>';
    return html;
  }

  function resultCard(e) {
    var snippet = firstSentence(e.usage);
    var types = e.types.map(function (t) { return '<span class="pill pill-type">' + esc(t) + '</span>'; }).join('');
    var eraText = e.era === 'Not dated' ? 'Date not recorded' : e.era;
    return '<article class="result-card">' +
      '<div class="result-top"><div><h2 class="result-head"><a href="words/' + esc(e.id) + '.html">' + esc(e.headword) + '</a></h2>' +
      (e.romanization ? '<p class="romanization">' + esc(e.romanization) + '</p>' : '') + '</div>' + strengthHTML(e.strength, e.strengthLabel) + '</div>' +
      '<p class="result-meta">' + esc(e.language) + ' <span>·</span> ' + esc(e.family) + ' <span>·</span> ' + esc(e.script) + ' <span>·</span> ' + esc(eraText) + '</p>' +
      '<p class="result-literal">' + esc(e.literal) + '</p>' +
      '<p class="result-snippet">' + esc(snippet) + '</p>' +
      '<div class="entry-tags">' + types + badgesHTML(e) + '</div>' +
      '<div class="result-foot"><span class="entry-era">' + esc(e.regions.join(' · ')) + '</span><a class="text-link" href="words/' + esc(e.id) + '.html">Read entry ' + icon('arrowRight', 16) + '</a></div>' +
      '</article>';
  }

  function renderResults(list, tokens) {
    if (!list.length) {
      el.results.innerHTML = '<div class="empty-state"><div class="empty-icon">' + icon('empty', 26) + '</div><h2>No matches</h2><p>Try a shorter search, a different spelling, or fewer filters. Search looks for every word you type.</p><button type="button" class="btn btn-primary" data-clear-all>Clear search and filters</button></div>';
      return;
    }
    var start = (state.page - 1) * PAGE_SIZE;
    var pageList = list.slice(start, start + PAGE_SIZE);
    el.results.innerHTML = '<div class="result-list">' + pageList.map(resultCard).join('') + '</div>';
  }

  function renderSummary(list, tokens, totalPages) {
    var sortSelect = el.sort;
    var sortLabel = sortSelect.options[sortSelect.selectedIndex] ? sortSelect.options[sortSelect.selectedIndex].text : 'Best match';
    var qNote = state.q ? ' for \u201c' + esc(state.q) + '\u201d' : '';
    var pageNote = totalPages > 1 ? ' · Page ' + state.page + ' of ' + totalPages : '';
    el.summary.innerHTML = '<p><strong>' + list.length + '</strong> of ' + entries.length + ' entries' + qNote + '</p><p>Sorted by <strong>' + esc(sortLabel) + '</strong>' + pageNote + '</p>';
  }

  function pageNumbers(current, total) {
    var wanted = [1, total, current - 2, current - 1, current, current + 1, current + 2];
    var seen = {}, nums = [];
    wanted.forEach(function (n) {
      if (n >= 1 && n <= total && !seen[n]) { seen[n] = true; nums.push(n); }
    });
    nums.sort(function (a, b) { return a - b; });
    var out = [], prev = 0;
    nums.forEach(function (n) {
      if (prev && n - prev > 1) out.push('gap');
      out.push(n);
      prev = n;
    });
    return out;
  }

  function renderPager(total, totalPages) {
    if (!el.pager) return;
    if (totalPages <= 1) { el.pager.innerHTML = ''; el.pager.hidden = true; return; }
    el.pager.hidden = false;
    var items = pageNumbers(state.page, totalPages).map(function (n) {
      if (n === 'gap') return '<span class="pager-gap" aria-hidden="true">...</span>';
      if (n === state.page) return '<span class="pager-current" aria-current="page">' + n + '</span>';
      return '<button type="button" class="pager-link" data-page="' + n + '" aria-label="Page ' + n + '">' + n + '</button>';
    }).join('');
    var prev = state.page > 1
      ? '<button type="button" class="pager-link pager-prev" data-page="' + (state.page - 1) + '">Previous</button>'
      : '<span class="pager-link pager-prev is-disabled" aria-disabled="true">Previous</span>';
    var next = state.page < totalPages
      ? '<button type="button" class="pager-link pager-next" data-page="' + (state.page + 1) + '">Next</button>'
      : '<span class="pager-link pager-next is-disabled" aria-disabled="true">Next</span>';
    el.pager.innerHTML = prev + '<span class="pager-pages">' + items + '</span>' + next + '<p class="pager-status">Page ' + state.page + ' of ' + totalPages + '</p>';
  }

  // ---------------------------------------------------------------------
  // Lazy chunks
  // ---------------------------------------------------------------------
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function hydrateDisplay(language, rows) {
    var list = entriesByLanguage[language] || [];
    for (var i = 0; i < list.length && i < rows.length; i++) {
      var e = list[i], row = rows[i];
      if (!row) continue;
      e.literal = row[0] || '';
      e.usage = row[1] || '';
      e.romanization = row[2] || '';
      e._display = true;
      e.search.lit = normalize(e.literal);
      e.search.rom = normalize(e.romanization);
    }
  }

  function ensureDisplay(language) {
    if (!displaySlug[language]) return Promise.resolve();
    if (displayPromises[language]) return displayPromises[language];
    var slug = displaySlug[language];
    var cached = window.__CUSS_DISPLAY__ && window.__CUSS_DISPLAY__[slug];
    if (cached) {
      hydrateDisplay(language, cached);
      displayPromises[language] = Promise.resolve();
      return displayPromises[language];
    }
    displayPromises[language] = loadScript(INDEX.baseDisplay + slug + '.js').then(function () {
      var rows = window.__CUSS_DISPLAY__ && window.__CUSS_DISPLAY__[slug];
      if (!rows) throw new Error('Missing display chunk ' + slug);
      hydrateDisplay(language, rows);
    }).catch(function (err) {
      delete displayPromises[language];
      throw err;
    });
    return displayPromises[language];
  }

  function hydrateSearchChunk(cid, rows) {
    var meta = searchChunks[cid];
    if (!meta) return;
    for (var i = 0; i < rows.length && meta.start + i < meta.list.length; i++) {
      var e = meta.list[meta.start + i], row = rows[i];
      if (!e || !row) continue;
      e.search.lit = row[0] || '';
      e.search.body = row[1] || '';
      if (!e._display) {
        e.literal = row[2] || '';
        e.usage = row[3] || '';
        e.romanization = row[4] || '';
        e._display = true;
      }
      if (row[4]) e.search.rom = normalize(row[4]);
    }
  }

  function ensureSearchChunk(cid) {
    if (searchChunkPromises[cid]) return searchChunkPromises[cid];
    var cached = window.__CUSS_SEARCH__ && window.__CUSS_SEARCH__[cid];
    if (cached) {
      hydrateSearchChunk(cid, cached);
      searchChunkPromises[cid] = Promise.resolve();
      return searchChunkPromises[cid];
    }
    searchChunkPromises[cid] = loadScript(INDEX.baseSearch + cid + '.js').then(function () {
      var rows = window.__CUSS_SEARCH__ && window.__CUSS_SEARCH__[cid];
      if (!rows) throw new Error('Missing search chunk ' + cid);
      hydrateSearchChunk(cid, rows);
    }).catch(function (err) {
      delete searchChunkPromises[cid];
      throw err;
    });
    return searchChunkPromises[cid];
  }

  function triBucketFor(g) {
    var h = 0;
    for (var i = 0; i < g.length; i++) h = ((h * 31) + g.charCodeAt(i)) >>> 0;
    return h % SEARCH_BUCKETS;
  }

  function ensureTriBucket(bucket) {
    if (triPromises[bucket]) return triPromises[bucket];
    triPromises[bucket] = loadScript(INDEX.baseSearchIndex + bucket + '.js').then(function () {
      var data = window.__CUSS_TRI__ && window.__CUSS_TRI__[bucket];
      if (!data) throw new Error('Missing search index bucket ' + bucket);
      Object.keys(data).forEach(function (g) {
        triData[g] = data[g].split(',').map(Number);
      });
    }).catch(function (err) {
      delete triPromises[bucket];
      throw err;
    });
    return triPromises[bucket];
  }

  function prepareSearch(tokens) {
    var allIds = [];
    var needAll = tokens.some(function (t) { return t.length < 3; });
    for (var c = 0; c < searchChunks.length; c++) allIds.push(c);
    if (needAll) {
      return Promise.all(allIds.map(ensureSearchChunk)).then(function () {
        return new Set(allIds);
      });
    }
    var buckets = {};
    tokens.forEach(function (t) {
      for (var i = 0; i <= t.length - 3; i++) buckets[triBucketFor(t.slice(i, i + 3))] = true;
    });
    return Promise.all(Object.keys(buckets).map(ensureTriBucket)).then(function () {
      var candidates = null;
      for (var ti = 0; ti < tokens.length; ti++) {
        var t = tokens[ti], tokenSet = null;
        for (var i = 0; i <= t.length - 3; i++) {
          var arr = triData[t.slice(i, i + 3)];
          if (!arr) return new Set();
          var set = new Set(arr);
          if (tokenSet === null) tokenSet = set;
          else {
            var narrowed = new Set();
            tokenSet.forEach(function (x) { if (set.has(x)) narrowed.add(x); });
            tokenSet = narrowed;
          }
          if (!tokenSet.size) return new Set();
        }
        if (candidates === null) candidates = tokenSet;
        else {
          var next = new Set();
          candidates.forEach(function (x) { if (tokenSet.has(x)) next.add(x); });
          candidates = next;
        }
        if (!candidates.size) return new Set();
      }
      var list = Array.from(candidates || []);
      return Promise.all(list.map(ensureSearchChunk)).then(function () {
        return new Set(list);
      });
    });
  }

  // ---------------------------------------------------------------------
  // Main update
  // ---------------------------------------------------------------------
  var updateSeq = 0;

  function updateUI() {
    var seq = ++updateSeq;
    state.tokens = tokenize(state.q);
    var tokens = state.tokens;
    el.clearQ.hidden = !state.q;
    if (!tokens.length) {
      state.activeChunks = null;
      el.results.removeAttribute('data-loading');
      runUpdate(seq, tokens);
      return;
    }
    if (el.summary) el.summary.innerHTML = '<p>Loading search data...</p>';
    if (el.pager) { el.pager.innerHTML = ''; el.pager.hidden = true; }
    if (el.results.getAttribute('data-loading') !== 'search') {
      el.results.setAttribute('data-loading', 'search');
      el.results.innerHTML = '<div class="empty-state"><h2>Loading search data</h2><p>Search loads only the index and language chunks for this query.</p></div>';
    }
    prepareSearch(tokens).then(function (chunks) {
      if (seq !== updateSeq) return;
      state.activeChunks = chunks;
      el.results.removeAttribute('data-loading');
      runUpdate(seq, tokens);
    }).catch(function () {
      if (seq !== updateSeq) return;
      el.results.removeAttribute('data-loading');
      el.results.innerHTML = '<div class="empty-state"><h2>Search data did not load</h2><p>Check your connection and type again.</p></div>';
    });
  }

  function runUpdate(seq, tokens) {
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
    var totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;
    updateFilterCounts(tokens);
    syncFilterControls();
    activeChips();
    renderSummary(sorted, tokens, totalPages);
    renderPager(sorted.length, totalPages);
    syncURL();
    var start = (state.page - 1) * PAGE_SIZE;
    var pageList = sorted.slice(start, start + PAGE_SIZE);
    var langs = Object.create(null);
    pageList.forEach(function (e) { langs[e.language] = true; });
    var needed = Object.keys(langs).filter(function (lang) {
      for (var i = 0; i < pageList.length; i++) {
        if (pageList[i].language === lang && !pageList[i]._display) return true;
      }
      return false;
    });
    if (!needed.length) {
      renderResults(sorted, tokens);
      return;
    }
    Promise.all(needed.map(ensureDisplay)).then(function () {
      if (seq !== updateSeq) return;
      renderResults(sorted, tokens);
    }).catch(function () {
      if (seq !== updateSeq) return;
      el.results.innerHTML = '<div class="empty-state"><h2>Entries did not load</h2><p>Check your connection and reload the page.</p></div>';
    });
  }

  function clearAll() {
    state.q = '';
    state.sort = 'relevance';
    state.page = 1;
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
    state.page = 1;
    updateUI();
  }

  // ---------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------
  var qTimer = null;
  function primeSearch() {
    if (!state.q) return;
    var tokens = tokenize(state.q);
    if (!tokens.length) return;
    prepareSearch(tokens).then(function (chunks) {
      if (!state.activeChunks && state.q) state.activeChunks = chunks;
    }).catch(function () {});
  }
  el.q.addEventListener('focus', primeSearch);
  el.q.addEventListener('pointerdown', primeSearch, { passive: true });

  function runQuery() {
    window.clearTimeout(qTimer);
    state.q = el.q.value;
    state.page = 1;
    updateUI();
  }
  el.q.addEventListener('input', function () {
    window.clearTimeout(qTimer);
    var delay = 500;
    var typed = tokenize(el.q.value);
    if (el.q.value.trim() && typed.some(function (t) { return t.length < 3; })) delay = 800;
    qTimer = window.setTimeout(runQuery, delay);
  });
  el.q.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); runQuery(); }
  });
  el.clearQ.addEventListener('click', function () {
    el.q.value = ''; state.q = ''; state.page = 1; updateUI(); el.q.focus();
  });
  el.sort.addEventListener('change', function () {
    state.sort = SORTS.indexOf(el.sort.value) >= 0 ? el.sort.value : 'relevance';
    state.page = 1;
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
    if (btn.hasAttribute('data-clear-search')) { el.q.value = ''; state.q = ''; state.page = 1; updateUI(); el.q.focus(); return; }
    var dim = btn.getAttribute('data-remove-dim'), val = btn.getAttribute('data-remove-value');
    if (dim && val != null) setFilter(dim, val, false);
  });

  el.results.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-clear-all]') : null;
    if (btn) clearAll();
  });

  if (el.pager) {
    el.pager.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('button[data-page]') : null;
      if (!btn) return;
      var page = Number(btn.getAttribute('data-page'));
      if (!page || page === state.page) return;
      state.page = page;
      updateUI();
      var top = el.summary || el.results;
      if (top && top.scrollIntoView) top.scrollIntoView({ block: 'start' });
    });
  }

  window.addEventListener('popstate', function () {
    dims.forEach(function (d) { state.filters[d.key].clear(); });
    state.page = 1;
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
