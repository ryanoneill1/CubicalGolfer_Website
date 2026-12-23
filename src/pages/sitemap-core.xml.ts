// src/pages/sitemap-core.xml.ts
// Homepage, category hubs, about, how-we-test, gear quiz, cornerstone pages.
// FIXED: hub pages now derive lastmod from the freshest article in their category
//        instead of a shared hardcoded fallback.

import type { APIRoute } from 'astro';
import { ARTICLES } from '../data/articles';
import { buildSitemapXml, lastmodFor } from '../lib/sitemap-utils';

function freshestInCategory(cat: string): string {
  const dates = (ARTICLES as any[])
    .filter(a => a.category === cat)
    .map(a => a.dateModified ?? a.datePublished)
    .filter(Boolean)
    .sort();
  return dates.pop() || '2026-04-14';
}

// A core entry that ALSO has an ARTICLES record must take its date from that
// record. /golf-ball-compression-chart/ carried a hardcoded '2026-05-22' while
// its record said '2026-07-23' — so Google was told the site's biggest page
// (12% of all impressions) was two months staler than it is, which suppresses
// recrawl. Hardcoding a date next to a record that owns one is a bug waiting
// to happen; validate-sitemap-lastmod.ts now fails the build if they diverge.
function fromRecord(slug: string, fallback: string): string {
  const rec = (ARTICLES as any[]).find(a => String(a.slug) === slug);
  return rec?.dateModified ?? rec?.datePublished ?? fallback;
}

function freshestOverall(): string {
  const dates = (ARTICLES as any[])
    .map(a => a.dateModified ?? a.datePublished)
    .filter(Boolean)
    .sort();
  return dates.pop() || '2026-04-14';
}

export const GET: APIRoute = async () => {
  // Sprint 71: the manifest is the source of truth for lastmod. The derivations
  // below (freshestOverall / freshestInCategory / fromRecord) remain as the
  // fallback, so a page missing from the manifest degrades to the old behaviour
  // rather than emitting a wrong date.
  const raw = [
    { loc: '/',                         changefreq: 'weekly',  priority: '1.0',  lastmod: freshestOverall() },
    { loc: '/best-golf-gear-2026/',     changefreq: 'weekly',  priority: '0.95', lastmod: freshestOverall() },
    { loc: '/about/',                   changefreq: 'monthly', priority: '0.7',  lastmod: '2026-03-15' },
    // Added 21 December 2026, found by validate-sitemap-coverage.ts on its very
    // first run. /about/ and /how-we-test/ were both listed; /contact/ never was,
    // which is the same hand-maintained-list gap as the two brand charts below.
    // A contact page is a trust signal search engines look for on a site that
    // reviews products, so leaving it undeclared was the wrong kind of quiet.
    { loc: '/contact/',                 changefreq: 'yearly',  priority: '0.4',  lastmod: '2026-03-15' },
    { loc: '/how-we-test/',             changefreq: 'monthly', priority: '0.7',  lastmod: '2026-03-15' },
    { loc: '/gear-reviews/',            changefreq: 'weekly',  priority: '0.9',  lastmod: freshestInCategory('gear-reviews') },
    { loc: '/golf-tech/',               changefreq: 'weekly',  priority: '0.9',  lastmod: freshestInCategory('golf-tech') },
    { loc: '/golf-accessories/',        changefreq: 'weekly',  priority: '0.9',  lastmod: freshestInCategory('golf-accessories') },
    { loc: '/golf-apparel/',           changefreq: 'weekly',  priority: '0.8',  lastmod: freshestInCategory('golf-accessories') },
    { loc: '/golf-lifestyle/',          changefreq: 'weekly',  priority: '0.8',  lastmod: freshestInCategory('golf-lifestyle') },
    { loc: '/improve-your-golf-game/',  changefreq: 'weekly',  priority: '0.9',  lastmod: freshestInCategory('improve-game') },
    // /office-hacks/ removed from sitemap — noindexed (off-topic for golf gear authority)
    { loc: '/gear-quiz/',               changefreq: 'monthly', priority: '0.8',  lastmod: '2026-04-14' },
    { loc: '/compare/',                 changefreq: 'weekly',  priority: '0.8',  lastmod: freshestOverall() },
    { loc: '/golf-simulator-complete-guide/', changefreq: 'weekly',  priority: '0.95', lastmod: freshestInCategory('golf-tech') },
    { loc: '/launch-monitor-buying-guide/',   changefreq: 'weekly',  priority: '0.95', lastmod: freshestInCategory('golf-tech') },
    { loc: '/golf-ball-complete-guide/',       changefreq: 'weekly',  priority: '0.95', lastmod: freshestInCategory('gear-reviews') },
    { loc: '/tools/',                          changefreq: 'monthly', priority: '0.8',  lastmod: '2026-05-17' },
    { loc: '/golf-simulator-cost-calculator/', changefreq: 'monthly', priority: '0.85', lastmod: '2026-05-17' },
    { loc: '/golf-club-distance-chart/',       changefreq: 'monthly', priority: '0.85', lastmod: '2026-05-17' },
    { loc: '/callaway-golf-ball-compression-chart/', changefreq: 'monthly', priority: '0.80', lastmod: '2026-09-03' },
    { loc: '/titleist-golf-ball-compression-chart/', changefreq: 'monthly', priority: '0.80', lastmod: '2026-09-03' },
    { loc: '/taylormade-golf-ball-compression-chart/', changefreq: 'monthly', priority: '0.80', lastmod: '2026-09-03' },
    { loc: '/srixon-golf-ball-compression-chart/', changefreq: 'monthly', priority: '0.80', lastmod: '2026-09-03' },
    { loc: '/bridgestone-golf-ball-compression-chart/', changefreq: 'monthly', priority: '0.80', lastmod: '2026-09-03' },
    { loc: '/vice-golf-ball-compression-chart/', changefreq: 'monthly', priority: '0.80', lastmod: '2026-10-25' },
    // Added 21 December 2026. These two were built and live for months but
    // declared in NO sitemap. sitemap-articles excludes any slug that has a
    // standalone src/pages file, on the correct assumption that core owns it —
    // but core's list is hand-maintained and nobody added them, so they fell
    // through the gap between an automatic exclusion and a manual inclusion.
    // Bing found them by crawl anyway (Maxfli was serving impressions); that
    // was luck, not design. validate-sitemap-coverage.ts closes the gap.
    { loc: '/maxfli-golf-ball-compression-chart/', changefreq: 'monthly', priority: '0.80', lastmod: '2026-10-25' },
    { loc: '/wilson-golf-ball-compression-chart/', changefreq: 'monthly', priority: '0.80', lastmod: '2026-10-25' },
    { loc: '/golf-equipment-budget-planner/',  changefreq: 'monthly', priority: '0.85', lastmod: '2026-05-17' },
    { loc: '/golf-handicap-calculator/',  changefreq: 'monthly', priority: '0.85', lastmod: '2026-05-22' },
    { loc: '/golf-swing-speed-chart/',       changefreq: 'monthly', priority: '0.85', lastmod: '2026-05-22' },
    { loc: '/golf-ball-compression-chart/',  changefreq: 'monthly', priority: '0.85', lastmod: fromRecord('/golf-ball-compression-chart/', '2026-05-22') },
    { loc: '/club-distance-calculator/',     changefreq: 'monthly', priority: '0.85', lastmod: '2026-05-22' },
    { loc: '/golf-club-length-chart/',       changefreq: 'monthly', priority: '0.85', lastmod: '2026-12-22' },
    { loc: '/golf-grip-size-chart/',         changefreq: 'monthly', priority: '0.85', lastmod: '2026-12-22' },
    { loc: '/golf-glove-size-chart/',        changefreq: 'monthly', priority: '0.85', lastmod: '2026-12-23' },
    { loc: '/titleist-surefit-chart/',       changefreq: 'monthly', priority: '0.85', lastmod: '2026-12-23' },
    { loc: '/golf-ball-finder/',             changefreq: 'monthly', priority: '0.80', lastmod: '2026-05-22' },
    { loc: '/launch-monitor-room-checker/',  changefreq: 'monthly', priority: '0.80', lastmod: '2026-05-22' },
    // Brand hubs + course hub — indexable pages that were missing from the sitemap (added 2026-07)
    { loc: '/brands/',                   changefreq: 'monthly', priority: '0.70', lastmod: freshestOverall() },
    { loc: '/brands/garmin/',            changefreq: 'monthly', priority: '0.70', lastmod: freshestInCategory('golf-tech') },
    { loc: '/brands/bushnell/',          changefreq: 'monthly', priority: '0.70', lastmod: freshestInCategory('gear-reviews') },
    { loc: '/brands/callaway/',          changefreq: 'monthly', priority: '0.70', lastmod: freshestInCategory('gear-reviews') },
    { loc: '/brands/taylormade/',        changefreq: 'monthly', priority: '0.70', lastmod: freshestInCategory('gear-reviews') },
    { loc: '/brands/titleist/',          changefreq: 'monthly', priority: '0.70', lastmod: freshestInCategory('gear-reviews') },
    { loc: '/courses/',                  changefreq: 'monthly', priority: '0.60', lastmod: '2026-05-17' },
    // Legal pages. Both are indexable and linked sitewide but were missing from
    // the sitemap (Search Console audit, 9 Oct 2026). Google finds them anyway;
    // listing them is correctness, not a ranking play.
    { loc: '/affiliate-disclosure/',     changefreq: 'yearly',  priority: '0.30', lastmod: '2026-03-15' },
    { loc: '/privacy-policy/',           changefreq: 'yearly',  priority: '0.30', lastmod: '2026-03-15' },
  ];

  const entries = raw.map(e => ({ ...e, lastmod: lastmodFor(e.loc, e.lastmod) }));

  return new Response(buildSitemapXml(entries), {
    status: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
