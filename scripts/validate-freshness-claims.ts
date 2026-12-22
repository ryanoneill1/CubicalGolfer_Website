/**
 * validate-freshness-claims.ts
 *
 * A page may not claim a freshness it cannot evidence.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * On 21 December 2026 an outside reviewer found that every product card on
 * this site printed the words "Prices checked today". It came from a HARDCODED
 * string in ProductCard.astro — no date, no condition, no check of anything.
 * AffiliateCTA.astro printed the same words whenever its `dateChecked` prop was
 * truthy, and every caller passed `article.dateModified`: the day somebody last
 * edited the ARTICLE, which says nothing about when a price was read. A third
 * copy sat in compare/[slug].astro, four times over, across all 68 comparison
 * pages. The compression chart promised "prices and availability checked
 * monthly" as a standing cadence.
 *
 * Measured against the registry that day: 261 products carried a verifiedOn,
 * ALL 261 were more than seven days old, the median was 88 days, and the oldest
 * was 22 August. The claim was false on 100% of products. The code comment
 * above the AffiliateCTA line gave the reason outright — it "converts better
 * than a static date".
 *
 * ── Why 120 validators missed it ───────────────────────────────────────────
 * Every one of them checks that a FIGURE agrees with the registry. A freshness
 * claim is a string, so it was invisible to all of them. That is the lesson
 * worth keeping: this file checks WORDS, and it checks them in the rendered
 * HTML rather than in the source, because the lie was in a template rather than
 * in the data. A registry-only guard would have passed with the badge live.
 *
 * ── The rule ───────────────────────────────────────────────────────────────
 * No rendered page may assert that prices are current "today", or promise a
 * recurring check cadence. Stating a real date is always allowed: that is the
 * honest form and the one the components now use.
 *
 * Deliberately NOT checked: whether the dates shown are recent. A page saying
 * "Price checked 22 Aug 2026" is stale but HONEST, and the fix for staleness is
 * to re-read the price, not to hide the date. Conflating those two would push
 * us back toward the vaguer wording this guard exists to prevent.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
if (!existsSync(DIST)) {
  console.log('validate-freshness-claims: no dist — run after astro build.');
  process.exit(0);
}

/** Claims of present-moment currency. Each one is a promise we cannot keep. */
const BANNED: Array<[RegExp, string]> = [
  [/\bprices?\s+checked\s+today\b/i,          'claims prices were checked today'],
  [/\bchecked\s+today\b/i,                    'claims something was checked today'],
  [/\bverified\s+today\b/i,                   'claims something was verified today'],
  [/\bupdated\s+today\b/i,                    'claims something was updated today'],
  [/\bprices?\s+(?:are\s+)?current\b/i,       'asserts prices are current'],
  [/\bas\s+of\s+today\b/i,                    'asserts an as-of-today figure'],
  // Cadence promises: a standing commitment we would have to keep earning.
  [/\bchecked\s+(?:daily|weekly|monthly)\b/i, 'promises a recurring check cadence'],
  [/\bupdated\s+(?:daily|weekly|monthly)\b/i, 'promises a recurring update cadence'],
  [/\bprices?\s+checked\s+regularly\b/i,      'promises prices are checked regularly'],
];

/** Strip tags so a claim split across markup is still caught as prose. */
function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

const files: string[] = [];
(function walk(dir: string) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.html')) files.push(p);
  }
})(DIST);

const faults: Array<[string, string, string]> = [];
for (const f of files) {
  const text = visibleText(readFileSync(f, 'utf8'));
  for (const [re, why] of BANNED) {
    const m = re.exec(text);
    if (m) {
      const at = text.indexOf(m[0]);
      faults.push([relative(DIST, f), why, text.slice(Math.max(0, at - 50), at + m[0].length + 40).trim()]);
      break; // one fault per page is enough to fail it
    }
  }
}

if (faults.length > 0) {
  console.error(`\n❌ ${faults.length} page(s) claim a freshness they cannot evidence:\n`);
  for (const [page, why, ctx] of faults.slice(0, 25)) {
    console.error(`   /${page}`);
    console.error(`      ${why}`);
    console.error(`      …${ctx}…`);
  }
  if (faults.length > 25) console.error(`   …and ${faults.length - 25} more.`);
  console.error(
    '\n   State the date we actually have, or say nothing. The registry\'s verifiedOn\n' +
    '   is the only thing allowed to produce a price-freshness statement — pass it\n' +
    '   through priceCheckedLabel() in src/lib/freshness.ts. "Today" and any\n' +
    '   recurring cadence are claims we would have to keep earning.\n',
  );
  process.exit(1);
}

console.log(
  `✅ Freshness claims: ${files.length} page(s) scanned, none assert a currency ` +
  `or cadence the registry cannot evidence.`,
);
