#!/usr/bin/env node
/**
 * generate-reference-chart-images.ts — chart art for the three highest-demand
 * reference pages that had no image: wind adjustment, distance-by-temperature,
 * and green speed.
 *
 * ── Why these three, and why now ───────────────────────────────────────────
 * GSC, 1-28 Dec 2026, every un-pinned chart/guide page by impressions:
 *     /golf-green-speed-chart/        3,688 imp   35 clicks   p9.4
 *     /golf-distance-temperature-chart/ 3,489 imp 35 clicks   p6.3
 *     /golf-wind-adjustment-chart/    2,808 imp   38 clicks   p6.2
 *     /driver-loft-guide/             4,632 imp   10 clicks   p9.5  <- not a table
 *     /club-distance-calculator/      2,990 imp    7 clicks   p9.1  <- a tool
 * The first three are the only remaining pages that are genuinely PRINTABLE
 * TABLES, which is the document shape Sprint AB measured clicking at 9-15%
 * while shopping-shaped pages get ~0% even at position 1. Driver loft has more
 * impressions and converts at 0.22% — more traffic, wrong shape.
 *
 * Each of the three already ships a PDF that ranks on its own
 * (golf-wind-adjustment-chart.pdf earns 8 clicks at p9.2), so the underlying
 * data is already proven renderable and worth printing.
 *
 * ── Same no-drift contract as the other four generators ────────────────────
 * Nothing here is typed by hand. Every figure is parsed out of the table that
 * is already on the page, and the build STOPS if a parse returns an unexpected
 * shape. Rewording a table is allowed; rewording it without noticing the
 * picture depends on it is not.
 *
 * One deliberate narrowing: the page tables carry a few more columns and rows
 * of context than fit legibly at pin size, so each image renders its page's
 * PRIMARY table only. A subset is fine; a contradiction is not, which is why
 * the cell text is reproduced verbatim rather than recomputed.
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { ARTICLES } from '../src/data/articles.ts';

const OUT = path.join(process.cwd(), 'public', 'images', 'charts');
const GREEN = '#1E3A28', GOLD = '#C8A84B';
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = 'Helvetica, Arial, sans-serif';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const die = (msg: string): never => {
  console.error(`\n\u274c generate-reference-chart-images: ${msg}`);
  console.error('   These images are parsed from the tables in articles.ts. Fix the');
  console.error('   table or this parser \u2014 do not let the picture and the page drift.\n');
  process.exit(1);
};

/** Flatten one table cell to plain text, keeping the delta Rapsodo-style spans carry. */
const cellText = (html: string) =>
  html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

interface Table { headers: string[]; rows: string[][] }

function tableFor(slug: string, h2Match: (h2: string) => boolean, label: string): Table {
  const article = (ARTICLES as any[]).find(a => a.slug === slug);
  if (!article) die(`no article with slug ${slug}`);
  const section = (article.sections ?? []).find(
    (s: any) => typeof s.h2 === 'string' && h2Match(s.h2) && typeof s.body === 'string' && s.body.includes('<tbody>'));
  if (!section) die(`${slug}: could not find the "${label}" table section`);

  const thead = section.body.match(/<thead>([\s\S]*?)<\/thead>/);
  const tbody = section.body.match(/<tbody>([\s\S]*?)<\/tbody>/);
  if (!thead) die(`${slug} "${label}": no <thead>`);
  if (!tbody) die(`${slug} "${label}": no <tbody>`);

  const headers = [...thead[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => cellText(m[1]));
  const rows = [...tbody[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
    .map(r => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => cellText(m[1])));

  if (headers.length < 3) die(`${slug} "${label}": parsed only ${headers.length} header cell(s)`);
  if (rows.length < 4) die(`${slug} "${label}": parsed only ${rows.length} data row(s)`);
  for (const r of rows) {
    if (r.length !== headers.length) {
      die(`${slug} "${label}": a row has ${r.length} cells against ${headers.length} headers \u2014 ${JSON.stringify(r)}`);
    }
    if (r.some(c => c === '')) die(`${slug} "${label}": a row has an empty cell \u2014 ${JSON.stringify(r)}`);
  }
  return { headers, rows };
}

// ── The three charts ───────────────────────────────────────────────────────
interface Spec {
  out: string; kicker: string; title: string; sub: string; foot: string;
  tables: { caption?: string; t: Table }[];
}

const SPECS: Spec[] = [
  {
    out: 'golf-distance-temperature-chart-2026.webp',
    kicker: 'GOLF DISTANCE BY TEMPERATURE \u00b7 2026',
    title: 'How far the ball really goes in the cold',
    sub: 'Carry distance by air temperature \u00b7 yards lost against a 70\u00b0F baseline',
    foot: 'Free chart \u00b7 printable PDF on the page',
    tables: [{ t: tableFor('/golf-distance-temperature-chart/', h => /Chart/i.test(h), 'distance by temperature') }],
  },
  {
    out: 'golf-wind-adjustment-chart-2026.webp',
    kicker: 'GOLF WIND ADJUSTMENT CHART \u00b7 2026',
    title: 'What to add, and what to take off',
    sub: 'Club up or down by wind speed \u00b7 headwind costs more than tailwind gives back',
    foot: 'Free chart \u00b7 printable PDF on the page',
    tables: [
      { caption: 'HEADWIND \u2014 WHAT TO ADD', t: tableFor('/golf-wind-adjustment-chart/', h => /^Headwind/i.test(h), 'headwind') },
      { caption: 'TAILWIND \u2014 WHAT TO SUBTRACT', t: tableFor('/golf-wind-adjustment-chart/', h => /^Tailwind/i.test(h), 'tailwind') },
    ],
  },
  {
    out: 'golf-green-speed-chart-2026.webp',
    kicker: 'GOLF GREEN SPEED CHART \u00b7 2026',
    title: 'What the stimp does to your putt',
    sub: 'The putt you are actually playing, by green speed \u00b7 Stimp 8 to 13',
    foot: 'Free chart \u00b7 printable PDF on the page',
    tables: [{ t: tableFor('/golf-green-speed-chart/', h => /Does to Your Distance/i.test(h), 'green speed') }],
  },
];

// ── Drawing ────────────────────────────────────────────────────────────────

const W = 1200;
// The pin composer width-fits a chart to 960px inside a 1036px body box, so a
// source taller than this aspect would be cropped there. Any chart that cannot
// be laid out within it stops the build rather than shipping clipped.
const H_MIN = 900, H_MAX = 1290;

const EM = 0.56, FLOOR = 15;
const fitFont = (texts: string[], lane: number, cap: number) => {
  const longest = texts.reduce((n, t) => Math.max(n, t.length), 0);
  if (longest === 0) return cap;
  return Math.min(cap, Math.floor((lane * 0.94) / (longest * EM)));
};

const splitCell = (c: string): [string, string] => {
  const m = /^(.*?)\s*(\([^)]*\))$/.exec(c);
  return m ? [m[1], m[2]] : [c, ''];
};

// A header like "NORMAL CARRY" does not fit a 100px column at a legible size.
// Shrinking the whole table for one label is the wrong trade, so it breaks onto
// a second line. The page's own wording is kept -- nothing is abbreviated.
const wrapHead = (text: string, lane: number, cap: number): string[] => {
  if (text.length * cap * EM <= lane * 0.94) return [text];
  const words = text.split(' ');
  if (words.length < 2) return [text];
  let best: string[] = [text], bestMax = Infinity;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
    const m = Math.max(a.length, b.length);
    if (m < bestMax) { bestMax = m; best = [a, b]; }
  }
  return best;
};

interface Lay {
  caption?: string; t: Table; cols: number;
  firstW: number; restW: number;
  mainFont: number[]; noteFont: number[]; headFont: number[];
  headLines: string[][]; cells: [string, string][][];
  headUnits: number; maxCellH: number;
}

/** Phase 1: everything that depends only on WIDTH. Row height comes after. */
function layout(s: Spec): Lay[] {
  return s.tables.map(block => {
    const cols = block.t.headers.length;
    const firstW = Math.round((W - 96) * (cols > 7 ? 0.20 : 0.24));
    const restW = (W - 96 - firstW) / (cols - 1);
    const laneOf = (i: number) => (i === 0 ? firstW : restW) - 10;
    const baseFont = cols > 8 ? 24 : cols > 6 ? 27 : 30;

    const cells = block.t.rows.map(r => r.map(splitCell));

    // If every row in a column carries the SAME note, that note describes the
    // COLUMN, not the cell -- the header already says it. Repeating "(+5)" down
    // a "5 MPH" column, or "(on line)" down the Stimp 10 column, adds a second
    // line of type and no information. Dropped per column, never per cell, so
    // a column whose notes genuinely differ keeps all of them.
    const uniformNote: boolean[] = [];
    for (let i = 0; i < cols; i++) {
      const notes = cells.map(r => r[i][1]);
      uniformNote[i] = notes.every(n => n !== '') && new Set(notes).size === 1;
      if (uniformNote[i]) cells.forEach(r => { r[i] = [r[i][0], '']; });
    }

    const mainFont: number[] = [], noteFont: number[] = [], headFont: number[] = [], headLines: string[][] = [];
    for (let i = 0; i < cols; i++) {
      mainFont[i] = fitFont(cells.map(c => c[i][0]), laneOf(i), baseFont);
      noteFont[i] = fitFont(cells.filter(c => c[i][1]).map(c => c[i][1]), laneOf(i), baseFont - 7);
      headLines[i] = wrapHead(block.t.headers[i].toUpperCase(), laneOf(i), baseFont - 6);
      headFont[i] = fitFont(headLines[i], laneOf(i), baseFont - 6);
      for (const [label, f] of [['values', mainFont[i]], ['notes', noteFont[i]], ['header', headFont[i]]] as [string, number][]) {
        if (f < FLOOR) die(`column ${i} ("${block.t.headers[i]}") of ${s.out} cannot fit its ${label} above ${FLOOR}px in ${Math.round(laneOf(i))}px \u2014 the table is too wide for this image`);
      }
    }

    const maxCellH = Math.max(...cells.map(r => Math.max(...r.map((c, i) =>
      mainFont[i] + (c[1] ? noteFont[i] + 7 : 0)))));

    return { caption: block.caption, t: block.t, cols, firstW, restW,
             mainFont, noteFont, headFont, headLines, cells,
             headUnits: Math.max(...headLines.map(l => l.length)), maxCellH };
  });
}

function svgFor(s: Spec): string {
  const padX = 48, headY = 262, footer = 62;
  const lays = layout(s);

  // Phase 2: height. Every table row, every header LINE, every caption is a
  // unit. The canvas grows to fit them rather than the type shrinking to fit a
  // fixed canvas -- which is how the two-line cells collided vertically before.
  const units = lays.reduce((n, L) => n + L.t.rows.length + L.headUnits + (L.caption ? 1 : 0), 0);
  const H = Math.min(H_MAX, Math.max(H_MIN, headY + footer + units * 72));
  const rowH = Math.floor((H - footer - headY) / units);

  for (const L of lays) {
    if (rowH < L.maxCellH + 8) {
      die(`${s.out}: rows are ${rowH}px but the tallest cell needs ${L.maxCellH + 8}px \u2014 ${units} rows will not fit in ${H}px without overlapping`);
    }
  }

  let y = headY;
  const parts: string[] = [];

  for (const L of lays) {
    const xOf = (i: number) => i === 0 ? padX : padX + L.firstW + L.restW * (i - 0.5);

    if (L.caption) {
      parts.push(`<text x="${padX}" y="${y + rowH - 12}" font-family="${SANS}" font-size="19" letter-spacing="2" font-weight="700" fill="${GOLD}">${esc(L.caption)}</text>`);
      y += rowH;
    }

    const headH = rowH * L.headUnits;
    parts.push(`<line x1="${padX}" y1="${y}" x2="${W - padX}" y2="${y}" stroke="${GOLD}" stroke-width="2" opacity="0.5"/>`);
    L.headLines.forEach((lines, i) => {
      lines.forEach((ln, li) => {
        const ly = y + headH - 12 - (lines.length - 1 - li) * (L.headFont[i] + 4);
        parts.push(`<text x="${xOf(i)}" y="${ly}" ${i === 0 ? '' : 'text-anchor="middle" '}font-family="${SANS}" font-size="${L.headFont[i]}" letter-spacing="1" font-weight="700" fill="${GOLD}">${esc(ln)}</text>`);
      });
    });
    y += headH;

    L.cells.forEach((r, ri) => {
      const base = y + L.mainFont[0] + Math.round((rowH - L.maxCellH) / 2);
      if (ri % 2 === 0) parts.push(`<rect x="${padX - 12}" y="${y}" width="${W - padX * 2 + 24}" height="${rowH}" rx="6" fill="rgba(255,255,255,0.05)"/>`);
      r.forEach(([main, note], i) => {
        const anchor = i === 0 ? '' : 'text-anchor="middle" ';
        const fill = i === 0 ? '#FFFFFF' : '#E8F0EA';
        const weight = i === 0 ? 700 : 400;
        parts.push(`<text x="${xOf(i)}" y="${base}" ${anchor}font-family="${SANS}" font-size="${L.mainFont[i]}" font-weight="${weight}" fill="${fill}">${esc(main)}</text>`);
        if (note) parts.push(`<text x="${xOf(i)}" y="${base + L.noteFont[i] + 7}" ${anchor}font-family="${SANS}" font-size="${L.noteFont[i]}" font-weight="400" fill="${GOLD}">${esc(note)}</text>`);
      });
      y += rowH;
    });
    y += 6;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="${GREEN}"/>
    <rect x="0" y="0" width="${W}" height="8" fill="${GOLD}"/>
    <text x="${padX}" y="82" font-family="${SANS}" font-size="17" letter-spacing="3" font-weight="700" fill="${GOLD}">${esc(s.kicker)}</text>
    <text x="${padX}" y="146" font-family="${SERIF}" font-size="46" font-weight="700" fill="#FFFFFF">${esc(s.title)}</text>
    <text x="${padX}" y="192" font-family="${SANS}" font-size="20" fill="#CFE0D4">${esc(s.sub)}</text>
    ${parts.join('\n    ')}
    <text x="${padX}" y="${H - 26}" font-family="${SANS}" font-size="19" font-weight="700" fill="${GOLD}">CubicalGolfer.com</text>
    <text x="${W - padX}" y="${H - 26}" text-anchor="end" font-family="${SANS}" font-size="17" fill="#9FB6A6">${esc(s.foot)}</text>
  </svg>`;
}

fs.mkdirSync(OUT, { recursive: true });

async function writeUnder(svg: string, file: string, limitKB: number) {
  const buf = Buffer.from(svg);
  let q = 88, out: Buffer = await sharp(buf).webp({ quality: q }).toBuffer();
  while (out.length > limitKB * 1024 && q > 40) {
    q -= 8;
    out = await sharp(buf).webp({ quality: q }).toBuffer();
  }
  fs.writeFileSync(path.join(OUT, file), out);
  const meta = await sharp(out).metadata();
  console.log(`   ${file.padEnd(44)} ${meta.width}x${meta.height}  ${(out.length / 1024).toFixed(1)}KB  q${q}`);
  if (out.length > limitKB * 1024) { console.error(`\n\u274c ${file} is over ${limitKB}KB even at q40.\n`); process.exit(1); }
}

console.log('Reference chart images (wind, temperature, green speed):');
for (const s of SPECS) await writeUnder(svgFor(s), s.out, 110);
const total = SPECS.reduce((n, s) => n + s.tables.reduce((m, b) => m + b.t.rows.length, 0), 0);
console.log(`\u2705 ${SPECS.length} chart image(s) from ${total} table rows parsed off the pages themselves \u2014 cannot drift from them.`);
