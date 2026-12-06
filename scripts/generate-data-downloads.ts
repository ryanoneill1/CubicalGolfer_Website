#!/usr/bin/env node
/**
 * generate-data-downloads.ts — the citable versions of our two datasets.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Read live on 5 Dec 2026: the AI Overview for "srixon golf ball compression
 * chart" renders a full compression table — model, rating, cover, swing-speed
 * fit — and credits Dunlop Sports. The one for "callaway golf ball compression
 * chart" does the same and credits ballcaddie.com. The one for "average golf
 * handicap by age" states "14.0 for men and 28.8 for women", which are our
 * figures, and credits Scoring Zone. We are not cited in any of them.
 *
 * We cannot make Google cite us. What we can do is stop being the hardest
 * version to cite. A PDF is not a dataset; a CSV and a JSON file at a
 * permanent URL are. This emits both for each of our two real datasets, with
 * the per-row provenance that is the actual reason to prefer our numbers.
 *
 * ── Generated, never hand-written ──────────────────────────────────────────
 * Both files derive from the same modules the pages render from, so a download
 * cannot drift from the table above it. That is the Sprint 131 lesson: the
 * hand-written compression embed shipped TruFeel at 45 for months after the
 * table said 70.
 *
 * The handicap bands have no data module — they live in an HTML table inside
 * the article's section body — so this parses them out, exactly as
 * generate-handicap-chart-image.ts already does. If the parse returns anything
 * other than six bands the build STOPS. A silent fallback would publish a
 * dataset that no longer matches the page, which is the precise failure this
 * whole approach exists to prevent.
 *
 * ── An honest note about completeness ──────────────────────────────────────
 * 6 of the 37 balls carry no source attribution (they render "—" in the Source
 * column). The CSV and JSON reproduce that faithfully as an empty field rather
 * than inventing an attribution, and the summary printed below states the
 * split. Publishing a dataset that overstates its own sourcing would defeat
 * the purpose of publishing it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { balls } from '../src/data/balls.ts';
import { ARTICLES } from '../src/data/articles.ts';

const OUT = path.join(process.cwd(), 'public', 'data');
const DOMAIN = 'https://www.cubicalgolfer.com';
const LICENCE = 'https://creativecommons.org/licenses/by/4.0/';

/* ASCII-fold typographic punctuation for CSV ONLY.
 *
 * 6 Dec 2026: the handicap CSV shipped "20–29" with a real en-dash. The bytes
 * were valid UTF-8, but the browser rendered "20â€“29" because the response
 * carried no charset and nosniff blocked it from guessing. The header is
 * fixed separately — but Excel opening a downloaded CSV never reads headers
 * at all, so the only fix that holds everywhere is to not emit the character.
 *
 * Typographic punctuation is for the page. A data export wants ASCII. This
 * runs on every cell so a future column cannot reintroduce the problem.
 * The JSON sibling is NOT folded: JSON is defined as UTF-8 and its prose
 * reads better with real dashes and quotes. */
const asciiFold = (s: string): string => s
  .replace(/[\u2010-\u2015]/g, '-')   // hyphen, non-breaking hyphen, figure/en/em dash, horizontal bar
  .replace(/[\u2018\u2019\u201B]/g, "'") // curly single quotes
  .replace(/[\u201C\u201D\u201F]/g, '"') // curly double quotes
  .replace(/\u2026/g, '...')            // ellipsis
  .replace(/\u00A0/g, ' ');             // non-breaking space

/** RFC 4180: wrap in quotes when the value contains a comma, quote or newline. */
const csvCell = (v: unknown): string => {
  const s = asciiFold(v === undefined || v === null ? '' : String(v));
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csvRow = (cells: unknown[]) => cells.map(csvCell).join(',');

const die = (msg: string) => {
  console.error(`\n❌ generate-data-downloads: ${msg}\n`);
  process.exit(1);
};

fs.mkdirSync(OUT, { recursive: true });

/* ═══════════════════════════════════════════════════════════════════════════
   1. Golf ball compression
   ═══════════════════════════════════════════════════════════════════════════ */
const B = balls as any[];
if (!B.length) die('balls.ts is empty');

const measured  = B.filter(b => /measured/i.test(b.source || '')).length;
const published = B.filter(b => /published/i.test(b.source || '')).length;
const unsourced = B.filter(b => !b.source).length;

const BALL_COLS = [
  'name', 'brand', 'compression', 'cover', 'price_per_dozen_usd',
  'swing_speed_min_mph', 'swing_speed_max_mph', 'source', 'discontinued',
];
const ballRows = B.map(b => [
  b.name, b.brand, b.compression, b.cover, b.price,
  b.minMph, b.maxMph, b.source ?? '', b.discontinued ? 'true' : 'false',
]);

/* A comment header would break strict CSV parsers, so the provenance lives in
 * the JSON sibling and on the page. The CSV is just the data. */
fs.writeFileSync(
  path.join(OUT, 'golf-ball-compression-2026.csv'),
  [csvRow(BALL_COLS), ...ballRows.map(csvRow)].join('\n') + '\n',
);

fs.writeFileSync(
  path.join(OUT, 'golf-ball-compression-2026.json'),
  JSON.stringify({
    name: 'Golf Ball Compression Chart 2026',
    description:
      `Compression rating, cover material, price per dozen and recommended swing-speed range for ${B.length} golf balls.`,
    url: `${DOMAIN}/golf-ball-compression-chart/`,
    creator: 'Cubical Golfer',
    license: LICENCE,
    citation: `Cubical Golfer, "Golf Ball Compression Chart 2026", ${DOMAIN}/golf-ball-compression-chart/`,
    methodology:
      'There is no industry-standard compression test, so two honest sources can disagree by 20 points or more on the same ball. ' +
      'Where a manufacturer publishes a figure for a ball, that figure is used and the source field names the manufacturer. ' +
      'Where none is published — Titleist and Costco publish nothing — an independent gauge measurement of that exact ball is used ' +
      'and the source field names the lab. Figures from different scales should not be compared directly. ' +
      `Of ${B.length} balls: ${measured} independently measured, ${published} manufacturer-published, ${unsourced} carry no attribution.`,
    counts: { total: B.length, measured, published, unsourced },
    fields: BALL_COLS,
    balls: B.map(b => ({
      name: b.name, brand: b.brand, compression: b.compression, cover: b.cover,
      pricePerDozenUsd: b.price, swingSpeedMinMph: b.minMph, swingSpeedMaxMph: b.maxMph,
      source: b.source ?? null, discontinued: !!b.discontinued,
    })),
  }, null, 2) + '\n',
);

/* ═══════════════════════════════════════════════════════════════════════════
   2. Average handicap by age and gender
   ═══════════════════════════════════════════════════════════════════════════
   Same parser contract as generate-handicap-chart-image.ts. Rewording the
   table is allowed; rewording it without noticing two generators depend on it
   is not, and the build will say so. */
const article = (ARTICLES as any[]).find(a => a.slug === '/average-golf-handicap/');
if (!article) die('no article with slug /average-golf-handicap/');

const section = (article.sections ?? []).find((s: any) =>
  typeof s.body === 'string' && s.body.includes("<table class='cmp-table'>") && s.body.includes('Age Group'));
if (!section) die('could not find the age-group table section in /average-golf-handicap/');

const tbody = section.body.match(/<tbody>([\s\S]*?)<\/tbody>/);
if (!tbody) die('the age-group section has no <tbody>');

const bands = [...tbody[1].matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)]
  .map(m => ({ age: m[1].trim(), men: m[2].trim(), women: m[3].trim() }));

if (bands.length !== 6) die(`expected 6 age bands, parsed ${bands.length} — the table changed shape`);
for (const b of bands) {
  if (!/^[\d.]+$/.test(b.men) || !/^[\d.]+$/.test(b.women)) {
    die(`band "${b.age}" has non-numeric values (men="${b.men}", women="${b.women}")`);
  }
}

const HCP_COLS = ['age_group', 'men_average_handicap_index', 'women_average_handicap_index'];
fs.writeFileSync(
  path.join(OUT, 'average-golf-handicap-by-age-2026.csv'),
  [csvRow(HCP_COLS), ...bands.map(b => csvRow([b.age, b.men, b.women]))].join('\n') + '\n',
);

fs.writeFileSync(
  path.join(OUT, 'average-golf-handicap-by-age-2026.json'),
  JSON.stringify({
    name: 'Average Golf Handicap by Age and Gender',
    description:
      'Average Handicap Index across six age bands for men and women, from the USGA 2025 Golf Scorecard.',
    url: `${DOMAIN}/average-golf-handicap/`,
    creator: 'Cubical Golfer',
    license: LICENCE,
    citation: `Cubical Golfer, "Average Golf Handicap by Age and Gender", ${DOMAIN}/average-golf-handicap/`,
    primarySource: {
      publisher: 'United States Golf Association',
      title: '2025 Golf Scorecard',
      url: 'https://www.usga.org/content/usga/home-page/handicapping/world-handicap-system/2024-revision/25-golf-scorecard.html',
      note: 'The USGA publishes the overall averages and the index distribution. It does not publish an official age breakdown; '
          + 'the age bands here are compiled by Cubical Golfer from USGA handicapping statistics and are attributed as such.',
    },
    fields: HCP_COLS,
    bands: bands.map(b => ({
      ageGroup: b.age,
      menAverageHandicapIndex: parseFloat(b.men),
      womenAverageHandicapIndex: parseFloat(b.women),
    })),
  }, null, 2) + '\n',
);

/* ═══════════════════════════════════════════════════════════════════════════ */
const report = (f: string) => {
  const p = path.join(OUT, f);
  console.log(`   data/${f}  ${(fs.statSync(p).size / 1024).toFixed(1)}KB`);
};
console.log('Citable data downloads:');
['golf-ball-compression-2026.csv', 'golf-ball-compression-2026.json',
 'average-golf-handicap-by-age-2026.csv', 'average-golf-handicap-by-age-2026.json'].forEach(report);
/* Fail the build if any CSV still contains a non-ASCII byte. Added 6 Dec
   2026 after the en-dash shipped: asciiFold should make this unreachable,
   which is exactly when a check is worth having. */
for (const f of ['golf-ball-compression-2026.csv', 'average-golf-handicap-by-age-2026.csv']) {
  const body = fs.readFileSync(path.join(OUT, f), 'utf8');
  const bad = [...body].filter(ch => ch.charCodeAt(0) > 126);
  if (bad.length) {
    console.error(`\n❌ ${f} contains ${bad.length} non-ASCII character(s): ${[...new Set(bad)].join(' ')}`);
    console.error('   A CSV served without a charset renders these as mojibake, and Excel\n   mangles them even when the header is right. Extend asciiFold().\n');
    process.exit(1);
  }
}
console.log(`✅ ${B.length} balls (${measured} measured · ${published} manufacturer-published · ${unsourced} unattributed)`);
console.log('✅ Both CSVs are pure ASCII — safe in any browser, editor or spreadsheet.');
console.log(`✅ ${bands.length} age bands parsed from the live article table — cannot drift from the page.`);
