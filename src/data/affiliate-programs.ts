// src/data/affiliate-programs.ts
// ─────────────────────────────────────────────────────────────────────────────
// Central registry of the affiliate programs CubicalGolfer routes product links
// to. Every entry in affiliate-links.ts references one of these via its
// `program` field. This is the single place to manage rates, cookie windows, and
// — most importantly — the tracking IDs that make a link actually PAY.
//
// LIVE vs PENDING:
//   • `trackingParam` non-empty  → the account is approved and links are tracked.
//   • `trackingParam === ''`     → NOT yet approved. The build-time guard in
//     scripts/check-affiliate-links.ts throws if any product is assigned to such
//     a program, so a link can never ship untracked and unpaid.
//
// After an application is approved, paste the real ID into `trackingParam` for
// that program (and confirm commissionPct / cookieDays). See docs/affiliate-programs.md.
//
// RATES ARE NOT ALL EQUALLY TRUE (Sprint 290). Every program now carries
// `rateConfidence`, `rateSource` and `caveats`. Read them before quoting any
// revenue figure. As at 28 December 2026 four of eight rates are
// merchant-published (amazon, carlsplace, shopindoorgolf, 2ndswing); Golf Galaxy — 88
// products, a quarter of the catalogue — rests on a sub-network listing whose
// peers disagree with it by 5x.
//
// And the `caveats` matter MORE than the headline rate. Carl's Place and Shop
// Indoor Golf both pay on new or first-time customers only, which cuts realised
// revenue by more than any rate difference between programs. Neither restriction
// was recorded anywhere before this sprint, and both were missing from the
// revenue model this file was used to build.
// ─────────────────────────────────────────────────────────────────────────────

export type ProgramKey =
  | 'amazon'
  | 'carlsplace'
  | 'shopindoorgolf'
  | 'golfgalaxy'
  | '2ndswing'
  | 'bushnell'
  | 'playbetter'
  | 'vice'
  | 'direct';

export interface AffiliateProgram {
  name: string;          // Display name shown on buttons, e.g. "Carl's Place"
  commissionPct: number; // Headline commission rate (%)
  cookieDays: number;    // Attribution / cookie window in days
  baseUrl: string;       // Retailer base URL used by buildUrl()
  trackingParam: string; // Affiliate ID appended by buildUrl(). '' = not yet approved (guard blocks use)
  signupUrl: string;     // Where to apply for / manage the program
  network: string;       // Affiliate network the program runs on

  /* ── How much do we actually trust the two numbers above? ──────────────────
   * Added Sprint 290. Before this, all eight programs stated a rate and a
   * cookie window with identical authority, and four of them were wrong or
   * unknowable. A revenue estimate built on "Golf Galaxy pays 8%" reads exactly
   * like one built on "Amazon pays 3%", but only the second is a published fact
   * — so the confidence has to live next to the figure, not in a research note
   * that gets quoted from memory until it drifts.
   *
   *   'published'   — stated by the merchant or network itself. Trust it.
   *   'unconfirmed' — a sub-network or directory listing only, or sources
   *                   disagree. Usable for ranking work, never for a revenue
   *                   claim without the caveat attached.
   *   'unknown'     — no figure found. The number present is a placeholder.
   */
  rateConfidence?: 'published' | 'unconfirmed' | 'unknown';
  rateSource?: string;   // Where the figure came from, so nobody re-researches it
  caveats?: string[];    // Terms that change REALISED revenue — new-customer-only
                         // rules, SKU whitelists, excluded categories. These move
                         // the effective rate far more than the headline does.
}

export const PROGRAMS: Record<ProgramKey, AffiliateProgram> = {
  // ── NOT AN AFFILIATE PROGRAM ───────────────────────────────────────────────
  // 'direct' is the deliberate absence of monetisation. It exists for products
  // that have no retail SKU to sell — currently the three phone apps on
  // /best-golf-apps/, which were shipping "Check Price at Amazon" buttons that
  // led to generic accessory searches. An empty trackingParam here is CORRECT,
  // not a pending approval, so check-affiliate-links.ts exempts this one key
  // from the untracked-link guard. Use it only when there is genuinely nothing
  // to earn — never as a shortcut around wiring up a real program.
  direct: {
    name: 'Official site',
    commissionPct: 0,
    cookieDays: 0,
    baseUrl: '',
    trackingParam: '',
    signupUrl: '',
    network: 'none — unmonetised by design',
  },
  // ── LIVE — accounts approved, tracking active ──────────────────────────────
  amazon: {
    name: 'Amazon',
    commissionPct: 3,
    cookieDays: 1, // 24-hour cookie
    rateConfidence: 'published',
    rateSource: "Amazon's own Standard Commission Income Statement, read 28 Nov 2026: Sports & Outdoors = 3.00%",
    caveats: [
      '"All Other Categories" pays 4%. Launch-monitor electronics MAY be classified there rather than under Sports — a free 33% uplift on our highest-value Amazon items if so. Visible in the Associates earnings report by category; Ryan can check, Claude cannot.',
      'The 24-hour window is the shortest in our stack and it lands hardest on exactly the products worth most: a $2,000 simulator is researched over weeks, not in an afternoon.',
    ],
    baseUrl: 'https://www.amazon.com',
    trackingParam: 'cubicalgolfer-20', // Amazon Associates tag (live)
    signupUrl: 'https://affiliate-program.amazon.com/',
    network: 'Amazon Associates',
  },
  golfgalaxy: {
    name: 'Golf Galaxy',
    // 8% / 14d is a FlexOffers SUB-NETWORK listing, not CJ's terms. Published
    // figures across sources span 1.6%-8% and 3-14 days and contradict one
    // another; golfgalaxy.com/s/affiliate-program 404s and the Dick's page
    // renders nothing without JavaScript. 88 products route here, so this is the
    // single biggest unknown in our economics. Answerable only by reading the CJ
    // publisher terms, which needs Ryan's login.
    commissionPct: 8,
    cookieDays: 14,
    rateConfidence: 'unconfirmed',
    rateSource: 'FlexOffers listing for advertiser 194380 (sub-network, updated 4 Dec 2025). No primary source exists publicly.',
    caveats: [
      'Sources disagree by 5x on the rate (1.6%-8%) and 4.6x on the window (3-14 days). Do not quote a Golf Galaxy revenue figure without saying which end of the range it assumes.',
      'Only documented exclusion is item quantity > 15. Whether clearance stock is commissionable is NOT published, and a meaningful share of our Golf Galaxy links are clearance-priced.',
    ],
    baseUrl: 'https://www.golfgalaxy.com',
    trackingParam: '101736949', // CJ publisher/PID (live — already used by 21 entries)
    signupUrl: 'https://www.cj.com/',
    network: 'CJ Affiliate',
  },
  playbetter: {
    name: 'PlayBetter',
    // 5% CONFIRMED from playbetter.com/pages/partners: "Entry-level partners
    // start at 5% commission on most items and, based on quality of work, allow
    // for commission upgrades up to 10%." Treat 5% as the rate and anything
    // above it as upside to be earned, not assumed.
    commissionPct: 5,
    // NOT PUBLISHED ANYWHERE. The 30 below is a placeholder kept so arithmetic
    // elsewhere does not divide by zero — it is NOT a researched figure, which
    // is why rateConfidence is 'unconfirmed' rather than 'published' despite the
    // rate itself being solid.
    cookieDays: 30,
    baseUrl: 'https://www.playbetter.com',
    trackingParam: '2301:1333883', // live ghref value used in existing links
    signupUrl: 'https://playbetter.com/pages/partners',
    network: 'GrowthHero (Shopify affiliate app) — NOT CJ or Impact',
    rateConfidence: 'unconfirmed', // rate is published; the cookie window is not
    rateSource: 'playbetter.com/pages/partners, read 28 Nov 2026. Rate published; cookie window absent from the page and from every third-party source checked.',
    caveats: [
      'Their page says "some items, due to low margins, have reduced commissions for all partners" without naming them. On a launch-monitor-heavy site that almost certainly means the products we earn most from. 5% is an optimistic ceiling for simulator SKUs, not a floor.',
      'Commission is only valid 60 days after purchase (their return window).',
      'Network is GrowthHero, not CJ — this was recorded wrongly before Sprint 290, which matters for anyone trying to find the dashboard.',
    ],
  },
  bushnell: {
    name: 'Bushnell',
    // bushnellgolf.com/pages/affiliate-program confirms Impact as the network
    // but publishes NO rate. The 5% is a FlexOffers sub-network listing, which
    // also gives a 10-day cookie where this file says 30. Do not reuse the 6% /
    // 30-day figure that some directories cite — that is the separate Bushnell
    // HUNTING/OPTICS program, not Bushnell Golf.
    commissionPct: 5,
    cookieDays: 30,
    baseUrl: 'https://www.bushnellgolf.com',
    // Bushnell runs on Impact with PRE-GENERATED bushnell.pxf.io shortlinks that
    // are stored per-product in each entry's `url`. There is no appendable param,
    // so buildUrl() falls back to baseUrl for Bushnell. This value is a non-empty
    // sentinel meaning "approved & live" so the guard passes for existing entries.
    trackingParam: 'bushnell.pxf.io',
    signupUrl: 'https://bushnellgolf.com/pages/affiliate-program',
    network: 'Impact',
    rateConfidence: 'unconfirmed',
    rateSource: 'FlexOffers listing for advertiser 217570 (sub-network, updated 24 Feb 2025). Bushnell Golf publishes no rate; the Impact campaign page is robots-blocked.',
    caveats: [
      'The sub-network listing says 5% "when sales are on SKU golf list" — implying a commissionable-SKU whitelist whose contents are not published. The Launch Pro may or may not be on it.',
      'Cookie window conflicts: 10 days per the sub-network listing, 30 claimed elsewhere. The 30 here is the more generous assumption and may be wrong.',
    ],
  },

  // ── PENDING — paste trackingParam after approval; guard blocks use until then ─
  carlsplace: {
    name: "Carl's Place",
    // "up to 15%" is a CEILING, published in their page title and meta; the
    // actual rate is disclosed only after approval. On our economics this is
    // still the most valuable program in the stack — $1,000/month is 2-4
    // enclosure sales — so its terms deserve the most care.
    commissionPct: 15,
    cookieDays: 45, // CORRECTED Sprint 290: 30 -> 45. Stated twice on their page.
    baseUrl: 'https://www.carlofet.com', // Carl's Place storefront (impact screens, enclosures, DIY sim kits)
    trackingParam: '', // TODO: paste AvantLink affiliate ID here after approval (AvantLink merchant #29797)
    signupUrl: 'https://classic.avantlink.com/apply.php?merchant_id=29797',
    network: 'AvantLink (merchant 29797)',
    rateConfidence: 'published',
    rateSource: 'carlofet.com/become-an-affiliate, read 28 Nov 2026. "45-Day Cookie" badge plus the FAQ both state 45 days.',
    caveats: [
      'NEW CUSTOMERS ONLY — "Earn $$$ on orders from new customers you refer". A returning Carl\'s customer earns us nothing. This is a bigger haircut on the effective rate than any rate negotiation would be, and it was in neither of our earlier revenue models.',
      'Commission is on the cart amount EXCLUDING tax and shipping. On a $3,000 enclosure with freight, that gap is material.',
      '15% is the ceiling, not the standard rate. Model lower until the real rate is known.',
      '"200+ eligible SKUs" implies an eligibility list, though the FAQ elsewhere says all products. Worth confirming at approval.',
    ],
  },
  shopindoorgolf: {
    name: 'Shop Indoor Golf',
    // Published as a RANGE: 0-7.5% on CJ. The 7.5 here is the top of it, so
    // treat it as a best case — some SKUs pay nothing at all.
    commissionPct: 7.5,
    cookieDays: 30,
    baseUrl: 'https://www.shopindoorgolf.com', // launch monitors, complete simulator packages
    trackingParam: '', // TODO: paste CJ publisher/PID here after approval
    signupUrl: 'https://shopindoorgolf.com/pages/shop-indoor-golf-affiliate-program',
    network: 'CJ Affiliate',
    rateConfidence: 'published',
    rateSource: 'shopindoorgolf.com affiliate page, read 28 Nov 2026: "CJ Affiliate / Commission: 0-7.5% / 30-Day Cookie". Stated AOV $2,300.',
    caveats: [
      'FIRST-TIME CUSTOMERS ONLY — "Existing customers are not tracked". Same haircut as Carl\'s Place.',
      'The range STARTS at 0%, so some SKUs earn nothing. 7.5% is the top, not the rate.',
      'They run a second, parallel program on Affiliatly at 0-10% / 30 days and you may only join ONE. Affiliatly pays more at the top; CJ gives network-level reporting. Worth a deliberate choice at application rather than defaulting.',
    ],
  },
  '2ndswing': {
    name: '2nd Swing',
    // 5%, not 15%. Two rates exist: 15% on NEW RELEASES with a 14-day cookie,
    // and 5% on everything else with a 30-day cookie. Virtually every link we
    // run is a used-club search, which is the 5% side, so 5% is the figure the
    // revenue model should use. The old 15% here was the top of the range read
    // as the headline — the same mistake recorded against Shop Indoor Golf.
    commissionPct: 5,
    cookieDays: 30, // The 30-day window belongs to the 5% rate; new releases get 14.
    rateConfidence: 'published',
    rateSource: '2ndswing.com affiliate page, read 28 Dec 2026: 5% / 30-day cookie standard, 15% / 14-day on new releases. NOTE: their own programme terms document (updated 15 Dec 2026, read 28 Dec 2026) states no rate at all, so these figures come from the public affiliate page and not from the terms. Confirm against the rate shown in the Awin dashboard.',
    baseUrl: 'https://www.2ndswing.com',
    trackingParam: '3205622', // Awin publisher ID. Approved Dec 2026. Merchant is 95935.
    signupUrl: 'https://www.awin.com/',
    network: 'Awin',
    caveats: [
      'ANY COUPON VOIDS THE COMMISSION. Their terms: "If you as an affiliate send us traffic and a buyer uses a coupon we will not honor your affiliate sale." Not our coupon — ANY coupon, from anywhere. On a retailer that discounts often this is the single biggest haircut in the programme, and it is invisible in click data.',
      'Commission is calculated AFTER sales tax and shipping are removed, so the payable base is smaller than the order total a buyer sees.',
      'Commission is reversed on returns, including PARTIAL returns. Used clubs are a higher-return category than new.',
      'Deduplicated against five of their own channels, so a buyer who also arrives by their email or paid search may not count as ours.',
      'Our links are deliberately SEARCHES, not product listings: a used club exists in many conditions, flexes and lofts, and a single listing dies the moment that unit sells. This costs some conversion against a direct listing link and is a chosen trade.',
    ],
  },
  vice: {
    name: 'Vice Golf',
    commissionPct: 0, // TODO set rate after approval
    cookieDays: 0, // TODO set window after approval
    rateConfidence: 'unknown',
    rateSource: 'No figures yet — program not applied for.',
    baseUrl: 'https://www.vicegolf.com',
    trackingParam: '', // TODO: paste affiliate ID here after approval
    signupUrl: 'https://www.vicegolf.com/',
    network: 'TODO — confirm network on signup',
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Build a tracked outbound URL for a program + product path.
//
// This covers the common per-network conventions. Programs whose `trackingParam`
// is still '' return an UNTRACKED url (baseUrl + path); the build-time guard in
// scripts/check-affiliate-links.ts prevents any product from shipping on such a
// program, so an untracked URL can never actually reach production.
//
// Bushnell (Impact) uses pre-generated shortlinks stored directly in each entry's
// `url`, so buildUrl() is not the mechanism there — it falls back to baseUrl.
// ─────────────────────────────────────────────────────────────────────────────
export function buildUrl(program: ProgramKey, productPath: string): string {
  const p = PROGRAMS[program];
  const path = productPath.startsWith('/') ? productPath : `/${productPath}`;
  const target = `${p.baseUrl}${path}`;

  // Not set up yet → return the plain retailer URL (guard blocks entries anyway).
  if (program !== 'amazon' && p.trackingParam.trim() === '') return target;

  switch (program) {
    case 'amazon':
      // productPath is typically /dp/<ASIN>
      return `${p.baseUrl}${path}${path.includes('?') ? '&' : '?'}tag=${p.trackingParam}`;
    case 'playbetter':
      return `${p.baseUrl}${path}${path.includes('?') ? '&' : '?'}ghref=${encodeURIComponent(p.trackingParam)}`;
    case 'golfgalaxy':
    case 'shopindoorgolf':
      // CJ deep link: https://www.tkqlhce.com/click-<PID>-<AD>?url=<encoded target>
      return `https://www.tkqlhce.com/click-${p.trackingParam}?url=${encodeURIComponent(target)}`;
    case 'carlsplace':
      // AvantLink deep link (merchant 29797); pw = publisher/affiliate id
      return `https://www.avantlink.com/click.php?tt=cl&mi=29797&pw=${p.trackingParam}&url=${encodeURIComponent(target)}`;
    case '2ndswing':
      // Awin deep link. awinmid is the MERCHANT and is required — without it the
      // click has no advertiser to resolve to and the link does not work. It was
      // missing here until Dec 2026; harmless only because trackingParam was
      // empty, so the guard blocked every product from using this path.
      return `https://www.awin1.com/cread.php?awinmid=95935&awinaffid=${p.trackingParam}&ued=${encodeURIComponent(target)}`;
    case 'bushnell':
    case 'vice':
    default:
      // Impact / other: links are pre-generated per product and stored on the entry.
      return target;
  }
}
