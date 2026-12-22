#!/usr/bin/env node
/**
 * validate-prose-artifacts.ts — catches sentences that are BROKEN rather than FALSE.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Sprint AF retired the canonical round count: AUTHOR_PROFILE.testingRounds
 * stopped being '15+' and became the words 'real rounds'. Two templates then
 * appended the unit themselves —
 *
 *     Based on {rounds} rounds of on-course testing
 *     copy.sub.replace('15+ rounds', `${AUTHOR_PROFILE.testingRounds} rounds`)
 *
 * — and shipped "Based on real rounds rounds of on-course testing" to ALL 351
 * PAGES. It was live for a day.
 *
 * Every existing honesty guard read straight past it. They ask "is this claim
 * true?" and the sentence makes no claim at all; it is simply not English.
 * That is a different failure and it needs a different check:
 *
 *   validate-freshness-claims   — is a currency/cadence claim evidenced?
 *   validate-purchase-claims    — is a purchase claim evidenced?
 *   validate-testing-evidence   — is a testing claim evidenced?
 *   THIS ONE                    — is the sentence even well-formed?
 *
 * ── The specific hazard it watches ─────────────────────────────────────────
 * A template that appends a unit, a currency symbol or a noun to an
 * interpolated value. That is safe only while the value is a bare number, and
 * nothing warns you on the day the value becomes a phrase. The duplicated word
 * is the symptom this looks for, because the cause is invisible in the source:
 * `{rounds} rounds` reads perfectly well right up until `rounds` is "real
 * rounds".
 *
 * Checked on rendered dist/ HTML, like every other guard here — the defect only
 * exists after interpolation, so the source could never show it.
 *
 * ── Deliberately narrow ────────────────────────────────────────────────────
 * Only doubled words that plausibly come from interpolation. English has real
 * doubles ("had had", "that that", "is is" in quoted speech), so those are
 * exempted by name rather than by loosening the pattern. A noisy guard that
 * fires on legitimate prose gets switched off, and then it protects nothing.
 *
 * Ceiling is 0 and only ever goes down.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(process.cwd(), 'dist');
const CEILING = 0;

/** Words whose doubling would come from a template appending a unit. */
const UNIT_WORDS = [
  'rounds', 'round', 'sessions', 'session', 'holes', 'hole', 'yards', 'yard',
  'days', 'day', 'weeks', 'week', 'months', 'month', 'years', 'year',
  'products', 'product', 'balls', 'ball', 'models', 'model', 'courses', 'course',
  'testing', 'tested', 'range', 'percent', 'each', 'per',
];

/** Genuine English doubles that must never trip this. */
const LEGITIMATE = new Set(['had', 'that', 'is', 'is is', 'the the']);

function decode(h: string): string {
  return h.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
          .replace(/&rsquo;|&#8217;/g, "'").replace(/&quot;/g, '"')
          .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–');
}
/**
 * Tags become \x00, NOT a space.
 *
 * The first version replaced every tag with a space, which made adjacent table
 * cells read as adjacent words: a row of "Not yet tested" | "Tested — 4.7 out
 * of 5" became "...tested Tested..." and tripped the doubled-word check on two
 * comparison pages. Those sentences were perfectly fine; the stripping was
 * wrong. A separator that is not whitespace keeps real prose adjacency intact
 * while making cell and element boundaries unmatchable, so the check stays
 * strict instead of being loosened to tolerate its own false positives.
 */
function visibleText(html: string): string {
  return decode(html)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '\x00')
    .replace(/<!--[\s\S]*?-->/g, '\x00')
    .replace(/<[^>]+>/g, '\x00')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n/g, ' ');
}

const DOUBLED = new RegExp(`\\b(${UNIT_WORDS.join('|')})[ ]+\\1\\b`, 'gi');

/**
 * Other interpolation tells, all of which have shipped somewhere before:
 * an un-substituted template literal, a stringified object, an empty
 * interpolation leaving a stranded unit, and NaN/undefined leaking into copy.
 */
const ARTIFACTS: Array<[RegExp, string]> = [
  [/\$\{[^}]*\}/,                        'an un-substituted ${...} template literal'],
  [/\[object Object\]/,                  'a stringified object'],
  [/\bundefined\b(?!\s*\()/,             'the word "undefined" in reader-facing text'],
  [/\bNaN\b/,                            'NaN in reader-facing text'],
  [/\bBased on\s+(?:rounds|of)\b/i,      'a stranded unit left by an empty interpolation'],
];

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name === 'index.html') out.push(p);
  }
  return out;
}

if (!existsSync(DIST)) {
  console.log('validate-prose-artifacts: no dist/ yet — skipped (runs after astro build).');
  process.exit(0);
}

type Hit = { page: string; samples: string[] };
const hits: Hit[] = [];
let pages = 0;

for (const file of walk(DIST)) {
  pages++;
  const text = visibleText(readFileSync(file, 'utf8'));
  const page = '/' + file.slice(DIST.length + 1).replace(/index\.html$/, '');
  const samples: string[] = [];

  for (const m of text.matchAll(DOUBLED)) {
    if (LEGITIMATE.has(m[1].toLowerCase())) continue;
    const a = Math.max(0, m.index! - 45);
    samples.push(`doubled word: …${text.slice(a, m.index! + m[0].length + 45).trim()}…`);
  }
  for (const [re, why] of ARTIFACTS) {
    const m = re.exec(text);
    if (m) {
      const a = Math.max(0, m.index - 45);
      samples.push(`${why}: …${text.slice(a, m.index + m[0].length + 45).trim()}…`);
    }
  }
  if (samples.length) hits.push({ page, samples: [...new Set(samples)].slice(0, 2) });
}

if (hits.length > CEILING) {
  console.error(`\n❌ ${hits.length} page(s) render a broken sentence:\n`);
  for (const h of hits.slice(0, 25)) {
    console.error(`   ${h.page}`);
    for (const s of h.samples) console.error(`      → ${s}`);
  }
  if (hits.length > 25) console.error(`   …and ${hits.length - 25} more.`);
  console.error(
    `\n   This is usually a template appending a unit to an interpolated value\n` +
    `   ("{rounds} rounds"), which reads fine until the value stops being a bare\n` +
    `   number. Put the unit inside the value, or drop it. Do not fix it by\n` +
    `   rewording the value — the next person to change it hits this again.\n`
  );
  process.exit(1);
}

console.log(`✅ Prose artifacts: ${pages} page(s) scanned, no doubled units or un-substituted templates.`);
