#!/usr/bin/env node
/**
 * generate-glove-template-pdf.ts — Sprint AJ (23 Dec 2026).
 *
 * The printable measuring template behind the glove-size email capture.
 *
 * WHY A TEMPLATE AND NOT A COPY OF THE CHART. The chart is already free on
 * /golf-glove-size-chart/ — gating it would be pointless and would destroy the
 * ranking value of the page. What the category actually lacks is a reliable way
 * to GET the two numbers: FootJoy publishes no numeric table at all and expects
 * you to print one of these, and Nike's bands only help once you have measured.
 *
 * PRINTED SCALE IS THE WHOLE POINT. Everything is laid out in PDF points at
 * 72pt = 1 inch, so a page printed at 100% (no "fit to page") gives a true
 * ruler. The page says so, loudly, and prints a 1-inch check square so the
 * reader can verify their printer before trusting the scale.
 *
 * The size bands are NOT reprinted here. They live in glove-sizes.ts and on the
 * page; duplicating them into a PDF is exactly how the compression PDF drifted
 * from its own page before Sprint 272.
 */
import PDFDocument from 'pdfkit';
import { createWriteStream, mkdirSync } from 'fs';
/* validate-pdf-attribution.ts requires a PDF that prints a date to print the
 * date its page actually last changed. Read it from the manifest rather than
 * typing one — a typed date is exactly how the compression PDF drifted. */
import LASTMOD from '../src/data/lastmod-manifest.json' with { type: 'json' };

function updatedFor(slug: string): string {
  const iso = (LASTMOD as Record<string, { lastmod: string }>)[slug]?.lastmod;
  if (!iso) throw new Error(`lastmod manifest has no entry for ${slug} — refusing to stamp a guessed date on its PDF.`);
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

const GREEN = '#1E3A28';
const GOLD  = '#C8A84B';
const MUTED = '#555555';
const INCH  = 72;
const SITE  = 'www.cubicalgolfer.com';
const PAGE  = '/golf-glove-size-chart/';

mkdirSync('public/downloads', { recursive: true });

const doc = new PDFDocument({ size: 'LETTER', margin: 48 });
doc.pipe(createWriteStream('public/downloads/golf-glove-sizing-template.pdf'));

doc.fillColor(GREEN).fontSize(22).font('Helvetica-Bold')
   .text('Golf Glove Sizing Template', { align: 'left' });
doc.moveDown(0.2);
doc.fillColor(MUTED).fontSize(10.5).font('Helvetica')
   .text('Print this page at 100% — switch OFF "fit to page" or "shrink to fit". '
       + 'Check the square below measures exactly 1 inch before you trust the scales.');
doc.moveDown(0.8);

// ── Printer check square — 1 inch, drawn in points ────────────────────────
const checkY = doc.y;
doc.rect(48, checkY, INCH, INCH).lineWidth(1.2).strokeColor(GOLD).stroke();
doc.fillColor(GREEN).fontSize(9).font('Helvetica-Bold')
   .text('1 inch', 48 + INCH + 10, checkY + INCH / 2 - 10);
doc.fillColor(MUTED).fontSize(9).font('Helvetica')
   .text('If this is not 1 inch, reprint at 100%.', 48 + INCH + 10, checkY + INCH / 2 + 2);
doc.y = checkY + INCH + 24;

// ── 1. Middle finger length ───────────────────────────────────────────────
doc.fillColor(GREEN).fontSize(13).font('Helvetica-Bold').text('1. Middle finger length');
doc.fillColor(MUTED).fontSize(10).font('Helvetica')
   .text('Lay your gloving hand flat with the base of the middle finger on the 0 line. '
       + 'Read where the fingertip falls. Right-handed golfers measure the left hand.');
doc.moveDown(0.5);

const rulerY = doc.y + 6;
doc.moveTo(60, rulerY).lineTo(60 + INCH * 5, rulerY).lineWidth(1).strokeColor(GREEN).stroke();
for (let i = 0; i <= 20; i++) {
  const x = 60 + (INCH / 4) * i;
  const isInch = i % 4 === 0;
  const isHalf = i % 2 === 0;
  const len = isInch ? 18 : isHalf ? 11 : 6;
  doc.moveTo(x, rulerY).lineTo(x, rulerY + len).lineWidth(isInch ? 1 : 0.6).strokeColor(GREEN).stroke();
  if (isInch) {
    doc.fillColor(GREEN).fontSize(9).font('Helvetica-Bold')
       .text(String(i / 4), x - 3, rulerY + 21, { lineBreak: false });
  }
}
doc.y = rulerY + 42;

// ── 2. Hand circumference ─────────────────────────────────────────────────
doc.fillColor(GREEN).fontSize(13).font('Helvetica-Bold').text('2. Hand circumference');
doc.fillColor(MUTED).fontSize(10).font('Helvetica')
   .text('Cut along the strip below, wrap it snugly around your knuckles with the thumb '
       + 'left out, and read where the end meets the scale.');
doc.moveDown(0.5);

const stripY = doc.y + 6;
doc.rect(60, stripY, INCH * 6, 30).lineWidth(0.8).strokeColor(GOLD).dash(3, { space: 2 }).stroke().undash();
doc.moveTo(60, stripY + 30).lineTo(60 + INCH * 6, stripY + 30).lineWidth(1).strokeColor(GREEN).stroke();
for (let i = 0; i <= 24; i++) {
  const x = 60 + (INCH / 4) * i;
  const isInch = i % 4 === 0;
  const len = isInch ? 12 : i % 2 === 0 ? 8 : 5;
  doc.moveTo(x, stripY + 30 - len).lineTo(x, stripY + 30).lineWidth(isInch ? 1 : 0.6).strokeColor(GREEN).stroke();
  if (isInch) {
    doc.fillColor(GREEN).fontSize(9).font('Helvetica-Bold')
       .text(String(i / 4), x - 3, stripY + 8, { lineBreak: false });
  }
}
doc.y = stripY + 48;

// ── What to do with the two numbers ───────────────────────────────────────
doc.fillColor(GREEN).fontSize(13).font('Helvetica-Bold').text('3. What to do with the two numbers');
doc.fillColor(MUTED).fontSize(10).font('Helvetica');
doc.moveDown(0.3);
doc.text('There is no industry-standard glove size chart. Nike publishes numeric bands; '
       + 'FootJoy publishes none at all. So take both numbers to the chart of the brand you '
       + 'are actually buying — a medium in one brand is not a promise about a medium in another.');
doc.moveDown(0.4);
doc.text('If your finger-length number comes out LOWER than your palm-width number, try a '
       + 'cadet cut in the same size: wider palm, shorter fingers.');
doc.moveDown(0.4);
doc.text('If two sizes both contain your hand — which happens often, because Nike\u2019s own '
       + 'bands overlap — take the smaller. A golf glove should be snug and gives a little with wear.');

doc.moveDown(1.2);
doc.fillColor(GREEN).fontSize(10).font('Helvetica-Bold')
   .text('Full chart and the size bands:');
doc.moveDown(0.2);
doc.fillColor(MUTED).fontSize(8.5).font('Helvetica')
   .text('Size bands on that page are Nike\u2019s own, with the date we read them. '
       + 'This template measures your hand; it does not size any particular brand\u2019s glove for you.');

doc.font('Helvetica').fontSize(8).fillColor('#777777')
   .text(`${SITE}${PAGE}  \u00b7  Updated ${updatedFor(PAGE)}`,
         48, doc.page.height - 40, { width: doc.page.width - 96, align: 'center' });

doc.end();
console.log('✅ Glove sizing template written to public/downloads/golf-glove-sizing-template.pdf');
