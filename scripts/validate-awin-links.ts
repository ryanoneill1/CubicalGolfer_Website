#!/usr/bin/env node
/**
 * validate-awin-links.ts — POST-BUILD guard on the 2nd Swing used-market links.
 *
 * ── Why ────────────────────────────────────────────────────────────────────
 * An Awin link pays only if it carries BOTH ids: awinmid (which advertiser) and
 * awinaffid (which publisher — us). A link missing either, or carrying someone
 * else's, still clicks through to a working 2nd Swing page and sells the club.
 * The reader is served, the merchant is paid, and we are not. Nothing else on
 * the site can see that: the retailer-label guard only checks that the LABEL
 * matches the DESTINATION, and an untracked link points at the right shop.
 *
 * This is the same failure shape as the CJ sub-ID work in Sprint K, and the
 * same reason buildUrl() shipped for months with no awinmid at all — the hole
 * only becomes visible when someone goes looking for money that never arrived.
 *
 * The ids are hardcoded here ON PURPOSE. Reading them from the program record
 * would make this guard agree with whatever that file says, including a typo.
 * A guard that derives its expectation from the thing it is guarding proves
 * nothing. If the account ever changes, this file changes too, deliberately.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const MERCHANT = '95935';   // 2nd Swing on Awin
const PUBLISHER = '3205622'; // CubicalGolfer

if (!existsSync('dist')) {
  console.log('validate-awin-links: no dist/ yet — skipped (runs after astro build).');
  process.exit(0);
}

function* htmlFiles(dir: string): Generator<string> {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) yield* htmlFiles(p);
    else if (f.endsWith('.html')) yield p;
  }
}

const problems: string[] = [];
let total = 0;
const pages = new Set<string>();
const destinations = new Set<string>();

for (const file of htmlFiles('dist')) {
  const html = readFileSync(file, 'utf-8');
  // Entities: Astro renders & as &#38; inside href attributes.
  for (const m of html.matchAll(/href="(https?:\/\/[^"]*awin1\.com[^"]*)"/g)) {
    const href = m[1].replace(/&#38;|&amp;/g, '&');
    total++;
    const page = file.replace(/^dist/, '').replace(/\/index\.html$/, '/');
    pages.add(page);
    const where = `${page} :: ${href.slice(0, 110)}`;

    if (!href.includes(`awinmid=${MERCHANT}`)) problems.push(`NO/WRONG MERCHANT — ${where}`);
    if (!href.includes(`awinaffid=${PUBLISHER}`)) problems.push(`NO/WRONG PUBLISHER — ${where}`);

    const ued = /[?&]ued=([^&]+)/.exec(href)?.[1];
    if (!ued) {
      problems.push(`NO DESTINATION (ued=) — ${where}`);
    } else {
      let target = '';
      try { target = decodeURIComponent(ued); }
      catch { problems.push(`UNDECODABLE ued= — ${where}`); continue; }
      if (!/^https:\/\/www\.2ndswing\.com\//.test(target)) {
        problems.push(`DESTINATION IS NOT 2ndswing.com (${target.slice(0, 60)}) — ${where}`);
      }
      destinations.add(target);
    }
  }
}

if (problems.length) {
  console.error(`\n❌ ${problems.length} Awin link problem(s) — these links send readers to 2nd Swing and earn us nothing:`);
  for (const p of problems.slice(0, 25)) console.error('   ' + p);
  console.error(`   Every Awin link must carry awinmid=${MERCHANT} and awinaffid=${PUBLISHER}, and point at 2ndswing.com.\n`);
  process.exit(1);
}

console.log(`✅ Awin links: ${total} link(s) across ${pages.size} page(s), all carrying merchant ${MERCHANT} ` +
  `and publisher ${PUBLISHER}; ${destinations.size} distinct 2nd Swing destination(s).`);
