// src/lib/seo.ts
// ─────────────────────────────────────────────────────────────────────────────
// Centralised meta-tag and breadcrumb generator for every page type.
// Consumed by [...slug].astro, compare/[slug].astro, and static pages.
// ─────────────────────────────────────────────────────────────────────────────

import type { Article, Comparison, GolfCity, PageMeta } from '../data/types';
import { ARTICLES } from '../data/articles';
import { compareHref } from './sitemap-utils';

const DOMAIN           = 'https://www.cubicalgolfer.com';

// ── Google Search Console verification tag ─────────────────────────────────
// Add your GSC verification code here (found in GSC → Settings → Ownership → HTML tag).
// The BaseLayout renders this as: <meta name="google-site-verification" content={VERIFICATION_TAG} />
export const VERIFICATION_TAG = '';   // ← paste your GSC code here if needed

/**
 * Robots directives — one source of truth.
 *
 * WHY THE EXTRA DIRECTIVES
 * "index, follow" alone lets Google truncate the snippet and show only a small
 * (or no) image thumbnail. `max-image-preview:large` permits the large image
 * thumbnail that dominates a mobile result, and `max-snippet:-1` removes the
 * snippet length cap. Both are Google-documented, low-risk, and act directly on
 * click-through rate rather than on ranking.
 *
 * This site had them on 8 hub pages (/tools, /brands/*, /compare) and NOT on the
 * other 254 — including every article and comparison page, which are the ones
 * that actually earn. That inconsistency is what this constant removes.
 *
 * `max-video-preview:-1` is included for completeness; the site has no video
 * today, so it is a no-op that costs nothing and avoids a future gap.
 */
export const ROBOTS_INDEX   = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
export const ROBOTS_NOINDEX = 'noindex, follow';

const OG_IMG  = `${DOMAIN}/images/og-image.jpg`;
const SITE    = 'Cubical Golfer';
const MAX_TITLE = 60;

// ── Per-category OG images (1200×630 JPEG) ───────────────────────────────────
// Falls back to the default OG_IMG when no category-specific image exists.
// To enable: create the JPEG at public/images/og/<filename> and it auto-resolves.
const CATEGORY_OG: Record<string, string> = {
  'gear-reviews':     `${DOMAIN}/images/og/gear-reviews.jpg`,
  'golf-tech':        `${DOMAIN}/images/og/golf-tech.jpg`,
  'golf-accessories': `${DOMAIN}/images/og/golf-accessories.jpg`,
  'improve-game':     `${DOMAIN}/images/og/improve-game.jpg`,
  'golf-lifestyle':   `${DOMAIN}/images/og/golf-lifestyle.jpg`,
  'indoor-golf':      `${DOMAIN}/images/og/indoor-golf.jpg`,
};

function categoryOgImage(category?: string): string {
  if (!category) return OG_IMG;
  return CATEGORY_OG[category] ?? OG_IMG;
}

function normalizeOgImage(img?: string): string | undefined {
  if (!img) return undefined;
  if (img.startsWith('http')) return img;
  return `${DOMAIN}${img}`;
}

function smartTitle(title: string): string {
  const withSite = `${title} | ${SITE}`;
  return withSite.length <= MAX_TITLE ? withSite : title;
}

// ── Home ─────────────────────────────────────────────────────────────────────
export function homeMeta(): PageMeta {
  return {
    title:       `${ARTICLES.length}+ Golf Gear Reviews for Weekend Golfers — Cubical Golfer`,
    description: 'Rangefinders, drivers, irons, GPS watches, and golf balls tested over real rounds by a 10-hdcp weekend golfer. No paid rankings — honest picks only.',
    canonical:   `${DOMAIN}/`,
    ogImage:     OG_IMG,
    ogType:      'website',
    robots:      ROBOTS_INDEX,
    breadcrumbs: [{ label: 'Home', href: '/' }],
  };
}

// ── Article (buying-guide, tutorial, listicle, comparison, lifestyle) ─────────
export function articleMeta(article: Article): PageMeta {
  const canonical = `${DOMAIN}${article.slug}`;
  return {
    title:         article.title,
    description:   article.description,
    canonical,
    ogImage:       normalizeOgImage(article.ogImage) || categoryOgImage(article.category),
    ogType:        'article',
    robots:        ROBOTS_INDEX,
    datePublished: article.datePublished,
    dateModified:  article.dateModified,
    breadcrumbs: [
      { label: 'Home',                 href: '/' },
      { label: categoryLabel(article.category), href: `/${categorySlug(article.category)}/` },
      { label: article.titleDisplay,   href: article.slug },
    ],
  };
}

// ── Comparison page ───────────────────────────────────────────────────────────
export function comparisonMeta(c: Comparison): PageMeta {
  const canonical = `${DOMAIN}/compare/${c.slug}/`;
  return {
    title:         smartTitle(c.title),
    description:   c.description,
    canonical,
    ogImage:       categoryOgImage('gear-reviews'),
    ogType:        'article',
    robots:        ROBOTS_INDEX,
    datePublished: c.datePublished,
    dateModified:  c.dateModified,
    breadcrumbs: [
      { label: 'Home',        href: '/' },
      { label: 'Comparisons', href: '/compare/' },
      { label: c.title,       href: compareHref(c.slug) },
    ],
  };
}

// ── About / static pages ──────────────────────────────────────────────────────
export function staticMeta(opts: {
  title:       string;
  description: string;
  slug:        string;
  breadcrumb?: string;
}): PageMeta {
  return {
    title:       smartTitle(opts.title),
    description: opts.description,
    canonical:   `${DOMAIN}${opts.slug}`,
    ogImage:     OG_IMG,
    ogType:      'website',
    robots:      ROBOTS_INDEX,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: opts.breadcrumb ?? opts.title, href: opts.slug },
    ],
  };
}

// ── City / golf courses page ─────────────────────────────────────────────────
export function cityMeta(city: GolfCity): PageMeta {
  const title       = `Best Golf Courses in ${city.city}, ${city.state} (2026 Guide)`;
  const description = `The best golf courses you can actually play in ${city.city}, ${city.state} — public, municipal and resort tee times, with green fees, ratings and booking tips for 2026.`;
  const canonical   = `${DOMAIN}/courses/${city.slug}/`;
  return {
    title,
    description,
    canonical,
    ogImage:      OG_IMG,
    ogType:       'article',
    robots:       ROBOTS_NOINDEX,
    dateModified: city.dateModified,
    breadcrumbs: [
      { label: 'Home',                       href: '/' },
      { label: 'Golf Courses by City',        href: '/courses/' },
      { label: `${city.city}, ${city.state}`, href: `/courses/${city.slug}/` },
    ],
  };
}

// ── Courses index page ────────────────────────────────────────────────────────
export function coursesMeta(): PageMeta {
  return {
    title:       'Best Golf Courses by City — Weekend Golfer Picks 2026',
    description: 'The best golf courses you can actually book in major US cities — public, municipal and resort tee times reviewed and ranked for weekend golfers.',
    canonical:   `${DOMAIN}/courses/`,
    ogImage:     OG_IMG,
    ogType:      'website',
    robots:      ROBOTS_INDEX,
    breadcrumbs: [
      { label: 'Home',                href: '/' },
      { label: 'Golf Courses by City', href: '/courses/' },
    ],
  };
}


// ── Category index pages ──────────────────────────────────────────────────────
const CATEGORY_CONFIG: Record<string, { label: string; slug: string; description: string }> = {
  'gear-reviews':     { label: 'Golf Gear Reviews', slug: 'gear-reviews',          description: 'Rangefinders, drivers, irons, and GPS watches tested by a weekend golfer who shoots 84 one day and 97 the next. No lab coats — just real rounds.' },
  'golf-tech':        { label: 'Golf Tech',          slug: 'golf-tech',             description: 'Launch monitors, swing analyzers, and golf apps reviewed by a 9-to-5 golfer. We are not scientists — we just want to know what actually helps.' },
  'golf-accessories': { label: 'Golf Accessories',   slug: 'golf-accessories',      description: 'Gloves, bags, training aids, and gifts under $50 for the golfer who spends all week at a desk and all weekend chasing birdies.' },
  'improve-game':     { label: 'Improve Your Game',  slug: 'improve-your-golf-game',description: 'Break 90, fix your slice, and stop 3-putting. Tips for weekend warriors who fix one thing on Saturday and find a new problem on Sunday.' },
  'golf-lifestyle':   { label: 'Golf Lifestyle',     slug: 'golf-lifestyle',        description: 'Fitness, travel, and time hacks for golfers with day jobs who wish every weekend was a golf weekend. We get it — we are the same.' },
};

export function categoryMeta(category: string): PageMeta {
  const cfg = CATEGORY_CONFIG[category] ?? {
    label: category,
    slug:  category,
    description: `Golf guides and reviews in the ${category} category from Cubical Golfer.`,
  };
  return {
    title:       smartTitle(`${cfg.label} — Weekend Golfer Picks 2026`),
    description: cfg.description,
    canonical:   `${DOMAIN}/${cfg.slug}/`,
    ogImage:     categoryOgImage(category),
    ogType:      'website',
    robots:      ROBOTS_INDEX,
    breadcrumbs: [
      { label: 'Home',    href: '/' },
      { label: cfg.label, href: `/${cfg.slug}/` },
    ],
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function categoryLabel(cat: string): string {
  const map: Record<string, string> = {
    'gear-reviews':    'Gear Reviews',
    'golf-tech':       'Golf Tech',
    'golf-accessories':'Golf Accessories',
    'improve-game':    'Improve Your Game',
    'golf-lifestyle':  'Golf Lifestyle',
    'indoor-golf':     'Golf Tech',
  };
  return map[cat] ?? cat;
}

function categorySlug(cat: string): string {
  const map: Record<string, string> = {
    'gear-reviews':    'gear-reviews',
    'golf-tech':       'golf-tech',
    'golf-accessories':'golf-accessories',
    'improve-game':    'improve-your-golf-game',
    'golf-lifestyle':  'golf-lifestyle',
    'indoor-golf':     'golf-tech',
  };
  return map[cat] ?? cat;
}

// ── How We Test page ──────────────────────────────────────────────────────────
export function howWeTestMeta(): PageMeta {
  return {
    title:       smartTitle('How We Test Golf Gear — Our Testing Standards'),
    description: 'Every product we recommend is independently purchased and tested over a minimum of 10 real rounds. Here is how we evaluate golf gear.',
    canonical:   `${DOMAIN}/how-we-test/`,
    ogImage:     OG_IMG,
    ogType:      'website',
    robots:      ROBOTS_INDEX,
    breadcrumbs: [
      { label: 'Home',        href: '/' },
      { label: 'How We Test', href: '/how-we-test/' },
    ],
  };
}

// ── About page meta ────────────────────────────────────────────────────────────
export function aboutMeta(): PageMeta {
  return {
    title:       smartTitle('About Cubical Golfer — Editorial Policy & Testing'),
    description: 'Who we are, how we test golf gear, and why we started Cubical Golfer. Independent reviews by real weekend golfers.',
    canonical:   `${DOMAIN}/about/`,
    ogImage:     OG_IMG,
    ogType:      'website',
    robots:      ROBOTS_INDEX,
    breadcrumbs: [
      { label: 'Home',  href: '/' },
      { label: 'About', href: '/about/' },
    ],
  };
}
