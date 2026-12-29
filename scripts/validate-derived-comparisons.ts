#!/usr/bin/env node
/**
 * validate-derived-comparisons.ts — a stated saving has to be the real saving.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Sprint C repriced the SkyTrak+ from $995 to $595 across 100 mentions and
 * recomputed 13 derived totals. Sprint I did the same for the Launch Pro at
 * $2,999 -> $2,495. Both sprints were careful, both passed every guard, and
 * both left this behind:
 *
 *   /mlm2pro-vs-skytrak-plus/  "opposite ends of the launch monitor market.
 *                               One costs about 1.7x more than the other"
 *                               …and two sentences later, "$4 cheaper".
 *   /skytrak-plus-review/      "Vs the R10: … 4.5x the price."  ($595 vs $490)
 *   /shot-scope-lm1-vs-garmin-r10/  "everything you need for $400 less."
 *                               ($199.99 vs ~$490 is $290.)
 *
 * Every price on those pages is correct. Every total is correct. What is wrong
 * is the SUBTRACTION and the RATIO — figures derived from two prices, written
 * in prose, which no guard has ever read. A reprice updates the operands and
 * leaves the result, and the result is the number the reader acts on.
 *
 * The $400 one is the sharpest lesson: it shipped in Sprint T, the sprint
 * whose entire subject was stale derived figures.
 *
 * ── The rule ───────────────────────────────────────────────────────────────
 * Where a claim states a price DIFFERENCE ("$290 less", "$100 cheaper") or a
 * price RATIO ("1.2x the price", "4x more") and exactly two registry products
 * can be attributed to it, the arithmetic must hold against their prices.
 *
 * ── What it deliberately does not flag ─────────────────────────────────────
 * Attribution is the hard half, and a guard that guesses is worse than none.
 * Where fewer or more than two products can be pinned to a claim it is
 * reported as UNCHECKED rather than passed silently — the count is printed so
 * the blind spot stays visible instead of looking like a clean bill.
 *
 * Claims about multi-year totals, subscriptions or software are skipped:
 * those compare derived totals, not purchase prices, so checking them against
 * the registry would fault correct prose. validate-arithmetic owns those.
 */
import { AFFILIATE } from '../src/data/affiliate-links';
import { ARTICLES } from '../src/data/articles';
import fs from 'fs';
import path from 'path';

/**
 * Ratchet. Opened at 15; now 13 — the twelve unambiguous faults this guard
 * found on its first run are already corrected, and the two on
 * skytrak-plus-vs-flightscope-mevo-gen2 were cleared on 20 December. These
 * thirteen are the ones that are NOT mine to fix unilaterally, each
 * classified so nobody has to re-derive it:
 *
 *   CLEARED 20 Dec — skytrak-plus-vs-flightscope-mevo-gen2 (was 2). The page
 *      named the Mevo Gen2 winner BECAUSE it was "$800 cheaper", which the
 *      registry contradicted in both direction and size. Ryan's call, taken:
 *      the verdict is now conditional on indoor-vs-outdoor use and carries no
 *      price tiebreak at all, so there is no derived figure left to drift.
 *      That is the durable fix — a verdict resting on a price needs rechecking
 *      every time either product reprices.
 *   6  cobra-aerojet-max-vs-ping-g430-max (3), bushnell-tour-v7-vs-callaway-
 *      300-pro (3) — the stated difference matches the page's OWN prices; the
 *      page prices disagree with the registry. Price drift, not arithmetic.
 *   2  bushnell-tour-v7-vs-precision-pro-nx9 — same shape, and Ryan asked on
 *      1 November that the Precision Pro NX9 HD be left alone.
 *   1  cleveland-launcher-xl2-vs-cobra-aerojet-max — "$80 less than the Cobra"
 *      with both at $299. Needs a real price check, not a recomputation.
 *   4  best-golf-simulator-projectors, comparisons 'data', srixon-q-star-tour,
 *      flightscope-mevo-gen2-vs-square-golf — attribution the guard cannot
 *      make: a third product (a BenQ, a Pro V1), a claim outside any record,
 *      or a figure correctly derived from holiday rather than list prices.
 *      These are guard limitations, not page faults.
 *
 * Only ever edit downward.
 */
// Ceiling lowered 13 -> 4 (Sprint AV, nine real drifts) then 4 -> 3 (Sprint AX). 29 Dec 2026.
// The 4 that remain are all this check MIS-PAIRING, not wrong copy. It pairs a record's
// productA/productB and subtracts, so a sentence comparing something else trips it:
//   - best-golf-simulator-projectors: "$150 more than the BenQ" is Optoma vs BenQ ($999.99-$849),
//     but the record pairs two Optomas.
//   - srixon-q-star-tour-vs-callaway-chrome-soft: "$18 more" is a premium ball, not the
//     Chrome Soft; the Chrome Soft comparison in the next clause ("$5 more") is correct.
//   - flightscope-mevo-gen2-vs-square-golf: "$449.01" is today's prices ($1,149.00-$699.99),
//     which the specs table states; the check uses registry list prices.
//   (The Ping G430 vs TaylorMade Stealth HD record was the 4th; RESOLVED 29 Dec. The Stealth HD
//    turned out to be sold out new — used stock only — so the page now picks the Ping and states
//    no dollar gap at all. Ceiling dropped 4 -> 3.)
// Do NOT raise this back up to absorb a new failure: recompute the figure instead.
const CEILING = 3;

const A = AFFILIATE as Record<string, any>;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Registry price as a number. '~$490' -> 490, '$1,234.56' -> 1234.56. */
function priceOf(key: string): number | null {
  const raw = A[key]?.price;
  if (!raw) return null;
  // A range ('$179.95-$587.95') pins nothing. Sprint J learned that one.
  if (/[-–]\s*\$/.test(String(raw))) return null;
  const m = String(raw).match(/\$\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/);
  if (!m) return null;
  return Number(m[1].replace(/,/g, ''));
}

/** Display names, longest first, for every product carrying a usable price. */
type Named = { key: string; price: number; names: string[] };
const named: Named[] = [];
for (const key of Object.keys(A)) {
  const price = priceOf(key);
  if (price === null) continue;
  const names = new Set<string>();
  if (A[key].imgAlt) {
    const alt = String(A[key].imgAlt)
      .replace(/\s+(portable\s+)?(golf\s+)?(launch\s+monitor|simulator|balls?|set|sensors?|watch)$/i, '')
      .trim();
    if (alt.length >= 6) names.add(alt);
  }
  for (const a of ARTICLES as any[])
    for (const r of (a.comparisonTable?.rows ?? []))
      if (r?.affiliateKey === key && r?.name) names.add(String(r.name).trim());
  const usable = [...names].filter(n => n.length >= 6);
  if (usable.length) named.push({ key, price, names: usable.sort((x, y) => y.length - x.length) });
}

/* Products a page is ABOUT, so a claim can be attributed even when the
 * sentence names only one of the two — the $400 fault names neither. */
const pageProducts = new Map<string, Set<string>>();
for (const a of ARTICLES as any[]) {
  const keys = new Set<string>();
  if (a.quickAnswerProduct) keys.add(a.quickAnswerProduct);
  for (const r of (a.comparisonTable?.rows ?? [])) if (r?.affiliateKey) keys.add(r.affiliateKey);
  for (const sec of (a.sections ?? [])) {
    if (sec?.affiliateKey) keys.add(sec.affiliateKey);
    for (const it of (sec?.items ?? [])) if (it?.affiliateKey) keys.add(it.affiliateKey);
  }
  pageProducts.set(a.id, keys);
}

/** Record boundaries in articles.ts, so an offset maps to the page it is on. */
function recordSpans(text: string): Array<{ id: string; from: number; to: number }> {
  const hits = [...text.matchAll(/^    id: '([^']+)',$/gm)];
  return hits.map((h, i) => ({
    id: h[1], from: h.index!,
    to: i + 1 < hits.length ? hits[i + 1].index! : text.length,
  }));
}

/* comparisons.ts needs no guessing at all: every record declares the exact two
 * products it compares, as productA and productB. Reading those turned the
 * Titleist T350 vs Ping G430 "$150 cheaper" line from a false positive — the
 * window had paired the G430 IRONS with a G430 HYBRID — into a correct pass,
 * and gives precise attribution across all 68 comparison pages, which is where
 * stated savings concentrate. */
function comparisonSpans(text: string): Array<{ id: string; from: number; to: number; pair: string[] }> {
  // Record boundary is the 2-space brace, NOT the slug line. My first version
  // keyed on /^    slug:\s+'...'/ and matched only 50 of the 68 records, so
  // eighteen records inherited the PREVIOUS record's product pair — which is
  // how a sentence comparing the Garmin R10 with the R50 came back attributed
  // to 'pro-v1-vs-tp5' and scored against two golf balls. Same record-level
  // parsing rule this repo keeps relearning: key on the structure, never on a
  // field that happens to be formatted consistently in most of the file.
  const marks = [...text.matchAll(/^  \{$/gm)].map(m => m.index!);
  const out: Array<{ id: string; from: number; to: number; pair: string[] }> = [];
  for (let i = 0; i < marks.length; i++) {
    const from = marks[i];
    const to = i + 1 < marks.length ? marks[i + 1] : text.length;
    const body = text.slice(from, to);
    const id = body.match(/slug:\s*'([^']+)'/)?.[1];
    const a = body.match(/productA:\s*'([^']+)'/)?.[1];
    const b = body.match(/productB:\s*'([^']+)'/)?.[1];
    if (!id) continue;
    out.push({ id, from, to, pair: [a, b].filter(Boolean) as string[] });
  }
  return out;
}

/* A difference or ratio about TOTALS, not purchase prices. Not ours to check. */
const DERIVED_TOTAL =
  /\b(?:year|yr|annual|subscription|membership|software|3-year|three-year|5-year|five-year|total cost|over \d+ year|per round|lesson)/i;

type Fault = {
  file: string; page: string; kind: 'difference' | 'ratio';
  said: string; actual: string; a: string; b: string; quote: string;
};
const faults: Fault[] = [];
let checked = 0, unchecked = 0, skippedTotals = 0;

function sources(): Array<{ file: string; text: string }> {
  const out = [
    { file: 'src/data/articles.ts', text: fs.readFileSync('src/data/articles.ts', 'utf8') },
    { file: 'src/data/comparisons.ts', text: fs.readFileSync('src/data/comparisons.ts', 'utf8') },
  ];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { walk(full); continue; }
      if (e.name.endsWith('.astro')) out.push({ file: full, text: fs.readFileSync(full, 'utf8') });
    }
  };
  walk('src/pages');
  return out;
}

const CLAIM = new RegExp(
  '\\$\\s*([0-9][0-9,]*(?:\\.[0-9]{2})?)\\s*(?:less|cheaper|more)\\b' +
  '|([0-9]+(?:\\.[0-9])?)\\s*x\\s*(?:the\\s+)?(?:price|cost|more|dearer)',
  'gi');

for (const { file, text } of sources()) {
  const spans = file.endsWith('articles.ts') ? recordSpans(text) : [];
  const cmps = file.endsWith('comparisons.ts') ? comparisonSpans(text) : [];
  for (const m of text.matchAll(CLAIM)) {
    const at = m.index!;
    // A comparison names its second product behind the claim far more often
    // than ahead of it, so look back further than forward.
    let lo = Math.max(0, at - 200), hi = Math.min(text.length, at + 120);
    for (const edge of ['],', '};', '},', '];']) {
      const b = text.lastIndexOf(edge, at); if (b > lo) lo = b + edge.length;
      const f = text.indexOf(edge, at); if (f >= 0 && f < hi) hi = f;
    }
    const win = text.slice(lo, hi);

    if (DERIVED_TOTAL.test(win)) { skippedTotals++; continue; }

    /* "your tempo matters 10x more than which putter you hold" is not a price
     * ratio, and the guard scored it against two putters. A multiplier is ours
     * only when money is actually in the sentence. */
    if (m[2] && !/\$|price|cost|cheap|dear|premium|expensive/i.test(win)) { unchecked++; continue; }

    const found = new Set<string>();
    for (const n of named)
      for (const nm of n.names)
        if (new RegExp(esc(nm)).test(win)) { found.add(n.key); break; }

    const span = spans.find(s => at >= s.from && at < s.to);
    const page = span?.id ?? cmps.find(c => at >= c.from && at < c.to)?.id
      ?? path.basename(path.dirname(file));

    /* Attribution, and the first draft of this guard got it wrong.
     *
     * Falling back to "every product on the page" whenever fewer than two
     * names appeared in the window produced confident nonsense: a sentence
     * comparing two DRIVERS was checked against a driver and a hybrid, and a
     * T300-vs-G430 irons claim against irons and a hybrid. Six of its first
     * 25 "faults" were the guard pairing the wrong two products.
     *
     * On a ten-product buying guide a bare "$100 less" genuinely cannot be
     * attributed — the honest answer is unchecked, not a guess. So the page
     * fallback now applies only to a true head-to-head, a page whose entire
     * product set is the two things being compared. */
    const onPage = span ? [...(pageProducts.get(span.id) ?? [])].filter(k => priceOf(k) !== null) : [];
    /* Second precision lesson. Even a tight window finds two names on a dense
     * buying guide without those being the two the sentence compares: "the
     * Callaway forgiveness for $100 less" sits beside a Callaway DRIVER and a
     * Callaway HYBRID, and the guard cheerfully picked the hybrid. Where a
     * page carries a long roster, proximity is not attribution. */
    const cmp = cmps.find(c => at >= c.from && at < c.to);
    const declared = cmp && cmp.pair.length === 2 && cmp.pair.every(k => priceOf(k) !== null)
      ? cmp.pair : null;
    const sparse = !span || onPage.length <= 4;
    let keys: string[];
    if (declared) keys = declared;                       // exact, from the record
    else if (found.size === 2 && sparse) keys = [...found];
    else if (found.size < 2 && onPage.length === 2) keys = onPage;
    else keys = [];
    if (keys.length !== 2) { unchecked++; continue; }

    const pa = priceOf(keys[0])!, pb = priceOf(keys[1])!;
    const top = Math.max(pa, pb), bot = Math.min(pa, pb);
    checked++;

    if (m[1]) {
      const said = Number(m[1].replace(/,/g, ''));
      const real = top - bot;
      // Rounding for readability is fine; $110 out on a $290 saving is not.
      const tol = Math.max(5, real * 0.08);
      /* Decisive precision rule, and the one that separates this guard's job
       * from the price guards'. A sentence reading "$595 vs $1,299 … $704
       * less" is arithmetically correct; a sentence reading "$399 vs $449 …
       * $50 less" is ALSO arithmetically correct, and if the registry says
       * $299 and $419 then what is wrong is the two prices, not the
       * subtraction. Four of this guard's first thirty faults were that shape
       * — including a Mevo figure computed correctly off a holiday price, and
       * a rangefinder Ryan asked me to leave alone back on 1 November.
       *
       * So: if any two money figures in the sentence differ by the stated
       * amount, the subtraction is sound and this is not our fault to raise.
       * validate-prose-prices owns page-vs-registry drift. */
      const onPagePrices = [...win.matchAll(/\$\s*([0-9][0-9,]*(?:\.[0-9]{2})?)/g)]
        .map(x => Number(x[1].replace(/,/g, '')));
      const selfConsistent = onPagePrices.some(x =>
        onPagePrices.some(y => Math.abs(Math.abs(x - y) - said) <= Math.max(1, said * 0.02) && x !== y));
      if (selfConsistent) { unchecked++; checked--; continue; }
      if (Math.abs(real - said) > tol)
        faults.push({
          file, page, kind: 'difference', said: '$' + m[1], actual: '$' + real.toFixed(2),
          a: `${keys[0]} $${pa}`, b: `${keys[1]} $${pb}`,
          quote: text.slice(Math.max(lo, at - 110), at + 40).replace(/\s+/g, ' ').trim(),
        });
    } else if (m[2]) {
      const said = Number(m[2]);
      const real = bot === 0 ? Infinity : top / bot;
      if (Math.abs(real - said) > 0.5)
        faults.push({
          file, page, kind: 'ratio', said: m[2] + 'x', actual: real.toFixed(2) + 'x',
          a: `${keys[0]} $${pa}`, b: `${keys[1]} $${pb}`,
          quote: text.slice(Math.max(lo, at - 110), at + 40).replace(/\s+/g, ' ').trim(),
        });
    }
  }
}

if (faults.length > CEILING) {
  console.error(`\n❌ ${faults.length} derived comparison(s) disagree with the registry (ceiling ${CEILING}):\n`);
  for (const f of faults.slice(0, 25)) {
    console.error(`   ${f.file} — ${f.page}`);
    console.error(`      says ${f.said}${f.kind === 'difference' ? ' difference' : ''}, arithmetic gives ${f.actual}`);
    console.error(`      from ${f.a} vs ${f.b}`);
    console.error(`      …${f.quote}…\n`);
  }
  console.error(`   A reprice updates the two prices and leaves the subtraction behind.`);
  console.error(`   Recompute the stated saving, or drop the figure.\n`);
  process.exit(1);
}

console.log(`✅ Derived comparisons: ${checked} stated saving(s)/ratio(s) match the registry ` +
  `(ceiling ${CEILING}); ${unchecked} not attributable to exactly two products, ` +
  `${skippedTotals} about multi-year totals (validate-arithmetic owns those).`);
