/**
 * check-playbetter-prices.ts — the PlayBetter half of the weekly price check.
 *
 * WHY THIS EXISTS
 * ---------------
 * check-live-listings.ts only ever looked at Amazon. Its product filter is
 * `.filter(k => asinOf(String(L[k].url ?? '')))`, which keeps a record only if
 * its url contains an Amazon ASIN — so all 30 PlayBetter records were silently
 * outside the weekly check, forever.
 *
 * That matters more than the Amazon half, for two reasons:
 *
 *   1. PlayBetter pays 5%, Amazon pays 3%, and the PlayBetter catalogue is where
 *      the $500–$17,000 items live. A wrong price there costs a real sale.
 *   2. Amazon blocks datacentre IPs, so the Amazon checker verifies ~6% of its
 *      listings per run. PlayBetter does not block, so this one should verify
 *      close to 100% every week.
 *
 * It found two live drifts on its first manual run, 29 December 2026, both of
 * them UNDERSTATEMENTS — the damaging direction, because the reader arrives at
 * the checkout expecting to pay less than the shop is asking:
 *
 *   garmin-approach-r50   registry $4,499.99   live $4,999.99   -10.0%
 *   garmin-approach-r10   registry ~$490       live   $499.99    -2.0%
 *
 * WHERE THE PRICE COMES FROM
 * --------------------------
 * Shopify exposes every product as JSON at /products/<handle>.js. We read
 * `price_min` (cents) rather than `price`, because several PlayBetter records
 * are studio packages whose variants span a wide range — the R50 COMPLETE
 * package runs $7,494.99 to $8,494.99 — and the figure our pages quote is the
 * entry price, which is price_min.
 *
 * `compare_at_price_max` is reported alongside it but NEVER used to decide
 * drift. Per the repo's promo rule the registry carries the REGULAR price, so a
 * live sale is expected to look like a drift and must not auto-correct. The
 * report flags it as ON SALE so a human can decide whether it belongs in
 * promo-watch.ts instead.
 *
 * WHY IT WARNS AND NEVER FAILS THE BUILD
 * --------------------------------------
 * Same reasoning as the URL and listing checkers: finding something is this
 * script working, not the site breaking. It exits non-zero when it finds drift
 * so the workflow step shows amber, and site-checks.yml runs it with
 * continue-on-error so a real find never goes red.
 *
 * USAGE
 *   npx tsx scripts/check-playbetter-prices.ts
 *   npx tsx scripts/check-playbetter-prices.ts --only garmin   # substring filter
 *   DRIFT_PCT=5 npx tsx scripts/check-playbetter-prices.ts     # default 5
 *
 * TESTING NOTE, HONESTLY STATED
 * -----------------------------
 * The parse half is unit-tested below against a fixture captured from the real
 * garmin-approach-r10 response on 29 Dec 2026, and that is the half that goes
 * wrong. The FETCH half cannot be exercised where this was written — the build
 * sandbox has no outbound network — so its first real run is in GitHub Actions,
 * exactly as was true of check-live-listings.ts. Read the first report rather
 * than assuming it worked.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const REGISTRY = 'src/data/affiliate-links.ts';
const OUT_MD = 'scripts/output/playbetter-price-report.md';
const DRIFT_PCT = Number(process.env.DRIFT_PCT ?? 5);
const ONLY = (process.argv.includes('--only')
  ? process.argv[process.argv.indexOf('--only') + 1]
  : '') || '';
const DELAY_MS = Number(process.env.DELAY_MS ?? 400);

type Rec = { key: string; handle: string; registry: number | null; raw: string; verifiedOn: string };
type Row = Rec & { live: number | null; compareAt: number | null; available: boolean | null; note: string };

/** Pull `price_min` (cents) out of a Shopify /products/<handle>.js body.
 *  Exported shape kept tiny on purpose so it can be tested without a network. */
export function parseShopify(body: string): { price: number | null; compareAt: number | null; available: boolean | null } {
  const num = (re: RegExp) => {
    const m = body.match(re);
    return m ? Number(m[1]) : null;
  };
  const cents = num(/"price_min"\s*:\s*"?(\d+(?:\.\d+)?)"?/);
  const cmp = num(/"compare_at_price_max"\s*:\s*"?(\d+(?:\.\d+)?)"?/);
  // The .js endpoint gives integer cents; search/suggest gives a decimal string.
  const toDollars = (v: number | null) =>
    v === null ? null : (Number.isInteger(v) && v > 1000 ? v / 100 : v);
  const av = /"available"\s*:\s*true/.test(body) ? true
    : /"available"\s*:\s*false/.test(body) ? false : null;
  const price = toDollars(cents);
  const compareAt = toDollars(cmp);
  return { price, compareAt: compareAt && compareAt > 0 ? compareAt : null, available: av };
}

/** Registry `price` fields are human strings: '~$490', '$4,499.99', '$2,995'. */
export function parseRegistryPrice(s: string): number | null {
  const m = s.replace(/,/g, '').match(/\$\s*(\d+(?:\.\d{1,2})?)/);
  return m ? Number(m[1]) : null;
}

function readRecords(): Rec[] {
  const src = readFileSync(REGISTRY, 'utf8');
  const out: Rec[] = [];
  const re = /\n  '([a-z0-9\-.]+)':\s*\{([\s\S]*?)\n  \},/g;
  for (const m of src.matchAll(re)) {
    const [, key, body] = m;
    if (!/program:\s*'playbetter'/.test(body)) continue;
    const url = (body.match(/url:\s*'([^']+)'/) ?? [])[1] ?? '';
    const handle = url.includes('/products/')
      ? url.split('/products/')[1].split('?')[0].replace(/\/$/, '')
      : '';
    if (!handle) continue;
    const priceRaw = (body.match(/price:\s*'([^']*)'/) ?? [])[1] ?? '';
    const verifiedOn = (body.match(/verifiedOn:\s*'([^']+)'/) ?? [])[1] ?? 'never';
    out.push({ key, handle, registry: parseRegistryPrice(priceRaw), raw: priceRaw, verifiedOn });
  }
  return out;
}

async function fetchPrice(handle: string) {
  const url = `https://www.playbetter.com/products/${handle}.js`;
  const res = await fetch(url, {
    headers: { 'user-agent': 'cubicalgolfer-price-check/1.0 (+https://www.cubicalgolfer.com)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseShopify(await res.text());
}

async function main() {
  const recs = readRecords().filter(r => !ONLY || r.key.includes(ONLY));
  if (!recs.length) {
    console.error('\n❌ PlayBetter check: parsed 0 records. Has affiliate-links.ts changed shape?\n');
    process.exit(1);
  }
  console.log(`PlayBetter price check — ${recs.length} record(s), drift threshold ${DRIFT_PCT}%\n`);

  const rows: Row[] = [];
  for (const r of recs) {
    try {
      const { price, compareAt, available } = await fetchPrice(r.handle);
      let note = '';
      if (price === null) note = 'no price in response';
      else if (r.registry === null) note = 'registry price is not a readable figure';
      else {
        const pct = ((price - r.registry) / r.registry) * 100;
        if (Math.abs(pct) >= DRIFT_PCT) {
          note = `DRIFT ${pct > 0 ? '+' : ''}${pct.toFixed(1)}% — registry ${r.raw}, live $${price.toFixed(2)}`;
          if (compareAt && compareAt > price) note += ` (ON SALE from $${compareAt.toFixed(2)} — may belong in promo-watch.ts, do NOT just overwrite)`;
        }
      }
      if (available === false) note = note ? `${note}; OUT OF STOCK` : 'OUT OF STOCK';
      rows.push({ ...r, live: price, compareAt, available, note });
      console.log(`  ${note ? '⚠' : '✓'} ${r.key.padEnd(34)} registry ${r.raw.padEnd(12)} live ${price === null ? '—' : '$' + price.toFixed(2)}`);
    } catch (e) {
      rows.push({ ...r, live: null, compareAt: null, available: null, note: `could not check — ${(e as Error).message}` });
      console.log(`  ? ${r.key.padEnd(34)} could not check — ${(e as Error).message}`);
    }
    await new Promise(res => setTimeout(res, DELAY_MS));
  }

  const flagged = rows.filter(r => r.note && !r.note.startsWith('could not check'));
  const unchecked = rows.filter(r => r.note.startsWith('could not check'));

  const md: string[] = [];
  md.push(`# PlayBetter price check — ${new Date().toISOString().slice(0, 10)}`);
  md.push('');
  md.push(`${rows.length - unchecked.length} of ${rows.length} record(s) verified. Drift threshold ${DRIFT_PCT}%.`);
  md.push('');
  md.push('PlayBetter pays 5% and holds the high-ticket catalogue, so a wrong figure');
  md.push('here costs more than a wrong figure on an Amazon ball listing.');
  md.push('');
  if (flagged.length) {
    md.push('## Needs attention');
    md.push('');
    md.push('| Product | Registry | Live | Last verified | Note |');
    md.push('|---|---|---|---|---|');
    for (const r of flagged)
      md.push(`| \`${r.key}\` | ${r.raw || '—'} | ${r.live === null ? '—' : '$' + r.live.toFixed(2)} | ${r.verifiedOn} | ${r.note} |`);
    md.push('');
    md.push('A sale is NOT a drift to overwrite. The registry carries the regular price');
    md.push('by design; record the sale in `src/data/promo-watch.ts` instead.');
  } else {
    md.push('No drift beyond threshold, and nothing out of stock.');
  }
  if (unchecked.length) {
    md.push('');
    md.push('## Could not check');
    md.push('');
    for (const r of unchecked) md.push(`- \`${r.key}\` — ${r.note}`);
  }
  mkdirSync('scripts/output', { recursive: true });
  writeFileSync(OUT_MD, md.join('\n') + '\n');

  console.log(`\n${flagged.length} flagged, ${unchecked.length} unchecked. Report: ${OUT_MD}`);
  if (flagged.length) process.exit(1);
}

/* --- parse tests, run with --selftest; no network needed --------------- */
if (process.argv.includes('--selftest')) {
  const fixture = '{"id":1,"price":49999,"price_min":49999,"price_max":54999,"available":true,"compare_at_price_max":0}';
  const a = parseShopify(fixture);
  const checks: [string, boolean][] = [
    ['R10 fixture reads $499.99 from price_min', a.price === 499.99],
    ['R10 fixture reports no compare-at', a.compareAt === null],
    ['R10 fixture reports available', a.available === true],
    ['decimal-string form parses', parseShopify('{"price_min":"4999.99","compare_at_price_max":"0"}').price === 4999.99],
    ['sale form keeps compare-at', parseShopify('{"price_min":"4399.99","compare_at_price_max":"4999.99"}').compareAt === 4999.99],
    ['registry ~$490 parses', parseRegistryPrice('~$490') === 490],
    ['registry $4,499.99 parses', parseRegistryPrice('$4,499.99') === 4499.99],
    ['registry $2,995 parses', parseRegistryPrice('$2,995') === 2995],
    ['registry junk returns null', parseRegistryPrice('see page') === null],
  ];
  let bad = 0;
  for (const [name, ok] of checks) { console.log(`${ok ? '✓' : '✗'} ${name}`); if (!ok) bad++; }
  console.log(bad ? `\n${bad} parse test(s) FAILED` : '\nAll parse tests passed.');
  process.exit(bad ? 1 : 0);
}

main();
