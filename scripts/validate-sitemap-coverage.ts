/**
 * validate-sitemap-coverage.ts
 *
 * Every page we build must be declared in a sitemap. This guard exists because
 * two pages were not, and nobody noticed for months.
 *
 * HOW THE GAP OPENED. sitemap-articles.xml.ts excludes any slug that has a
 * standalone file at src/pages/<slug>/index.astro, on the entirely correct
 * reasoning that sitemap-core owns those. That exclusion is automatic and
 * derived. But sitemap-core's list is hand-maintained, entry by entry. So a new
 * standalone page is dropped from articles the moment it is created, and added
 * to core only if a human remembers. Nobody remembered for
 * /maxfli-golf-ball-compression-chart/ or /wilson-golf-ball-compression-chart/,
 * and both sat live and undeclared.
 *
 * Bing had crawled them anyway — Maxfli was serving impressions when this was
 * found on 21 December 2026 — which is exactly why it went unnoticed. A page no
 * sitemap declares is not invisible, just slower to be found and slower to be
 * recrawled. Nothing errors. That is what makes it worth a validator.
 *
 * DELIBERATELY NOT CHECKED: whether a page appears in MORE than one sitemap.
 * Duplication across sitemaps is untidy but harmless to crawlers, and a guard
 * that failed on it would fight the hub entries which legitimately sit in core
 * while also owning an ARTICLES record.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const SITEMAPS = [
  'sitemap-core.xml',
  'sitemap-articles.xml',
  'sitemap-comparisons.xml',
  'sitemap-ball-compression.xml',
];

if (!existsSync(DIST)) {
  console.log('validate-sitemap-coverage: no dist — run after astro build.');
  process.exit(0);
}

// Built pages that correctly appear in no sitemap, each with its reason.
const EXEMPT = new Set<string>([
  '/404/',                   // error page
  '/privacy-policy/',        // legal
  '/terms/',                 // legal
  '/cookie-policy/',         // legal
  '/affiliate-disclosure/',  // legal
]);
const EXEMPT_PREFIX = [
  '/embeds/',   // iframe payloads, not destinations
  '/courses/',  // noindex by design
];

// A built page that is a redirect SOURCE is served only to redirect; declaring
// it would ask crawlers to index a 301. public/_redirects is the live proof.
const redirectSources = new Set<string>();
if (existsSync('public/_redirects')) {
  for (const line of readFileSync('public/_redirects', 'utf8').split('\n')) {
    const src = line.trim().split(/\s+/)[0];
    if (src?.startsWith('/')) redirectSources.add(src.endsWith('/') ? src : src + '/');
  }
}

const declared = new Set<string>();
for (const sm of SITEMAPS) {
  const f = join(DIST, sm);
  if (!existsSync(f)) {
    console.error(`❌ validate-sitemap-coverage: ${sm} was not built.`);
    process.exit(1);
  }
  for (const m of readFileSync(f, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
    declared.add(m[1].replace(/^https?:\/\/[^/]+/, ''));
  }
}

const built: string[] = [];
(function walk(dir: string) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === 'index.html') {
      const rel = '/' + dir.slice(DIST.length).replace(/^\/+/, '');
      built.push(rel.endsWith('/') ? rel : rel + '/');
    }
  }
})(DIST);

const missing = built
  .filter(p => !declared.has(p))
  .filter(p => !EXEMPT.has(p))
  .filter(p => !EXEMPT_PREFIX.some(pre => p.startsWith(pre)))
  .filter(p => !redirectSources.has(p))
  .sort();

if (missing.length > 0) {
  console.error(`\n❌ ${missing.length} built page(s) are declared in NO sitemap:\n`);
  for (const p of missing) console.error(`   ${p}`);
  console.error(
    '\n   Such a page still gets crawled eventually, which is why this is easy to\n' +
    '   miss. Add it to the sitemap that owns its kind, or to EXEMPT in this file\n' +
    '   with the reason written down. A standalone src/pages/<slug>/index.astro\n' +
    '   page belongs to sitemap-core.xml.ts — sitemap-articles drops it on sight.\n',
  );
  process.exit(1);
}

console.log(
  `✅ Sitemap coverage: all ${built.length} built page(s) declared ` +
  `(${declared.size} sitemap entries; ${redirectSources.size} redirect sources and ` +
  `${EXEMPT.size + EXEMPT_PREFIX.length} exempt paths excluded).`,
);
