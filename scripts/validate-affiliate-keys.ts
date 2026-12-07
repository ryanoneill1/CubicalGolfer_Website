#!/usr/bin/env node
// scripts/validate-affiliate-keys.ts
// Fails the build if any article section has an affiliateKey that doesn't
// match the product brand mentioned in its h2 — and, since Sprint 240, if any
// comparison TABLE ROW has an affiliateKey that doesn't match the product its
// own `name` field names.
//
// Why the row check exists: twice now a product fix has been applied to a
// section and survived, wrong, in that section's comparison row. Sprint 238
// retargeted the hitting-mats section to the Spornia tri-turf; the row beside
// it still named, priced and linked the NET, and `validate-table-vs-registry`
// passed it because the net's price was correctly the net's price. A row that
// is internally consistent and still points at the wrong product is invisible
// to every price validator we have. Only the name-to-key relation catches it.

import { ARTICLES } from '../src/data/articles.ts';
import { AFFILIATE } from '../src/data/affiliate-links.ts';

// Brand keywords (in h2) → expected affiliateKey
// Order matters: most specific match wins, so list more specific entries first.
const BRAND_MAP: [string, string][] = [
  ['callaway paradym ai smoke max irons', 'callaway-paradym-ai-smoke-max-irons'],
  ['cleveland launcher xl2 driver',     'cleveland-launcher-xl2-driver'],
  ['taylormade sim2 max irons',         'taylormade-sim2-max-irons'],
  ['taylormade stealth hd irons',       'taylormade-stealth-hd-irons'],
  ['cleveland launcher xl halo',        'cleveland-launcher-xl-halo-irons'],
  ['srixon zx5 mk ii',                 'srixon-zx5-mk-ii'],
  ['bushnell tour v6 shift',          'bushnell-tour-v6-shift'],
  ['bushnell v6 shift',               'bushnell-tour-v6-shift'],
  ['bushnell tour v6',                'bushnell-tour-v6-shift'],
  ['bushnell pro xe',                 'bushnell-pro-xe'],
  ['bushnell ion elite',              'bushnell-ion-elite'],
  ['precision pro nx9 hd',            'precision-pro-nx9-hd'],
  ['precision pro nx9',               'precision-pro-nx9-hd'],
  ['blue tees series 3 max',          'blue-tees-series-3-max'],
  ['blue tees series 3',              'blue-tees-series-3-max'],
  ['garmin approach z82',             'garmin-approach-z82'],
  ['garmin approach s62',             'garmin-approach-s62'],
  ['garmin approach s42',             'garmin-approach-s42'],
  ['flightscope mevo gen2',          'flightscope-mevo-gen2'],
  ['flightscope mevo plus',          'flightscope-mevo-plus'],
  ['shot scope lm1',                 'shot-scope-lm1'],
  ['shot scope v5',                   'shot-scope-v5'],
  ['payntr reserve classic',        'payntr-reserve-classic-tour-shoes'],
  ['mgi e-boost',                   'mgi-e-boost-cart'],
  ['arccos air',                    'arccos-air-sensors'],
  ['speed cart x',                  'sun-mountain-speed-cart-x'],
  ['nuage mega',                    'travismathew-nuage-mega-shoes'],
  ['bombas performance quarter',    'bombas-performance-quarter-socks'],
  ['bombas',                        'bombas-performance-quarter-socks'],
  ['u.s. kids golf ul7 42',          'us-kids-ul7-42-complete-set'],
  ['us kids golf ul7',              'us-kids-ul7-42-complete-set'],
  ['ul7 42',                        'us-kids-ul7-42-complete-set'],
  ['motocaddy m7 gps',               'motocaddy-m7-gps-remote-caddy'],
  ['motocaddy m7',                   'motocaddy-m7-remote-caddy'],
  ['motocaddy qb2',                  'motocaddy-qb2-push-cart'],
  ['footjoy pro/sl',                 'footjoy-pro-sl-shoes'],
  ['nike victory pro 4',             'nike-victory-pro-4-shoes'],
  ['drive pro clone sl',             'under-armour-drive-pro-clone-sl-shoes'],
  ['drive pro clone',                'under-armour-drive-pro-clone-shoes'],
  ['blade tour si',                  'skechers-blade-tour-si-shoes'],
  ['maxfli xcw',                     'maxfli-xcw-wedge'],
  ['skechers elite vortex',         'skechers-elite-vortex'],
  ['skechers pure si',               'skechers-pure-si-shoes'],
  ['reebok nano',                    'reebok-nano-golf-shoes'],
  ['adipower 26',                    'adidas-adipower-26-shoes'],
  ['tour authentic triple diamond',  'callaway-tour-authentic-td-glove'],
  ['ping tour glove',                'ping-tour-glove'],
  ['stance athletic tab',            'stance-athletic-tab-socks'],
  ['big max blade ip 2',             'big-max-blade-ip-2-cart'],
  ['abacus bounce',                  'abacus-bounce-waterproof-hoodie'],
  ['genesonic pro',                  'mileseey-genesonic-pro-speaker'],
  ['sound stick pro',                'pinned-sound-stick-pro-speaker'],
  ['cybercart push+',                'alphard-cybercart-push-plus'],
  ['feetures elite',                 'feetures-elite-golf-max-cushion-socks'],
  ['divot board mini',               'divot-board-mini'],
  ['pxg players glove',              'pxg-players-glove'],
  ['vessel player v',                'vessel-player-v-6w-stand-bag'],
  ['clubglider meridian',            'sun-mountain-clubglider-meridian'],
  ['club traveler',                  'club-glove-club-traveler'],
  ['pioneer cart bag',               'ping-2026-pioneer-cart-bag'],
  ['m.craft osaka',                  'mizuno-mcraft-osaka-p-putter'],
  ['ultralight pro',                 'cobra-ultralight-pro-stand-bag'],
  ['chiller pro',                    'bag-boy-chiller-pro-cart-bag'],
  ['scottsdale custom',              'ping-scottsdale-custom-putter'],
  ['moonlander',                     'ping-2026-moonlander-stand-bag'],
  ['bb series custom',               'bettinardi-bb-series-custom-putter'],
  ['s2s ai-dual',                    'odyssey-s2s-ai-dual-putter'],
  ['high roller',                    'izzo-high-roller-travel-cover'],
  ['titleist gt3',                   'titleist-gt3-driver'],
  ['titleist gts3',                  'titleist-gts3-driver'],
  ['triple diamond max',             'callaway-quantum-triple-diamond-max'],
  ['triple diamond',                 'callaway-quantum-triple-diamond'],

  ['r7 quad',                        'taylormade-r7-quad-mini-driver'],
  ['quantum mini',                   'callaway-quantum-mini-spinner'],
  ['apex 26 utility',                'callaway-apex-26-utility-iron'],
  ['pro fli-hi',                     'mizuno-pro-fli-hi-utility-iron'],
  ['qi4d max lite',                  'taylormade-qi4d-max-lite-rescue'],
  ['exotics e725',                   'tour-edge-exotics-e725-driver'],
  ['titleist gt1',                   'titleist-gt1-driver'],
  ['jpx-one select',                 'mizuno-jpx-one-select-driver'],
  ['lightning max 10k',              'pxg-lightning-max-10k-driver'],
  ['titleist t150',                  'titleist-t150-black-vapor-irons'],
  ['ping i540',                      'ping-i540-irons'],
  ['ping g740',                      'ping-g740-irons'],
  ['mizuno pro m-15',                'mizuno-pro-m15-irons'],
  ['quantum max os',                 'callaway-quantum-max-os-irons'],
  ['dynapwr forged',                 'wilson-dynapwr-forged-irons'],
  ['pxg 0311xp',                     'pxg-0311xp-gen8-irons'],
  ['exotics cb',                     'tour-edge-exotics-cb-forged-irons'],
  ['scotty cameron phantom 9.2r',   'scotty-cameron-phantom-9-2r'],
  ['shot scope g6',                 'shot-scope-g6'],
  ['foresight gc3',                 'foresight-gc3'],
  // Added 16 November 2026 (Sprint 250). PlayBetter studio packages contain the
  // bare launch monitor and are named after it, so "Foresight GC3 SimStudio
  // COMPLETE" matched 'foresight gc3' and the guard expected the bare monitor's
  // key. These longer phrases take priority because BRAND_MAP matches are sorted
  // longest-first, which is the designed way to disambiguate a package from the
  // product inside it. Do NOT put these in EQUIVALENT_KEYS: a $6,995 studio
  // build and a bare monitor are different products at different prices, and
  // treating them as interchangeable is the class of bug this guard exists for.
  ['foresight gc3 simstudio',       'foresight-gc3-simstudio-complete'],
  ['garmin r50 simstudio',          'garmin-r50-simstudio-complete'],
  ['square golf simstudio',         'square-golf-simstudio-complete'],
  ['playbetter garage simstudio',   'playbetter-garage-simstudio'],
  ['playbetter simstudio complete', 'playbetter-simstudio-complete'],
  ['trackman io simstudio',         'trackman-io-simstudio'],
  ['skytrak st max',                'skytrak-st-max'],
  ['uneekor eye xo2',               'uneekor-eye-xo2'],
  // Same longest-match reasoning as the studio packages: "Net Return Pro Turf"
  // contains "net return pro", and the Jr. is a different net at a different
  // price, so both need their own phrase ahead of the bare Pro.
  ['net return pro turf',           'net-return-pro-turf'],
  ['net return jr',                 'net-return-jr-v2'],
  ['titleist pro v1x',               'titleist-pro-v1x'],
  ['titleist pro v1',                'titleist-pro-v1'],
  ['callaway chrome tour 2026',      'callaway-chrome-tour-2026'],
  ['callaway chrome tour',           'callaway-chrome-tour-2026'],
  ['callaway supersoft',             'callaway-supersoft'],
  ['srixon soft feel',               'srixon-soft-feel'],
  ['taylormade tp5x',                'taylormade-tp5x'],
  ['taylormade tp5',                 'taylormade-tp5'],
  ['odyssey white hot',              'odyssey-white-hot-og'],
  ['scotty cameron phantom x',       'scotty-cameron-phantom-x'],
  ['scotty cameron phantom',         'scotty-cameron-phantom-x'],
  ['cleveland hb soft 2',            'cleveland-hb-soft-2'],
  ['cleveland hb soft',              'cleveland-hb-soft-2'],
  ['rapsodo mlm2pro',                'rapsodo-mlm2pro'],
  ['arccos caddie sensors',          'arccos-caddie-sensors'],
  ['arccos caddie',                  'arccos-caddie-sensors'],
  ['taylormade qi35',                'taylormade-qi35-max'],
  ['callaway paradym ai smoke max irons', 'callaway-paradym-ai-smoke-max-irons'],
  ['callaway paradym ai smoke max iron', 'callaway-paradym-ai-smoke-max-irons'],
  // Sprint H: Callaway's iron line is Standard / HL / MAX Fast — there is no
  // 'Ai Smoke MAX' iron. Reader-facing copy now says 'Ai Smoke Irons', so these
  // two entries must sit ABOVE the bare 'callaway paradym ai smoke' line, which
  // maps to the DRIVER key.
  ['callaway paradym ai smoke irons', 'callaway-paradym-ai-smoke-max-irons'],
  ['callaway paradym ai smoke iron', 'callaway-paradym-ai-smoke-max-irons'],
  ['callaway paradym ai smoke max', 'callaway-paradym-ai-smoke-max'],
  ['callaway paradym ai smoke',      'callaway-paradym-ai-smoke-max'],
  ['cobra aerojet max irons',          'cobra-aerojet-max-irons'],
  ['cobra aerojet irons',              'cobra-aerojet-max-irons'],
  ['cobra aerojet',                    'cobra-aerojet-max'],
  ['wilson profile sgi',            'wilson-profile-sgi'],
  ['wilson profile',                'wilson-profile-sgi'],
  ['callaway strata',               'callaway-strata'],
  ['taylormade rbz',                'taylormade-rbz-lite'],
  ['ping g430 max driver',          'ping-g430-max-driver'],
  ['ping g430 irons',               'ping-g430-irons'],
  ['ping g le3',                    'ping-g-le3-irons'],
  ['wilson d9 irons',               'wilson-d9-irons'],
  ['wilson d9',                     'wilson-d9-irons'],
  ['titleist t300',                 'titleist-t300'],
  ['titleist t100',                 'titleist-t100'],
  ['sun mountain',                  'sun-mountain-25-plus'],
  ['titleist players 4',            'titleist-players-4'],
  ['callaway fairway 14',           'callaway-fairway-14'],
  ['callaway chev dry',             'callaway-chev-dry'],
  ['callaway reva',                 'callaway-reva-driver'],
  ['titleist players flex',         'titleist-players-flex'],
  // The 2-pack is its own SKU (B0CCK7PWJV, $22.97). Longest phrase wins, so this
  // must stay above the bare 'footjoy weathersof' entry below it.
  ['footjoy weathersof 2-pack',     'footjoy-weathersof-glove-2pack'],
  ['footjoy weathersof',            'footjoy-weathersof-glove'],
  ['footjoy raingrip',              'footjoy-raingrip'],
  ['callaway dawn patrol',          'callaway-dawn-patrol'],
  ['footjoy flex xp',               'footjoy-flex-xp'],
  ['ecco biom',                     'ecco-biom-c4'],
  ['skechers go golf',              'skechers-go-golf-elite-5'],
  ['nike air max 90',               'nike-air-max-90-golf'],
  ['vokey sm10',                    'vokey-sm10-52'],
  ['cleveland rtx 6',               'cleveland-rtx6-52'],
  ['callaway jaws raw',             'callaway-jaws-raw-52'],
  ['mizuno t24',                    'mizuno-t24-52'],
  ['maxfli milled',                 'maxfli-milled-52'],
  ['superspeed golf',               'superspeed-golf-set'],
  ['the stack',                     'the-stack-system'],
  ['rypstick',                      'rypstick-trainer'],
  ['orange whip',                   'orange-whip-trainer'],
  ['lag shot',                      'lag-shot-7-iron'],
  ['eyeline speed trap',            'eyeline-speed-trap'],
  ['golf pride mcc',                'golf-pride-mcc-plus4'],
  ['golf pride tour velvet',        'golf-pride-tour-velvet-cord'],
  ['lamkin crossline',              'lamkin-crossline-cord'],
  ['winn dri-tac',                  'winn-dri-tac'],
  ['superstroke zenergy tour',      'superstroke-zenergy-tour'],
  ['superstroke alignment',        'superstroke-alignment-sticks'],
  ['superstroke traxion',           'superstroke-traxion-grip'],
  ['superstroke zenergy',           'superstroke-zenergy-tour'],
  ['spornia spg tri-turf',          'spornia-spg-hitting-mat'],
  ['spornia spg',                   'spornia-spg-net'],
  ['rukket haack',                  'rukket-haack-net'],
  ['net return pro',                'net-return-pro'],
  ['sklz accelerator',              'sklz-accelerator-putting-mat'],
  ['putt-a-bout',                   'putt-a-bout-putting-green'],
  ['birdieball',                    'birdieball-putting-green'],
  ['wellputt',                      'wellputt-mat'],
  ['lab golf mezz',                 'lab-golf-mezz1-max'],
  ['lab golf df3i',                 'lab-golf-df3i'],
  ['lab golf df3',                  'lab-golf-df3'],
  ['lab golf oz',                   'lab-golf-oz1'],
  ['taylormade spider gt',           'taylormade-spider-gt'],
  ['taylormade spider 5k',          'taylormade-spider-5k-zt'],
  ['pxg allan',                     'pxg-allan-putter'],
  ['odyssey.*jailbird',             'odyssey-jailbird-zt'],
  ['odyssey tri-hot 5k',            'odyssey-tri-hot-5k'],
  ['odyssey tri-hot',               'odyssey-tri-hot-5k'],
  ['odyssey tri-beam',              'odyssey-tri-beam-arm-lock'],
  ['odyssey stroke lab',            'odyssey-stroke-lab'],
  ['odyssey two ball eleven',       'odyssey-two-ball-eleven'],
  ['odyssey two ball',              'odyssey-two-ball-eleven'],
  ['evnroll er2',                   'evnroll-er2'],
  ['ping sigma 2',                  'ping-sigma-2'],
  ['cleveland huntington beach',    'cleveland-huntington-beach'],
  ['lazrus zero',                   'lazrus-zero-torque'],
  ['spornia spg-8',                 'spornia-spg-8-xl'],
  ['vokey sm11',                    'titleist-vokey-sm11'],
  ['quantum max irons',             'callaway-quantum-max-irons'],
  ['evnroll zero z1cs',             'evnroll-z1cs'],
  ['wingman hd',                    'bushnell-wingman-hd'],
  ['approach z30',                  'garmin-approach-z30'],
  ['qi4d',                          'taylormade-qi4d-driver'],
  ['g440 max driver',               'ping-g440-max-driver-2026'],
  ['quantum max driver',            'callaway-quantum-max-driver'],
  ['theraband',                     'theraband-flexbar'],
];

// Sections with these substrings in h2 are intentionally about a different
// product than the affiliateKey (e.g. comparison sections, how-to sections).
const SKIP_SUBSTRINGS = [
  'compared to', 'compared with', 'vs.', 'vs ', 'how to',
  'what to', 'step ', 'why ', 'when to', 'the case for',
  'decision framework', 'mistakes', 'what if', 'emergency',
  'diy ', 'bounce angle', 'sole grind', 'set vs specialty',
  'maintenance schedule', 'danger zone', 'cheapest upgrade',
  'note on putter', 'wide feet', 'waterproofing',
  'who should', 'what you sacrifice', 'what you get',
  'heavy mallet', 'fundamental difference', 'forgiveness gap',
  'match your stroke', 'skill level guide', 'when to switch',
  'the verdict',
];

// Pairs of registry keys that name the SAME product under two entries. The rows
// that link them are not wrong; the REGISTRY is carrying duplicate debt, and the
// name check below would otherwise report a row for linking the wrong twin.
// Listed, not hidden — each pair is a consolidation job (cf. the Titleist
// Players 4 bag key, Sprint 234):
//   sklz-accelerator-*  — putting-mat is a Golf Galaxy search link; -pro is an
//     Amazon SEARCH link whose URL still carries a `skechers-go-golf-elite-5`
//     sprefix copy-paste artifact. Same product, neither verified to an ASIN.
//   spornia-spg-net / spornia-spg-7 — both ~$350 and both called SPG-7, but they
//     point at DIFFERENT ASINs (B07NHJSG3R vs B079P7WZPH). Rows link
//     spornia-spg-net, the one verified live at $349.99 in Sprint 237. Whether
//     B079P7WZPH is a variant or a stale duplicate needs a live check.
const EQUIVALENT_KEYS: [string, string][] = [
  ['sklz-accelerator-putting-mat', 'sklz-accelerator-pro'],
  ['spornia-spg-net', 'spornia-spg-7'],
];

// Comparison rows whose name/key disagreement is a REAL open question waiting on
// a decision from Ryan, not a bug to be silently fixed. Changing a row's link
// changes which product a reader buys, so these are held, listed here, and
// raised in the sprint report — never quietly allowlisted. Each entry must say
// what the decision is. The goal is an empty list, and it is currently empty:
// both Sprint 240 holds were decided and fixed in Sprint 241.
const ROW_HOLD: [string, string, string][] = [];

let errors = 0;
let checked = 0;
let rowsChecked = 0;
const heldRows = new Set<string>();

for (const article of ARTICLES) {
  for (const section of (article as any).sections ?? []) {
    if (!section.affiliateKey || section.affiliateKey === '') continue;
    const h2 = (section.h2 ?? '').toLowerCase();
    if (SKIP_SUBSTRINGS.some(p => h2.includes(p))) continue;

    checked++;
    // A family can have several SKUs ('spornia spg' now matches 4 products), so a short
    // phrase can no longer identify one key. Match the LONGEST phrase present in the h2 and
    // judge against that alone — checking every match would fail the specific SKUs.
    const matches = BRAND_MAP.filter(([brand]) => h2.includes(brand))
      .sort((a, b) => b[0].length - a[0].length);
    for (const [brand, expectedKey] of matches.slice(0, 1)) {
      {
        if (section.affiliateKey !== expectedKey) {
          console.error(
            `MISMATCH in ${(article as any).slug}\n` +
            `  Section h2:    "${section.h2}"\n` +
            `  Mentions:      "${brand}"\n` +
            `  Expected key:  ${expectedKey}\n` +
            `  Found key:     ${section.affiliateKey}\n`
          );
          errors++;
        }
        break; // first brand match wins
      }
    }
  }
}

// ---- comparison table rows (Sprint 240) ----
for (const article of ARTICLES) {
  const slug = (article as any).slug;
  for (const row of (article as any).comparisonTable?.rows ?? []) {
    if (!row.affiliateKey || row.affiliateKey === '') continue;
    const name = (row.name ?? '').toLowerCase();
    if (!name) continue;

    rowsChecked++;
    // Same longest-phrase-first resolution as the section check above: a family
    // can hold several SKUs, so only the most specific phrase present can name a key.
    const matches = BRAND_MAP.filter(([brand]) => name.includes(brand))
      .sort((a, b) => b[0].length - a[0].length);
    if (matches.length === 0) continue;

    const [brand, expectedKey] = matches[0];
    if (row.affiliateKey === expectedKey) continue;

    if (ROW_HOLD.some(([s, n, k]) => s === slug && n === row.name && k === row.affiliateKey)) {
      const id = `${slug}|${row.name}|${row.affiliateKey}`;
      if (!heldRows.has(id)) {
        heldRows.add(id);
        console.log(`   HELD (awaiting decision): ${slug} row "${row.name}" -> ${row.affiliateKey}`);
      }
      continue;
    }

    console.error(
      `ROW MISMATCH in ${slug}\n` +
      `  Row name:      "${row.name}"\n` +
      `  Mentions:      "${brand}"\n` +
      `  Expected key:  ${expectedKey}\n` +
      `  Found key:     ${row.affiliateKey}\n` +
      `  Row price:     ${row.price ?? '(none)'}\n`
    );
    errors++;
  }
}

// ---- row name vs the product its key actually names (Sprint 240) ----
// The BRAND_MAP check above only judges rows whose name appears in the map, so a
// row naming anything else passes unexamined — that is how a row named "Callaway
// Chrome Soft" could link callaway-chrome-tour-2026 unnoticed. This check needs no
// map: an affiliate key is a slug of its product's name, so the row's own words can
// be scored against it. A row is reported ONLY when some OTHER registry key accounts
// for every word in the row's name while the linked key does not. That relative test
// is what keeps bundle and configuration rows ("Radar + Net (basic)", "R10 Budget
// Setup") quiet: nothing matches them better, so nothing is claimed. A looser
// absolute test flagged 72 of 537 rows, almost all of them legitimate abbreviations.
const words = (s: string): string[] =>
  (s || '').toLowerCase().replace(/\+/g, ' plus ').replace(/[^a-z0-9]+/g, ' ').split(/\s+/).filter(Boolean);
const NAME_FILLER = new Set(['golf', 'the', 'a', 'an', 'and', 'with', 'for', 'set', 'mens', 'womens', 'plus']);
const KEY_WORDS: [string, Set<string>][] = Object.keys(AFFILIATE as any).map(k => [k, new Set(words(k))]);
const twin = (a: string, b: string) =>
  EQUIVALENT_KEYS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

for (const article of ARTICLES) {
  const slug = (article as any).slug;
  for (const row of (article as any).comparisonTable?.rows ?? []) {
    if (!row.affiliateKey || !row.name) continue;
    const rw = words(row.name).filter(t => !NAME_FILLER.has(t));
    if (rw.length === 0) continue;

    const linkedWords = new Set(words(row.affiliateKey));
    const linkedScore = rw.filter(t => linkedWords.has(t)).length;
    if (linkedScore === rw.length) continue; // the key already accounts for the whole name

    const rivals = KEY_WORDS
      .filter(([k]) => k !== row.affiliateKey && !twin(k, row.affiliateKey))
      .filter(([, kw]) => rw.every(t => kw.has(t)))
      .map(([k]) => k);
    if (rivals.length === 0) continue;

    if (ROW_HOLD.some(([s, n, k]) => s === slug && n === row.name && k === row.affiliateKey)) {
      const id = `${slug}|${row.name}|${row.affiliateKey}`;
      if (!heldRows.has(id)) {
        heldRows.add(id);
        console.log(`   HELD (awaiting decision): ${slug} row "${row.name}" -> ${row.affiliateKey}`);
      }
      continue;
    }

    console.error(
      `ROW NAMES A DIFFERENT PRODUCT in ${slug}\n` +
      `  Row name:      "${row.name}"  (price ${row.price ?? 'none'})\n` +
      `  Links:         ${row.affiliateKey}  — accounts for ${linkedScore}/${rw.length} of the name\n` +
      `  Fully matched: ${rivals.slice(0, 3).join(', ')}\n` +
      `  Either the row's name or its link is wrong. Check the row's price against\n` +
      `  both registry entries to see which one the row is really about.\n`
    );
    errors++;
  }
}

if (errors > 0) {
  console.error(`\n❌ ${errors} affiliate-key mismatch(es) detected. Fix in src/data/articles.ts before building.`);
  process.exit(1);
} else {
  console.log(`✅ Affiliate key validation passed for ${ARTICLES.length} articles (${checked} sections, ${rowsChecked} table rows checked, ${heldRows.size} held).`);
}
