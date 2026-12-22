/**
 * freshness.ts — one honest "last updated" date per page.
 *
 * ── The problem this solves ────────────────────────────────────────────────
 * Two systems both claim to know when a page changed and they disagree:
 *
 *   src/data/articles.ts  dateModified   hand-held, edited by whoever remembers
 *   lastmod-manifest.json lastmod        computed from a content hash by
 *                                        `npm run lastmod`, so it is never wrong
 *
 * On 5 Oct 2026 an audit found 149 of 190 articles showing an on-page date
 * OLDER than their own sitemap entry — several by five months. The compression
 * chart, which is 37% of site traffic, told Google "modified 2026-07-23" in its
 * schema while the sitemap said 2026-09-29.
 *
 * Worse for readers than for Google: those pages print "Updated <date> — prices
 * and availability checked monthly" next to a date from April. The claim reads
 * as false when in fact the page WAS checked; only the stamp was stale.
 *
 * ── The rule ───────────────────────────────────────────────────────────────
 * Take the LATER of the two. Never earlier than the author's own stamp (they
 * may have reviewed without changing bytes), never earlier than the last real
 * content change (the hash cannot lie about that).
 *
 * Deliberately NOT applied sitewide yet — it changes a visible date on 149
 * pages and that deserves its own sprint and its own measurement window.
 */
import lastmodManifest from '../data/lastmod-manifest.json';

type Entry = string | { lastmod?: string } | undefined;

/** The later of the author's stamp and the computed content-change date. */
export function effectiveDateModified(slug: string, authored?: string): string | undefined {
  const raw = (lastmodManifest as Record<string, Entry>)[slug];
  const computed = typeof raw === 'string' ? raw : raw?.lastmod;
  if (!computed) return authored;
  if (!authored) return computed;
  return computed > authored ? computed : authored;
}

/**
 * ── The price-freshness half of the same problem ───────────────────────────
 * Added 21 December 2026, after an outside review found that every product
 * card on the site rendered the words "Prices checked today" from a HARDCODED
 * string in ProductCard.astro — no date, no condition, no check. AffiliateCTA
 * printed the same words whenever `dateChecked` was truthy, and its callers
 * passed `article.dateModified`: the date somebody last edited the ARTICLE,
 * which says nothing whatever about when a price was read.
 *
 * Measured against the registry on the day it was found: 261 products carry a
 * verifiedOn, ALL 261 were older than seven days, the median was 88 days, and
 * the oldest was 22 August. So the claim was false on 100% of products. The
 * code comment above the AffiliateCTA line stated the reason plainly —
 * "converts better than a static date".
 *
 * 120 validators missed it because every one of them checks that FIGURES agree
 * with the registry. A freshness claim is a string, so it was invisible to all
 * of them. validate-freshness-claims.ts now reads the rendered HTML instead.
 *
 * The rule here is deliberately dull: print the date we actually have, or say
 * nothing. No "recently", no "regularly", no "today" — those are claims we
 * would have to keep earning, and the whole defect came from wanting a
 * stronger word than the data supported.
 */
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/**
 * "2026-12-11" -> "11 Dec 2026". Returns null when there is no verified date,
 * so callers render nothing rather than implying a check that never happened.
 */
export function priceCheckedLabel(verifiedOn?: string): string | null {
  if (!verifiedOn) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(verifiedOn.trim());
  if (!m) return null;
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return null;
  return `${Number(m[3])} ${month} ${m[1]}`;
}
