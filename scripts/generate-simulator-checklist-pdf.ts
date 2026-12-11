#!/usr/bin/env node
/**
 * generate-simulator-checklist-pdf.ts
 * Builds public/downloads/home-simulator-room-size-and-true-cost-checklist.pdf.
 *
 * ── Every number is imported, never typed here ─────────────────────────────
 * Room dimensions come from src/data/room-fit.ts, the same file the
 * /launch-monitor-room-checker/ page reads. Prices come from the affiliate
 * registry, with each product's own verifiedOn date printed beside it so a
 * reader holding this page can see how fresh the figure is.
 *
 * This is the rule the compression PDF had to learn twice: it once carried its
 * own copy of the ball prices, the page moved on, and the best-converting asset
 * on the site shipped figures that contradicted its own page. And its footer
 * read a hardcoded "Updated July 2026" long after July. So the date here comes
 * from the lastmod manifest, which the build checks, and nothing is retyped.
 *
 * Run: npx tsx scripts/generate-simulator-checklist-pdf.ts
 */
import PDFDocument from 'pdfkit';
import { createWriteStream, mkdirSync } from 'fs';
import { dirname } from 'path';
import { ROOM_FIT } from '../src/data/room-fit.ts';
import { AFFILIATE } from '../src/data/affiliate-links.ts';
import LASTMOND from '../src/data/lastmod-manifest.json' with { type: 'json' };

const SITE = 'www.cubicalgolfer.com';
const PAGE = '/launch-monitor-room-checker/';
const OUT  = 'public/downloads/home-simulator-room-size-and-true-cost-checklist.pdf';

/* The manifest is the single source of truth for "when did this last change". */
const manifest = LASTMOND as Record<string, { lastmod: string }>;
const stamp = manifest[PAGE]?.lastmod ?? manifest['/golf-simulator-complete-guide/']?.lastmod ?? '';

/* Build-cost lines straight out of the registry. Anything missing is skipped
 * rather than guessed — a checklist with an invented price is worse than a
 * checklist with one fewer row. */
const COST_KEYS: Array<[string, string]> = [
  ['carls-place-impact-screen', 'Impact screen'],
  ['optoma-zw350st',            'Short-throw projector'],
  ['fiberbuilt-studio-mat',     'Hitting mat'],
];
const MONITOR_KEYS = ['garmin-approach-r10', 'rapsodo-mlm2pro', 'skytrak-plus', 'bushnell-launch-pro'];

const reg = AFFILIATE as Record<string, any>;
const row = (key: string, label: string) => {
  const r = reg[key];
  if (!r || !r.price) return null;
  return { label, price: String(r.price), on: r.verifiedOn ? String(r.verifiedOn) : '' };
};

mkdirSync(dirname(OUT), { recursive: true });
const doc = new PDFDocument({ size: 'LETTER', margin: 48 });
doc.pipe(createWriteStream(OUT));

doc.fontSize(20).fillColor('#1E3A28').text('Home Golf Simulator: Room-Size & True-Cost Checklist');
doc.moveDown(0.3);
doc.fontSize(10).fillColor('#555')
   .text('Two things sink a home simulator build: a ceiling that cannot take a full swing, and a budget that only counted the launch monitor. Check both before you buy.');
doc.moveDown(0.8);

/* ── 1. Will it fit? ── */
doc.fontSize(13).fillColor('#1E3A28').text('1. Will it fit? Minimum room dimensions');
doc.moveDown(0.3);
doc.fontSize(9).fillColor('#333');
doc.text('Monitor'.padEnd(26) + 'Ceiling'.padEnd(10) + 'Depth'.padEnd(10) + 'Behind ball', { continued: false });
doc.moveTo(48, doc.y + 2).lineTo(564, doc.y + 2).strokeColor('#ccc').stroke();
doc.moveDown(0.4);
for (const m of ROOM_FIT) {
  doc.fillColor('#333').text(
    m.name.slice(0, 24).padEnd(26) +
    `${m.minCeiling} ft`.padEnd(10) +
    `${m.minDepth} ft`.padEnd(10) +
    `${m.behindBall} ft`,
  );
}
doc.moveDown(0.3);
doc.fontSize(8).fillColor('#666')
   .text('Behind-ball clearance is the figure most buyers miss. A camera unit beside the ball needs none; a radar unit behind you needs up to 8 ft, which is what makes a short garage fail.');
doc.moveDown(0.8);

/* ── 2. Measure these before you order ── */
doc.fontSize(13).fillColor('#1E3A28').text('2. Measure these before you order');
doc.moveDown(0.3);
doc.fontSize(9).fillColor('#333');
for (const line of [
  'Ceiling height at its LOWEST point — joists, beams, light fittings, garage door track.',
  'Floor-to-ceiling with the mat in place: a 1.5 in mat is 1.5 in off your clearance.',
  'Total depth: behind-ball clearance + your stance + ball-to-screen run-out.',
  'Width: 8 ft is enough for any monitor here, but check your trail elbow on the backswing.',
  'Swing a club in the actual space before anything ships. Tape on the floor is free.',
]) doc.text('[  ]  ' + line);
doc.moveDown(0.8);

/* ── 3. True cost ── */
doc.fontSize(13).fillColor('#1E3A28').text('3. True cost — the parts people forget');
doc.moveDown(0.3);
doc.fontSize(9).fillColor('#333');
const monitors = MONITOR_KEYS.map(k => row(k, reg[k]?.name ?? k)).filter(Boolean) as any[];
doc.text('Launch monitor (pick one):');
for (const m of monitors) doc.text(`   ${String(m.label).slice(0, 34).padEnd(36)}${m.price.padEnd(12)}${m.on ? 'verified ' + m.on : ''}`);
doc.moveDown(0.3);
doc.text('Then everything else a working setup needs:');
for (const [k, label] of COST_KEYS) {
  const r = row(k, label);
  if (r) doc.text(`   ${r.label.padEnd(36)}${r.price.padEnd(12)}${r.on ? 'verified ' + r.on : ''}`);
}
doc.text('   Simulator software (annual)        see the cost breakdown');
doc.text('   Gaming PC or compatible tablet     varies — check your monitor');
doc.moveDown(0.3);
doc.fontSize(8).fillColor('#666')
   .text('Prices are what we read at the retailer on the date shown, not list prices, and they move — the live figures and the full tier-by-tier breakdown are on the site.');

/* ── Footer: route home, dated from the manifest ── */
doc.moveDown(1.2);
doc.fontSize(9).fillColor('#1E3A28')
   .text(`Check your own room against every monitor: ${SITE}${PAGE}`, { link: `https://${SITE}${PAGE}`, underline: false });
doc.fontSize(8).fillColor('#777')
   .text(`${SITE} · independently purchased and tested · data last updated ${stamp}`);

doc.end();
console.log(`✅ Simulator checklist PDF written: ${OUT} (${ROOM_FIT.length} monitors, ${monitors.length} monitor prices, stamp ${stamp})`);
