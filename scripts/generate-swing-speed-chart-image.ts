#!/usr/bin/env node
/**
 * generate-swing-speed-chart-image.ts — the picture for /golf-swing-speed-chart/,
 * built by reading SWING_SPEEDS so the image and the table can never disagree.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Measured 5 Dec 2026: /golf-swing-speed-chart/ was the only one of our four
 * big chart pages with NO image at all — no chart picture, not even the author
 * photo — while the compression, distance and handicap charts each had a
 * generated one. It also had no Article schema and no visible date. The page
 * carries 16,300 impressions over 28 days at 0.6% CTR.
 *
 * Being honest about the size of the prize: the head terms for this page rank
 * between position 15 and 43 (measured, same day), so an image is not going to
 * move those. What it does is make the page eligible for the image block on
 * those SERPs, and bring it level with its three siblings. It is a cheap,
 * real improvement, not a traffic lever — and no claim is made here about AI
 * Overviews, which Google says plainly need no markup.
 *
 * ── Where the numbers come from ────────────────────────────────────────────
 * src/data/swing-speeds.ts, the same module the on-page table and the PDF read.
 * Nothing is hand-copied. The Sprint 131 lesson is the whole reason this file
 * is a generator rather than a drawing: a hand-made copy of the data drifts,
 * and the hand-written compression embed shipped TruFeel at 45 for months
 * after the table said 70.
 *
 * ── Two sizes, same reason as the distance chart ───────────────────────────
 *   SUMMARY  1200x675, 16:9, <100KB — 8 clubs at legible size. The candidate
 *            for the image block, which renders small.
 *   FULL     1200 wide, tall — all 11 clubs for whoever opens the image.
 *
 * If a club named in HERO_CLUBS is missing from SWING_SPEEDS the build STOPS.
 * A silent fallback would draw a chart that no longer matches the page, which
 * is the exact failure the generated-art approach exists to prevent.
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { SWING_SPEEDS } from '../src/data/swing-speeds.ts';

const OUT = path.join(process.cwd(), 'public', 'images', 'charts');
const GREEN = '#1E3A28', GOLD = '#C8A84B';
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "Helvetica, Arial, sans-serif";

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Column order and labels, matching the on-page table header exactly. */
const COLS: Array<{ key: 'tour' | 'scratch' | 'mid' | 'high' | 'senior'; label: string; sub: string }> = [
  { key: 'tour',    label: 'Tour Pro', sub: 'MPH' },
  { key: 'scratch', label: 'Scratch',  sub: '0–5' },
  { key: 'mid',     label: 'Mid',      sub: '10–18' },
  { key: 'high',    label: 'High',     sub: '19–28' },
  { key: 'senior',  label: 'Senior',   sub: '60+' },
];

/* The eight clubs that carry the searches, in bag order. Eleven rows in 435px
 * of usable canvas is not legible at thumbnail size — the distance chart hit
 * the same wall and solved it the same way. */
const HERO_CLUBS = ['Driver', '3-Wood', '4-Hybrid', '5-Iron', '7-Iron', '9-Iron', 'PW', 'SW'];
const heroRows = HERO_CLUBS.map(name => {
  const found = SWING_SPEEDS.find(r => r.club === name);
  if (!found) {
    console.error(`\n❌ generate-swing-speed-chart-image: "${name}" is not in SWING_SPEEDS.`);
    console.error('   swing-speeds.ts was renamed or reordered. Update HERO_CLUBS.\n');
    process.exit(1);
  }
  return found;
});

// ── 16:9 summary ───────────────────────────────────────────────────────────
function summarySvg(): string {
  const W = 1200, H = 675;
  const yTop = 196, footer = 56;
  const xName = 56;
  const colX = COLS.map((_, i) => 420 + i * 166);

  /* Derive the rule and the row block from the same value, so the rule can
   * never be drawn through the first row — the bug the distance chart hit
   * when row positions were computed independently of the rule. */
  const ruleY = yTop + 72;
  const rowsTop = ruleY + 12;
  const rowH = Math.floor((H - footer - rowsTop) / heroRows.length);

  const header = COLS.map((c, i) =>
    `<text x="${colX[i]}" y="${yTop + 34}" text-anchor="middle" font-family="${SANS}" font-size="23" font-weight="700" fill="${GOLD}">${esc(c.label)}</text>
     <text x="${colX[i]}" y="${yTop + 58}" text-anchor="middle" font-family="${SANS}" font-size="15" letter-spacing="1" fill="#9FB6A6">${esc(c.sub)}</text>`
  ).join('');

  const rows = heroRows.map((row, r) => {
    const top = rowsTop + r * rowH;
    const base = top + Math.round(rowH * 0.68);
    const stripe = r % 2 === 0
      ? `<rect x="28" y="${top}" width="${W - 56}" height="${rowH}" rx="6" fill="rgba(255,255,255,0.05)"/>` : '';
    const cells = COLS.map((c, i) =>
      `<text x="${colX[i]}" y="${base}" text-anchor="middle" font-family="${SANS}" font-size="25" font-weight="700" fill="#FFFFFF">${row[c.key]}</text>`
    ).join('');
    return `${stripe}
      <text x="${xName}" y="${base}" font-family="${SANS}" font-size="25" fill="#CFE0D4">${esc(row.club)}</text>
      ${cells}`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="${GREEN}"/>
    <rect x="0" y="0" width="${W}" height="8" fill="${GOLD}"/>
    <text x="${xName}" y="78" font-family="${SANS}" font-size="17" letter-spacing="3" font-weight="700" fill="${GOLD}">GOLF SWING SPEED CHART 2026</text>
    <text x="${xName}" y="132" font-family="${SERIF}" font-size="46" font-weight="700" fill="#FFFFFF">Clubhead speed by club and skill level</text>
    <text x="${xName}" y="168" font-family="${SANS}" font-size="20" fill="#CFE0D4">Miles per hour · all ${SWING_SPEEDS.length} clubs in the full chart · free printable PDF</text>
    <line x1="28" y1="${ruleY}" x2="${W - 28}" y2="${ruleY}" stroke="${GOLD}" stroke-width="2" opacity="0.5"/>
    ${header}
    ${rows}
    <text x="${xName}" y="${H - 24}" font-family="${SANS}" font-size="19" font-weight="700" fill="${GOLD}">CubicalGolfer.com</text>
    <text x="${W - xName}" y="${H - 24}" text-anchor="end" font-family="${SANS}" font-size="17" fill="#9FB6A6">Driver through sand wedge</text>
  </svg>`;
}

// ── Tall full chart, every club ────────────────────────────────────────────
function fullSvg(): string {
  const W = 1200, rowH = 46, headH = 240, padB = 72;
  const H = headH + SWING_SPEEDS.length * rowH + padB;
  const xName = 48;
  const colX = COLS.map((_, i) => 380 + i * 155);

  const header = COLS.map((c, i) =>
    `<text x="${colX[i]}" y="${headH - 30}" text-anchor="middle" font-family="${SANS}" font-size="20" font-weight="700" fill="${GOLD}">${esc(c.label)}</text>`
  ).join('');

  const rows = SWING_SPEEDS.map((row, i) => {
    const y = headH + i * rowH;
    const stripe = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'transparent';
    const cells = COLS.map((c, k) =>
      `<text x="${colX[k]}" y="${y + 31}" text-anchor="middle" font-family="${SANS}" font-size="22" font-weight="700" fill="#FFFFFF">${row[c.key]}</text>`
    ).join('');
    /* Drop from the driver, so a reader can see the ladder down the bag —
     * the thing the page's own "ratio ladder" section is about. */
    const drop = SWING_SPEEDS[0].mid - row.mid;
    return `
      <rect x="28" y="${y}" width="${W - 56}" height="${rowH}" fill="${stripe}"/>
      <text x="${xName}" y="${y + 31}" font-family="${SANS}" font-size="22" fill="#CFE0D4">${esc(row.club)}</text>
      ${cells}
      <text x="${W - xName}" y="${y + 31}" text-anchor="end" font-family="${SANS}" font-size="20" fill="#9FB6A6">${drop === 0 ? '—' : `-${drop}`}</text>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="${GREEN}"/>
    <rect x="0" y="0" width="${W}" height="8" fill="${GOLD}"/>
    <text x="${xName}" y="74" font-family="${SANS}" font-size="17" letter-spacing="3" font-weight="700" fill="${GOLD}">GOLF SWING SPEED CHART 2026</text>
    <text x="${xName}" y="126" font-family="${SERIF}" font-size="44" font-weight="700" fill="#FFFFFF">All ${SWING_SPEEDS.length} clubs, driver through sand wedge</text>
    <text x="${xName}" y="166" font-family="${SANS}" font-size="19" fill="#CFE0D4">Clubhead speed in mph by skill level · drop from driver shown on the right</text>
    <text x="${xName}" y="${headH - 30}" font-family="${SANS}" font-size="15" letter-spacing="2" font-weight="700" fill="${GOLD}">CLUB</text>
    ${header}
    <text x="${W - xName}" y="${headH - 30}" text-anchor="end" font-family="${SANS}" font-size="15" letter-spacing="2" font-weight="700" fill="${GOLD}">VS DRIVER</text>
    ${rows}
    <text x="${xName}" y="${H - 26}" font-family="${SANS}" font-size="19" font-weight="700" fill="${GOLD}">CubicalGolfer.com</text>
    <text x="${W - xName}" y="${H - 26}" text-anchor="end" font-family="${SANS}" font-size="17" fill="#9FB6A6">Full chart + free printable PDF</text>
  </svg>`;
}

fs.mkdirSync(OUT, { recursive: true });

/** The image block wants <100KB. Step quality down until it fits rather than hope. */
async function writeUnder(svg: string, file: string, limitKB: number | null) {
  const buf = Buffer.from(svg);
  let q = 88, out: Buffer = await sharp(buf).webp({ quality: q }).toBuffer();
  if (limitKB) {
    while (out.length > limitKB * 1024 && q > 40) {
      q -= 8;
      out = await sharp(buf).webp({ quality: q }).toBuffer();
    }
  }
  fs.writeFileSync(path.join(OUT, file), out);
  const meta = await sharp(out).metadata();
  console.log(`   ${file}  ${meta.width}x${meta.height}  ${(out.length / 1024).toFixed(1)}KB  q${q}`);
  return out.length;
}

console.log('Swing speed chart images:');
const sumBytes = await writeUnder(summarySvg(), 'golf-swing-speed-chart-2026.webp', 100);
await writeUnder(fullSvg(), 'golf-swing-speed-chart-2026-full.webp', null);

if (sumBytes > 100 * 1024) {
  console.error('\n❌ The 16:9 summary is over 100KB even at q40.\n');
  process.exit(1);
}
console.log(`✅ Built from swing-speeds.ts (${SWING_SPEEDS.length} clubs x ${COLS.length} levels) — cannot drift from the table.`);
