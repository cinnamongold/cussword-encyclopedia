#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const K = require('./lib/kaikki');
const OUT = path.join(ROOT, '.cache', 'kaikki-jsonl');
fs.mkdirSync(OUT, { recursive: true });
const entries = [];
for (const f of fs.readdirSync(path.join(ROOT, 'data', 'lexicon')).filter(x => x.endsWith('.json'))) {
  entries.push(...JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'lexicon', f), 'utf8')));
}
const map = K.buildEntryUrlMap(entries);
const urls = [...new Set(Object.values(map))];
console.log(`entries=${entries.length} mapped=${Object.keys(map).length} urls=${urls.length}`);
const sha = s => crypto.createHash('sha1').update(s).digest('hex');
let next = 0, done = 0, fetched = 0, cached = 0, failed = 0;
const started = Date.now();
async function fetchOne(url) {
  const file = path.join(OUT, sha(url) + '.jsonl');
  if (fs.existsSync(file)) { cached += 1; return; }
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'CusswordEncyclopedia/1.0 (educational dictionary project)' },
        signal: AbortSignal.timeout(25000)
      });
      if (res.status === 404) { fs.writeFileSync(file + '.404', ''); failed += 1; return; }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      fs.writeFileSync(file, text);
      fetched += 1;
      return;
    } catch (err) {
      lastErr = err;
      await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  failed += 1;
  fs.appendFileSync(path.join(OUT, 'failures.log'), url + '\t' + (lastErr && lastErr.message) + '\n');
}
async function worker() {
  while (true) {
    const i = next++;
    if (i >= urls.length) return;
    await fetchOne(urls[i]);
    done += 1;
    if (done % 1000 === 0) {
      console.log(`progress ${done}/${urls.length} fetched=${fetched} cached=${cached} failed=${failed} sec=${Math.round((Date.now() - started) / 1000)}`);
    }
  }
}
(async () => {
  console.log(`urls=${urls.length}`);
  await Promise.all(Array.from({ length: 24 }, worker));
  console.log(`DONE done=${done}/${urls.length} fetched=${fetched} cached=${cached} failed=${failed} sec=${Math.round((Date.now() - started) / 1000)}`);
})();
