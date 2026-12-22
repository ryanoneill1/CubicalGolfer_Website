#!/usr/bin/env node
/**
 * validate-purchase-claims.ts — bans any blanket claim that we bought the gear.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Until Sprint AE (21 Dec 2026) the site asserted, in 30+ places across 13
 * files, that every product was "independently purchased", "bought with our
 * own money", with "no manufacturer loans or freebies". Ryan confirmed that
 * some units were in fact supplied by a manufacturer or retailer. The blanket
 * claim was therefore false everywhere it rendered — including the site
 * FOOTER, which put it on all 351 pages.
 *
 * Two of the site's own FAQ pages had been contradicting it for months:
 * /gear-reviews/ ("we sometimes receive loaner products for testing") and
 * /compare/ ("purchased with our own money or borrowed for testing"). So the
 * contradiction was internal and visible, and no check caught it.
 *
 * ── Why validate-testing-claims.ts could not catch it ──────────────────────
 * That validator enforces INTERNAL CONSISTENCY: a page must not both assert
 * and deny first-hand testing. A page that asserts a purchase claim
 * everywhere, consistently, and is uniformly wrong, passes it cleanly. The
 * same blind spot as the freshness badge in Sprint AC, one level up: the
 * question "is this sentence true?" was never asked, only "does the page
 * agree with itself?".
 *
 * ── What it checks ─────────────────────────────────────────────────────────
 * Rendered dist/ HTML, not source. In Sprint AC the component fix looked
 * complete until the rendered sweep found four more hardcoded copies, and in
 * this sprint the rendered sweep found the footer. Source greps keep missing
 * things; rendered output cannot.
 *
 * HTML ENTITIES ARE DECODED FIRST. The footer claim survived three separate
 * manual greps in this sprint because it reads "independently purchased &amp;
 * tested" — an ampersand where the greps looked for "and". Matching raw HTML
 * would reproduce exactly the miss this validator exists to prevent.
 *
 * ── What it deliberately does NOT check ────────────────────────────────────
 * Per-product purchase claims. "Independently purchased from Vice Golf" on a
 * single product may be perfectly true, and the `acquisition` field in
 * affiliate-links.ts exists to record exactly that. Only the BLANKET claim —
 * every / all / each product, or an unqualified site-wide assertion — is
 * banned, because that is the shape that cannot be true while any unit was
 * supplied. Hedged claims pass on purpose: /about/ says "Almost everything
 * here I bought with money I could have spent on greens fees", which is
 * honest and stays.
 *
 * Ceiling is 0 and only ever goes down.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(process.cwd(), 'dist');
const CEILING = 0;

/** Decode the entities that let a claim hide from a plain grep. */
function decode(html: string): string {
  return html
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;|&#8217;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–');
}

/** Visible reader-facing text only: no scripts, styles, comments or tags. */
function visibleText(html: string): string {
  return decode(html)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Each pattern describes a BLANKET purchase claim. The quantifier is part of
 * the pattern wherever one is needed — that is what separates a false
 * site-wide claim from a true single-product one.
 */
const BANNED: Array<[RegExp, string]> = [
  // Site-wide / collection-wide purchase assertions
  [/\b(?:every|all|each)\s+(?:\w+\s+){0,3}?(?:product|ball|unit|item)s?\s+(?:\w+\s+){0,4}?independently purchased\b/i,
    'claims every product was independently purchased'],
  [/\bproducts? we rank are independently purchased\b/i,
    'claims site-wide that ranked products are purchased'],
  [/\ball gear independently purchased\b/i,
    'claims all gear was independently purchased'],
  [/\b(?:100|one hundred)\s*%\s*independently purchased\b/i,
    'claims 100% of gear was independently purchased'],
  [/\bwe buy every product ourselves\b/i,
    'claims every product is bought by us'],
  [/\b(?:every|all|each)\s+(?:\w+\s+){0,3}?(?:product|ball|unit|item)s?\s+(?:\w+\s+){0,4}?bought with our own money\b/i,
    'claims every product was bought with our own money'],

  // Denials of the loaner arrangement Ryan confirmed exists
  [/\bno manufacturer loans?\b/i,            'denies manufacturer loans'],
  [/\bno manufacturer freebies\b/i,          'denies manufacturer freebies'],
  [/\bno manufacturer samples\b/i,           'denies manufacturer samples'],
  [/\bno loaner units\b/i,                   'denies loaner units'],
  [/\bnever loaned by manufacturers\b/i,     'denies that anything was loaned'],
  [/\bno press samples\b/i,                  'denies press samples'],
  [/\bwe do not accept manufacturer loans\b/i, 'denies accepting manufacturer loans'],
  [/\bon (?:his|her|our|my) own dime\b/i,    'claims the gear was self-funded throughout'],
];

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name === 'index.html') out.push(p);
  }
  return out;
}

if (!existsSync(DIST)) {
  console.log('validate-purchase-claims: no dist/ yet — skipped (runs after astro build).');
  process.exit(0);
}

type Hit = { page: string; reasons: string[] };
const hits: Hit[] = [];
let pages = 0;

for (const file of walk(DIST)) {
  pages++;
  const text = visibleText(readFileSync(file, 'utf8'));
  const page = '/' + file.slice(DIST.length + 1).replace(/index\.html$/, '');
  const reasons = BANNED.filter(([re]) => re.test(text)).map(([, why]) => why);
  if (reasons.length) hits.push({ page, reasons: [...new Set(reasons)] });
}

if (hits.length > CEILING) {
  console.error(`\n❌ ${hits.length} page(s) make a purchase claim the site cannot stand behind:\n`);
  for (const h of hits.slice(0, 40)) {
    console.error(`   ${h.page}`);
    for (const r of h.reasons) console.error(`      → ${r}`);
  }
  if (hits.length > 40) console.error(`   …and ${hits.length - 40} more.`);
  console.error(
    `\n   Some units were supplied by a manufacturer or retailer, so a blanket\n` +
    `   purchase claim is false wherever it renders. Record a single product's\n` +
    `   provenance with \`acquisition\` in affiliate-links.ts and say it on that\n` +
    `   product; do not restore a site-wide claim. Hedged wording ("almost\n` +
    `   everything here I bought") is fine and passes.\n`
  );
  process.exit(1);
}

console.log(
  `✅ Purchase claims: ${pages} page(s) scanned, none assert a blanket purchase ` +
  `or deny the loaner arrangement.`
);
