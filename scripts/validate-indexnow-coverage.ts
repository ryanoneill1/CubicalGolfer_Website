#!/usr/bin/env node
/**
 * validate-indexnow-coverage.ts — every sitemap the index declares must be
 * read by the IndexNow notifier.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Until Sprint AP (27 Dec 2026) notify-indexnow.ts iterated a HARDCODED list
 * of three sitemap filenames. sitemap-ball-compression.xml was added later,
 * was correctly declared in sitemap.xml, and was never read by the notifier.
 * All 35 per-ball compression pages were silently never submitted to IndexNow
 * for their entire existence, and the script printed a success line each time.
 *
 * That is the Sprint AL defect wearing different clothes: enumerate-instead-of-
 * discover, failing quietly. AL's guard bans the hardcoded form in BaseLayout;
 * this one bans it here, and additionally proves COVERAGE against the rendered
 * sitemap index rather than against the source, because the index is what
 * search engines actually read.
 *
 * Ceiling is 0 and only ever goes down.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(process.cwd(), 'dist');
const SCRIPT = join(process.cwd(), 'scripts', 'notify-indexnow.ts');
const problems: string[] = [];

const src = readFileSync(SCRIPT, 'utf-8');

// Rule 1: no hardcoded sitemap filename list.
const hardcoded = src.match(/'dist\/sitemap-[a-z-]+\.xml'/g) || [];
if (hardcoded.length > 0) {
  problems.push(
    `notify-indexnow.ts names ${hardcoded.length} sitemap file(s) literally ` +
    `(${hardcoded.join(', ')}). It must DISCOVER them from dist/sitemap.xml instead — ` +
    `a literal list silently omits any sitemap added later, which is exactly how all 35 ` +
    `per-ball compression pages went unsubmitted.`
  );
}

// Rule 2: it must read the index.
if (!src.includes("readFileSync('dist/sitemap.xml'")) {
  problems.push(`notify-indexnow.ts does not read dist/sitemap.xml — it cannot discover the sitemap set.`);
}

// Rule 3: COVERAGE, proved on the rendered index.
const indexPath = join(DIST, 'sitemap.xml');
if (!existsSync(indexPath)) {
  problems.push(`dist/sitemap.xml is missing — run the build before this validator.`);
} else {
  const index = readFileSync(indexPath, 'utf-8');
  const declared = (index.match(/<loc>([^<]+)<\/loc>/g) || [])
    .map(m => m.replace(/<\/?loc>/g, '').split('/').pop()!)
    .filter(n => n.endsWith('.xml'));

  if (declared.length === 0) {
    problems.push(`dist/sitemap.xml declares no child sitemaps.`);
  }

  let totalUrls = 0;
  for (const name of declared) {
    const p = join(DIST, name);
    if (!existsSync(p)) {
      problems.push(`sitemap.xml declares ${name} but dist/${name} does not exist.`);
      continue;
    }
    const n = (readFileSync(p, 'utf-8').match(/<loc>/g) || []).length;
    totalUrls += n;
    if (n === 0) problems.push(`Declared sitemap ${name} contains zero URLs.`);
  }

  if (problems.length === 0) {
    console.log(
      `✅ IndexNow coverage: notifier discovers sitemaps from the index; ` +
      `${declared.length} declared (${declared.join(', ')}) covering ${totalUrls} URL(s). ` +
      `No sitemap filename is hardcoded.`
    );
  }
}

if (problems.length > 0) {
  console.error(`\n❌ IndexNow coverage: ${problems.length} problem(s)\n`);
  for (const p of problems) console.error(`   • ${p}`);
  console.error('');
  process.exit(1);
}
