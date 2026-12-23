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

/* LAYOUT RULE — read this before editing.
 *
 * Every tick label on the two rulers is drawn with an explicit x. pdfkit keeps
 * ONE text cursor, so after a tick loop that cursor is parked at the LAST tick
 * (x = 420 on the finger ruler, x = 492 on the strip). Any doc.text() that then
 * omits x inherits it, and pdfkit computes the available width as
 * pageWidth - margin - x — about 70pt. That is what shipped on 23 Dec 2026:
 * sections 2 and 3 rendered as a 1.5-inch ribbon down the right margin and
 * spilled onto pages 2 and 3, on a download whose whole promise is ONE page.
 *
 * So: never call doc.text() here without a position. Use block()/heading(),
 * which always pass LEFT and CONTENT_W, or pass x/y/width yourself.
 */
const LEFT      = 48;
const CONTENT_W = 612 - LEFT * 2; // 516pt

mkdirSync('public/downloads', { recursive: true });

const doc = new PDFDocument({ size: 'LETTER', margin: LEFT, autoFirstPage: true, bufferPages: true });
doc.pipe(createWriteStream('public/downloads/golf-glove-sizing-template.pdf'));

let y = LEFT;

function heading(text: string, size = 13, gap = 4): void {
  doc.fillColor(GREEN).fontSize(size).font('Helvetica-Bold')
     .text(text, LEFT, y, { width: CONTENT_W });
  y = doc.y + gap;
}

function block(text: string, size = 10, color = MUTED, gap = 6): void {
  doc.fillColor(color).fontSize(size).font('Helvetica')
     .text(text, LEFT, y, { width: CONTENT_W });
  y = doc.y + gap;
}

/* ── Title ── */
heading('Golf Glove Sizing Template', 22, 6);
block('Print this page at 100% — switch OFF "fit to page" or "shrink to fit". '
    + 'Check the square below measures exactly 1 inch before you trust the scales.', 10.5, MUTED, 14);

/* ── Printer check square — exactly 1 inch, drawn in points ── */
doc.rect(LEFT, y, INCH, INCH).lineWidth(1.2).strokeColor(GOLD).stroke();
doc.fillColor(GREEN).fontSize(9).font('Helvetica-Bold')
   .text('1 inch', LEFT + INCH + 12, y + INCH / 2 - 11, { width: 260, lineBreak: false });
doc.fillColor(MUTED).fontSize(9).font('Helvetica')
   .text('If this is not 1 inch, your printer scaled the page. Reprint at 100%.',
         LEFT + INCH + 12, y + INCH / 2 + 1, { width: 300 });
y = y + INCH + 22;

/* ── 1. Middle finger length ── */
heading('1. Middle finger length');
block('Lay your gloving hand flat with the base of the middle finger on the 0 line and read '
    + 'where the fingertip falls. Right-handed golfers measure the left hand.', 10, MUTED, 12);

const rulerY = y;
doc.moveTo(60, rulerY).lineTo(60 + INCH * 5, rulerY).lineWidth(1).strokeColor(GREEN).stroke();
for (let i = 0; i <= 20; i++) {
  const x = 60 + (INCH / 4) * i;
  const isInch = i % 4 === 0;
  const len = isInch ? 18 : i % 2 === 0 ? 11 : 6;
  doc.moveTo(x, rulerY).lineTo(x, rulerY + len).lineWidth(isInch ? 1 : 0.6).strokeColor(GREEN).stroke();
  if (isInch) {
    doc.fillColor(GREEN).fontSize(9).font('Helvetica-Bold')
       .text(String(i / 4), x - 3, rulerY + 21, { lineBreak: false });
  }
}
y = rulerY + 40; // cursor is parked at the last tick — y is ours, x is reset by block()

/* ── 2. Hand circumference ── */
heading('2. Hand circumference');
block('Cut along the dashed strip below, wrap it snugly around your knuckles with the thumb '
    + 'left out, and read where the end meets the scale.', 10, MUTED, 12);

const stripY = y;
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
y = stripY + 46;

/* ── 3. What to do with the two numbers ── */
heading('3. What to do with the two numbers');
block('There is no industry-standard glove size chart. Nike publishes numeric bands; FootJoy '
    + 'publishes none at all. Take both numbers to the chart of the brand you are actually '
    + 'buying — a medium in one brand is not a promise about a medium in another.', 10, MUTED, 7);
block('If your finger-length number comes out LOWER than your palm-width number, try a cadet '
    + 'cut in the same size: wider palm, shorter fingers.', 10, MUTED, 7);
block('If two sizes both contain your hand — which happens often, because Nike\u2019s own bands '
    + 'overlap — take the smaller. A golf glove should be snug and gives a little with wear.', 10, MUTED, 12);

heading('Full chart and the size bands', 10.5, 3);
block('The size bands live on the page this came from, with the date we read them. This template '
    + 'measures your hand; it does not size any particular brand\u2019s glove for you.', 8.5, MUTED, 0);

/* ── Footer ── */
/* The footer sits at y = 752, BELOW the 744pt bottom margin. pdfkit treats any
 * text past the bottom margin as overflow and opens a new page for it — which is
 * what produced the 3-page file on 23 Dec, not the body copy (that ends at 569).
 * Zero the bottom margin for this one call so the footer stays on page one. */
const bottomMargin = doc.page.margins.bottom;
doc.page.margins.bottom = 0;
doc.font('Helvetica').fontSize(8).fillColor('#777777')
   .text(`${SITE}${PAGE}  \u00b7  Updated ${updatedFor(PAGE)}`,
         LEFT, doc.page.height - 40, { width: CONTENT_W, align: 'center' });
doc.page.margins.bottom = bottomMargin;

/* ── One page is the product. Fail the build rather than ship a spill. ── */
const pageCount = doc.bufferedPageRange().count;
if (pageCount !== 1) {
  throw new Error(
    `Glove template rendered ${pageCount} pages. It is promised and sold as ONE page. ` +
    `Something overflowed — check that no doc.text() call omits its x position.`,
  );
}

doc.end();
console.log('✅ Glove sizing template written to public/downloads/golf-glove-sizing-template.pdf');
