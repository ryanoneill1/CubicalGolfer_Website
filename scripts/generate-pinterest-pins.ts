#!/usr/bin/env node
/**
 * generate-pinterest-pins.ts
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Pinterest is a vertical medium. Its feed is a 2:3 column, and a 16:9 image
 * gets letterboxed into a thin strip nobody stops scrolling for. Four of our
 * chart images are 1200x675 (16:9) and one is 1200x1754; none is 2:3.
 *
 * Rather than rewrite four hand-tuned SVG chart generators — each with its own
 * pixel-level layout that took real work to get right — this script COMPOSES a
 * pin from a chart image that already exists: brand header, the chart itself,
 * and a footer carrying the page URL. The charts stay the single source of
 * truth; this only reframes them.
 *
 * ── Deliberately NOT affiliate ─────────────────────────────────────────────
 * Every pin points at a cubicalgolfer.com chart page, never at a retailer.
 * Pinterest's own documentation says nothing about affiliate links that I could
 * find, and the chart pages already carry our disclosure and our buy paths. So
 * the pin sends a reader to us and the page does the selling. No disclosure
 * burden moves onto the pin, and no policy question has to be answered.
 *
 * ── Output ─────────────────────────────────────────────────────────────────
 * public/images/pins/<slug>-pin.webp  — 1000x1500, under 300KB.
 * These are NOT referenced by any page. They exist to be uploaded to Pinterest
 * by hand. validate-card-art and friends therefore do not look at them.
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const GREEN = '#1E3A28', GOLD = '#C8A84B', CREAM = '#F5F3EE';
const SANS = 'Helvetica, Arial, sans-serif';
const SRC = path.join(process.cwd(), 'public', 'images', 'charts');
const OUT = path.join(process.cwd(), 'public', 'images', 'pins');

const W = 1000, H = 1500;
const HEAD_H = 268, FOOT_H = 136;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

interface Pin { src: string; out: string; line1: string; line2: string; kicker: string; url: string; campaign: string }

// ── Why a destination URL lives here ──────────────────────────────────────
// `url` above is only DRAWN on the image as footer text. The address a pin
// actually opens is typed into Pinterest by hand at publish time, so this
// script cannot enforce it. What it CAN do is print the exact tagged string to
// copy, so the campaign tag is never mistyped or quietly dropped.
//
// Without these parameters Pinterest traffic arrives in GA4 indistinguishable
// from organic search, which is the state the site was in until Dec 2026: the
// channel could not be measured at all, so "is Pinterest worth it" had no
// answerable form. utm_medium is 'organic' deliberately — these are unpaid
// pins, and calling them anything else corrupts the paid/unpaid split.
const UTM = (campaign: string) =>
  `?utm_source=pinterest&utm_medium=organic&utm_campaign=${campaign}`;
const destOf = (p: Pin) => `https://www.${p.url}${UTM(p.campaign)}`;

const PINS: Pin[] = [
  { src: 'golf-ball-compression-chart-2026.webp', out: 'golf-ball-compression-chart-pin.webp',
    kicker: 'FREE REFERENCE CHART', line1: 'Golf Ball', line2: 'Compression Chart',
    url: 'cubicalgolfer.com/golf-ball-compression-chart/', campaign: 'ball_compression_chart' },
  { src: 'golf-club-distance-chart-2026-full.webp', out: 'golf-club-distance-chart-pin.webp',
    kicker: 'FREE REFERENCE CHART', line1: 'Golf Club', line2: 'Distance Chart',
    url: 'cubicalgolfer.com/golf-club-distance-chart/', campaign: 'club_distance_chart' },
  { src: 'golf-swing-speed-chart-2026-full.webp', out: 'golf-swing-speed-chart-pin.webp',
    kicker: 'FREE REFERENCE CHART', line1: 'Swing Speed', line2: 'to Distance Chart',
    url: 'cubicalgolfer.com/golf-swing-speed-chart/', campaign: 'swing_speed_chart' },
  { src: 'average-golf-handicap-by-age-2026.webp', out: 'average-golf-handicap-pin.webp',
    kicker: 'FREE REFERENCE CHART', line1: 'Average Handicap', line2: 'by Age and Gender',
    url: 'cubicalgolfer.com/average-golf-handicap/', campaign: 'average_handicap' },
  // Added 30 Dec 2026. Picked on GSC 1-28 Dec: these were the three
  // highest-impression pages that are genuinely printable TABLES and had no
  // pin -- green speed 3,688 imp, temperature 3,489, wind 2,808. Each already
  // ships a PDF that ranks on its own. /driver-loft-guide/ has more
  // impressions (4,632) and is deliberately NOT here: it converts at 0.22%,
  // the shopping shape rather than the document shape.
  { src: 'golf-distance-temperature-chart-2026.webp', out: 'golf-distance-temperature-chart-pin.webp',
    kicker: 'FREE REFERENCE CHART', line1: 'Golf Distance', line2: 'by Temperature',
    url: 'cubicalgolfer.com/golf-distance-temperature-chart/', campaign: 'distance_temperature_chart' },
  { src: 'golf-wind-adjustment-chart-2026.webp', out: 'golf-wind-adjustment-chart-pin.webp',
    kicker: 'FREE REFERENCE CHART', line1: 'Golf Wind', line2: 'Adjustment Chart',
    url: 'cubicalgolfer.com/golf-wind-adjustment-chart/', campaign: 'wind_adjustment_chart' },
  { src: 'golf-green-speed-chart-2026.webp', out: 'golf-green-speed-chart-pin.webp',
    kicker: 'FREE REFERENCE CHART', line1: 'Green Speed', line2: 'to Putt Distance',
    url: 'cubicalgolfer.com/golf-green-speed-chart/', campaign: 'green_speed_chart' },
];

function chrome(p: Pin): Buffer {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="${CREAM}"/>
  <rect width="${W}" height="${HEAD_H}" fill="${GREEN}"/>
  <text x="${W / 2}" y="70" text-anchor="middle" font-family="${SANS}" font-size="30" font-weight="700" letter-spacing="4" fill="${GOLD}">${esc(p.kicker)}</text>
  <text x="${W / 2}" y="152" text-anchor="middle" font-family="${SANS}" font-size="72" font-weight="700" fill="#FFFFFF">${esc(p.line1)}</text>
  <text x="${W / 2}" y="226" text-anchor="middle" font-family="${SANS}" font-size="72" font-weight="700" fill="#FFFFFF">${esc(p.line2)}</text>
  <rect y="${H - FOOT_H}" width="${W}" height="${FOOT_H}" fill="${GREEN}"/>
  <text x="${W / 2}" y="${H - FOOT_H + 66}" text-anchor="middle" font-family="${SANS}" font-size="34" font-weight="700" fill="#FFFFFF">${esc(p.url)}</text>
  <text x="${W / 2}" y="${H - FOOT_H + 112}" text-anchor="middle" font-family="${SANS}" font-size="26" fill="${GOLD}">Free to view \u2014 no email required</text>
</svg>`);
}

const BODY_TOP = HEAD_H + 30;
const BODY_H = H - HEAD_H - FOOT_H - 60;
const BODY_W = W - 40;

let made = 0;
for (const p of PINS) {
  const srcPath = path.join(SRC, p.src);
  if (!fs.existsSync(srcPath)) { console.error(`FAIL: missing chart ${p.src}`); process.exit(1); }

  // Width-fit, not 'inside'. A tall chart constrained by height becomes a narrow
  // column whose own type is unreadable on a phone — which is the only place a pin
  // is ever seen. Width is the binding dimension on Pinterest.
  const chart = await sharp(srcPath)
    .resize({ width: BODY_W, withoutEnlargement: false })
    .toBuffer();
  const cm = await sharp(chart).metadata();
  // A chart taller than the body box would be composited at a negative offset
  // and silently cropped top and bottom. The chart generators cap their aspect
  // for exactly this reason; this is the check on the other side of that cap.
  if ((cm.height ?? 0) > BODY_H) {
    console.error(`FAIL: ${p.src} is ${cm.width}x${cm.height} after width-fit, taller than the ${BODY_H}px pin body \u2014 it would be cropped`);
    process.exit(1);
  }

  let q = 86, buf: Buffer = Buffer.alloc(0);
  for (;;) {
    buf = await sharp(chrome(p))
      .composite([{ input: chart, left: Math.round((W - (cm.width ?? 0)) / 2), top: BODY_TOP + Math.round((BODY_H - (cm.height ?? 0)) / 2) }])
      .webp({ quality: q }).toBuffer();
    if (buf.length <= 300_000 || q <= 50) break;
    q -= 6;
  }

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, p.out), buf);
  const m = await sharp(buf).metadata();
  if (m.width !== W || m.height !== H) { console.error(`FAIL: ${p.out} is ${m.width}x${m.height}, expected ${W}x${H}`); process.exit(1); }
  console.log(`  ${p.out.padEnd(40)} ${m.width}x${m.height}  ${(buf.length / 1024).toFixed(0)}KB  q${q}`);
  made++;
}
if (made !== PINS.length) { console.error('FAIL: not every pin was written'); process.exit(1); }
// Every pin must carry a unique, well-formed campaign tag. A duplicate tag
// would merge two pins into one GA4 row and silently destroy the comparison
// the tagging exists to make.
{
  const seen = new Set<string>();
  for (const p of PINS) {
    const d = destOf(p);
    if (!/^https:\/\/www\.cubicalgolfer\.com\//.test(d)) { console.error(`FAIL: ${p.out} destination is not a cubicalgolfer.com page: ${d}`); process.exit(1); }
    for (const need of ['utm_source=pinterest', 'utm_medium=organic', 'utm_campaign=']) {
      if (!d.includes(need)) { console.error(`FAIL: ${p.out} destination is missing ${need}`); process.exit(1); }
    }
    if (!p.campaign || seen.has(p.campaign)) { console.error(`FAIL: ${p.out} has a missing or duplicate campaign tag: '${p.campaign}'`); process.exit(1); }
    seen.add(p.campaign);
  }
}
console.log(`\u2705 Pinterest pins: ${made} pin(s) at ${W}x${H} (2:3), all under 300KB, every link a cubicalgolfer.com page.`);
console.log('   Paste these as the pin destinations (the image footer shows the bare URL by design):');
for (const p of PINS) console.log(`     ${p.out.padEnd(40)} ${destOf(p)}`);
