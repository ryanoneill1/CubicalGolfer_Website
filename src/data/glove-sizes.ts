/**
 * glove-sizes.ts — Sprint AJ (23 Dec 2026).
 *
 * EVERY NUMBER HERE IS NIKE'S, read from nike.com/size-fit/golf-gloves on
 * 23 December 2026. Nothing is averaged, interpolated or carried over from
 * another brand.
 *
 * WHY ONLY ONE BRAND HAS NUMBERS. FootJoy — the biggest name in golf gloves —
 * publishes NO numeric size table. Its fitting guide is a template you print
 * and lay your hand on; the word "circumference" does not appear on the page.
 * So a "golf glove size chart" cannot be a single industry table, and any page
 * that prints one is inventing it. That is the honest finding this file exists
 * to carry, and it is why the printable template is the useful artefact.
 *
 * THE OVERLAP IS REAL AND IS NOT A TRANSCRIPTION ERROR. Nike's men's bands
 * genuinely overlap: a 3.2" finger with an 8.3" circumference sits inside M/L,
 * L and XL at once. Do not "tidy" these ranges into neat non-overlapping bands
 * — that would be inventing precision Nike does not publish.
 */
export interface GloveRow {
  size: string;
  /** Middle finger length, inches, as Nike prints it. */
  finger: string;
  /** Hand circumference around the knuckles, inches, as Nike prints it. */
  circumference: string;
}

export const NIKE_MENS: GloveRow[] = [
  { size: 'S',   finger: '2.7 – 3.21',  circumference: '7.36 – 8.25' },
  { size: 'M',   finger: '3 – 3.31',    circumference: '7.36 – 8.46' },
  { size: 'M/L', finger: '3 – 3.41',    circumference: '7.6 – 8.68' },
  { size: 'L',   finger: '3.13 – 3.5+', circumference: '8.03 – 8.9+' },
  { size: 'XL',  finger: '3.21 – 3.5+', circumference: '8.25 – 8.9+' },
  { size: 'XXL', finger: '3.41 – 3.5+', circumference: '8.68 – 8.9+' },
];

export const NIKE_WOMENS: GloveRow[] = [
  { size: 'S',   finger: '2.56 – 2.7',  circumference: '6.93' },
  { size: 'M',   finger: '2.56 – 2.85', circumference: '6.93 – 7.15' },
  { size: 'M/L', finger: '2.56 – 3.21', circumference: '6.93 – 7.82' },
  { size: 'L',   finger: '2.56 – 3.31', circumference: '6.93 – 7.82' },
];

export const NIKE_CADET: GloveRow[] = [
  { size: 'Cadet S',   finger: '2.56 – 2.85', circumference: '7.82 – 8.03' },
  { size: 'Cadet M',   finger: '2.85 – 3',    circumference: '8.03 – 8.25' },
  { size: 'Cadet M/L', finger: '3 – 3.13',    circumference: '8.25 – 8.46' },
  { size: 'Cadet L',   finger: '3 – 3.21',    circumference: '8.46 – 8.9+' },
  { size: 'Cadet XL',  finger: '3.21 – 3.31', circumference: '8.68 – 8.9+' },
];

export const NIKE_KIDS: GloveRow[] = [
  { size: 'S', finger: '2.8 – 3',    circumference: '6.36 – 6.61' },
  { size: 'M', finger: '3 – 3.15',   circumference: '6.61 – 6.89' },
  { size: 'L', finger: '3.07 – 3.23', circumference: '6.89 – 7.15' },
];

/** Numeric form of NIKE_MENS, for the on-page size finder only. Upper bounds
 *  written "3.5+" and "8.9+" are treated as open-ended, which is what Nike's
 *  own plus sign means. */
export const NIKE_MENS_NUMERIC = [
  { size: 'S',   fLo: 2.7,  fHi: 3.21, cLo: 7.36, cHi: 8.25 },
  { size: 'M',   fLo: 3,    fHi: 3.31, cLo: 7.36, cHi: 8.46 },
  { size: 'M/L', fLo: 3,    fHi: 3.41, cLo: 7.6,  cHi: 8.68 },
  { size: 'L',   fLo: 3.13, fHi: 99,   cLo: 8.03, cHi: 99 },
  { size: 'XL',  fLo: 3.21, fHi: 99,   cLo: 8.25, cHi: 99 },
  { size: 'XXL', fLo: 3.41, fHi: 99,   cLo: 8.68, cHi: 99 },
];

export const GLOVE_SOURCE_READ_ON = '23 December 2026';
