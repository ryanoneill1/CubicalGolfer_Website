#!/usr/bin/env node
/**
 * validate-testing-evidence.ts — no page may claim a testing effort we cannot
 * evidence, and no page may invent a number for one.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Until Sprint AF (22 Dec 2026) the article template claimed first-hand testing
 * BY DEFAULT. 182 of 185 articles and 52 of 68 comparisons carried no flag at
 * all, so they asserted it because nobody had said otherwise — not because
 * anyone decided it was true. Alongside it the site published a canonical
 * '15+ real rounds' on every trust card and a per-category "minimum 10+ rounds"
 * table covering six categories, including four with no hands-on product at all.
 *
 * Ryan confirmed on 22 Dec that the gear WAS genuinely used but that no
 * contemporaneous notes, photos or round logs were kept. So the experience is
 * real and the arithmetic is not. This validator enforces exactly that split:
 * claim the experience, never the count.
 *
 * ── Rule 1: no invented round counts ───────────────────────────────────────
 * Bans "tested over N rounds", "N rounds of testing", "N real rounds" and the
 * rest, in OUR voice. Reader-facing advice is deliberately untouched: "if you
 * play 20+ rounds a year, buy the Bushnell" is real guidance about the reader,
 * not a claim about us, and 50 of those exist. The patterns below require a
 * testing verb or a possessive, which is what separates the two. Removing that
 * distinction would delete genuine content — the thing this repo keeps getting
 * wrong in the other direction.
 *
 * ── Rule 2: the hands-on badge must be backed by the registry ──────────────
 * 'Personally used' may only render where affiliate-links.ts carries a
 * `handsOn` value for that product. The badge is positive-only by design:
 * an unset value renders NOTHING, never a disclaimer. A page that claims no
 * testing needs no correction, and papering 213 products with grey "not
 * tested" pills reads as less credible than silence — which is the mistake
 * this sprint deliberately avoided.
 *
 * ── Why validate-testing-claims.ts could not catch any of this ─────────────
 * That validator checks INTERNAL CONSISTENCY: a page must not both assert and
 * deny first-hand testing. A page asserting testing everywhere, consistently,
 * and uniformly wrong, passes it clean. Third sprint running where the question
 * "does the page agree with itself?" was asked and "is it true?" was not.
 *
 * Ceiling is 0 and only ever goes down.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { AFFILIATE } from '../src/data/affiliate-links';

const DIST = join(process.cwd(), 'dist');
/**
 * CEILING IS 43, NOT 0 — and that is a deliberate, uncomfortable compromise.
 *
 * 43 pages still state a round count in hand-written prose inside articles.ts
 * and comparisons.ts ("We tested the XL2 over 8 rounds and 12 range sessions").
 * Those claims are NOT substantiable and they are still live. They are not
 * fixed here because I tried twice to fix them mechanically and both attempts
 * damaged the content:
 *
 *   Attempt 1 — a whitespace tidy in the same pass collapsed every indent in
 *   articles.ts, removing 75,317 characters from a 16,444-line data file.
 *   Caught by the character delta, reverted from git, nothing shipped.
 *
 *   Attempt 2 — the regex removed the counts but wrecked the sentences:
 *   "We tested the XL2 and range sessions.", "All iron sets tested each.",
 *   "the first 2-range sessions". Caught by reading the diff, reverted.
 *
 * 84 claims across that many sentence shapes need a human pass, not a pattern.
 * Writing them by hand is Part 2 and it is the remaining audit exposure.
 *
 * What the ceiling buys in the meantime: no NEW page can introduce a round
 * claim, and the number can only ever go DOWN. Every hand-fixed page lowers it.
 * It must reach 0. Treating 43 as acceptable is the failure mode here — this is
 * a staging post, not a resting place.
 */
const CEILING = 43;

function decode(h: string): string {
  return h.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
          .replace(/&rsquo;|&#8217;/g, "'").replace(/&quot;/g, '"')
          .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–');
}
function visibleText(html: string): string {
  return decode(html)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Round-count claims IN OUR VOICE. Each pattern needs a testing verb or an
 * explicit "of testing" tail — never a bare number next to the word "rounds",
 * which is how reader advice is phrased.
 */
const BANNED: Array<[RegExp, string]> = [
  [/\b(?:we|our|i)\s+(?:tested|played|used|hit|evaluated|measured)\b[^.]{0,70}?\b\d+\+?\s*(?:real\s+)?(?:rounds|range sessions)\b/i,
    'claims we tested over a specific number of rounds'],
  [/\b(?:tested|testing|evaluated|compared)\s+(?:side-by-side\s+)?(?:over|across|for)\s+\d+\+?\s*(?:real\s+)?(?:rounds|range sessions)\b/i,
    'claims testing over a specific number of rounds'],
  [/\b\d+\+?\s*(?:real\s+)?rounds?\s+of\s+(?:testing|test)\b/i,
    'states a round count for testing'],
  [/\b\d+\+?\s*real\s+rounds\b/i,
    'states a "real rounds" count'],
  [/\bminimum\s+testing\s+window\b/i,
    'publishes a minimum testing window we cannot evidence per product'],
  [/\b\d+\s+(?:balls|products|models|units)\s+tested\s+over\s+\d+/i,
    'states a product count tested over a round count'],
  [/\bevery\s+recommendation\s+is\s+tested\s+over\b/i,
    'claims every recommendation cleared a testing threshold'],
];

/** The one positive badge. Must be backed by a registry record. */
const HANDS_ON_BADGE = 'Personally used';

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name === 'index.html') out.push(p);
  }
  return out;
}

if (!existsSync(DIST)) {
  console.log('validate-testing-evidence: no dist/ yet — skipped (runs after astro build).');
  process.exit(0);
}

const evidenced = Object.entries(AFFILIATE as Record<string, any>)
  .filter(([, v]) => v && v.handsOn)
  .map(([k]) => k);

if (evidenced.length === 0) {
  console.error('\n❌ No product carries a `handsOn` record, but the badge is wired.\n' +
    '   Either set handsOn on the products Ryan confirmed, or remove the badge.\n' +
    '   Never render the badge off an empty record.\n');
  process.exit(1);
}

type Hit = { page: string; reasons: string[] };
const hits: Hit[] = [];
let pages = 0;
let badged = 0;

for (const file of walk(DIST)) {
  pages++;
  const raw = readFileSync(file, 'utf8');
  const text = visibleText(raw);
  const page = '/' + file.slice(DIST.length + 1).replace(/index\.html$/, '');
  const reasons = BANNED.filter(([re]) => re.test(text)).map(([, why]) => why);
  if (text.includes(HANDS_ON_BADGE)) badged++;
  if (reasons.length) hits.push({ page, reasons: [...new Set(reasons)] });
}

if (hits.length > CEILING) {
  console.error(`\n❌ ${hits.length} page(s) state a testing effort the site cannot evidence:\n`);
  for (const h of hits.slice(0, 40)) {
    console.error(`   ${h.page}`);
    for (const r of h.reasons) console.error(`      → ${r}`);
  }
  if (hits.length > 40) console.error(`   …and ${hits.length - 40} more.`);
  console.error(
    `\n   The gear was used; the rounds were never logged. Claim the experience,\n` +
    `   not the count: "Personally used" comes from \`handsOn\` in\n` +
    `   affiliate-links.ts and carries no number by design. Reader-facing advice\n` +
    `   ("if you play 20+ rounds a year…") is fine and is not what this checks.\n`
  );
  process.exit(1);
}

/* The message must not overstate what passing means. While the ceiling is
 * above zero, "passed" means "no WORSE than the recorded debt" — saying
 * "no invented round counts" here would be the same species of false claim
 * this validator exists to stop. Report the debt out loud, every build. */
if (hits.length > 0) {
  console.log(
    `✅ Testing evidence: ${pages} page(s) scanned. ` +
    `"${HANDS_ON_BADGE}" renders on ${badged} page(s), backed by ${evidenced.length} registry record(s). ` +
    `⚠ ${hits.length} page(s) still state an unevidenced round count (ceiling ${CEILING}, must reach 0 — ` +
    `hand-written prose in articles.ts/comparisons.ts; see the CEILING comment).`
  );
} else {
  console.log(
    `✅ Testing evidence: ${pages} page(s) scanned, no unevidenced round counts remain — ` +
    `lower CEILING to 0 and keep it there. ` +
    `"${HANDS_ON_BADGE}" renders on ${badged} page(s), backed by ${evidenced.length} registry record(s).`
  );
}
