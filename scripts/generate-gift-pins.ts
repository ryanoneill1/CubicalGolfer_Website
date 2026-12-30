#!/usr/bin/env node
/**
 * generate-gift-pins.ts — Pinterest pins for the five gift pages.
 *
 * ── Why these pages, and why gift rather than chart ────────────────────────
 * GSC 1 Nov – 28 Dec 2026, the peak gift window of the year: the five gift
 * pages took 20,360 impressions and 69 clicks (0.34%), sitting at positions
 * 12 to 42. Gift-INTENT queries across the whole site totalled 18 impressions
 * and ZERO clicks. Google does not distribute this content at all.
 *
 * That is the opposite of the chart pins in generate-pinterest-pins.ts, which
 * point at pages Google already feeds well (the compression chart alone earns
 * 791 clicks). Pinterest cannot make those much better off. These five pages
 * have no other realistic distribution, which is what makes them the better
 * bet — and Pinterest is a shopping surface, where a gift guide is the kind of
 * thing people SAVE to a board. Every one of our first 13 pins has zero saves.
 *
 * ── Two rules this file exists to keep ─────────────────────────────────────
 * 1. NEVER link a pin to Amazon. Amazon Associates does not permit affiliate
 *    links on Pinterest, and the penalty lands on the account that earns most
 *    of our revenue. Every pin points at our own page, which carries the buy
 *    path and the disclosure. Enforced by assertion below.
 * 2. NO PRICES ON THE ART. A pin lives on Pinterest for years; a price does
 *    not. Baking "$22.97" into an image is exactly the false-freshness problem
 *    Sprint AC was written to kill, except worse, because we cannot edit a pin
 *    someone already saved. Product NAMES are durable; prices stay on the page
 *    where they carry a checked-on date.
 *
 * Product art is the site's own library. Confirmed with Ryan on 30 Dec 2026
 * that these were collected from brand and manufacturer sites, not from Amazon
 * listing pages — Amazon restricts reuse of its own imagery, and that was the
 * one sourcing route that would have put the Associates account at risk.
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { AFFILIATE } from '../src/data/affiliate-links.ts';

const GREEN = '#1E3A28', GOLD = '#C8A84B', CREAM = '#F5F3EE', INK = '#1E3A28';
const SANS = 'Helvetica, Arial, sans-serif';
const SERIF = "Georgia, 'Times New Roman', serif";
const OUT = path.join(process.cwd(), 'public', 'images', 'pins');
const W = 1000, H = 1500, HEAD_H = 300, FOOT_H = 150;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const die = (m: string): never => { console.error(`\n\u274c generate-gift-pins: ${m}\n`); process.exit(1); };

interface GiftPin {
  slug: string; line1: string; line2: string; campaign: string; kicker?: string;
  anchor: string;          // the pick we are pushing \u2014 the pin lands here
  picks: string[];         // registry keys, top of the page first
}

const PINS: GiftPin[] = [
  { slug: 'best-golf-gifts-for-him', line1: 'Golf Gifts', line2: 'for Him', campaign: 'gifts_for_him',
    anchor: 'pick-1', picks: ['footjoy-weathersof-glove', 'titleist-pro-v1', 'precision-pro-nx9-hd'] },
  { slug: 'best-golf-gifts-for-couples', line1: 'Golf Gifts', line2: 'for Couples', campaign: 'gifts_for_couples',
    anchor: 'pick-1', picks: ['garmin-approach-s42', 'magnetic-ball-markers', 'footjoy-weathersof-glove'] },
  { slug: 'best-golf-gifts-for-mom', line1: 'Golf Gifts', line2: 'for Mom', campaign: 'gifts_for_mom',
    anchor: 'pick-1', picks: ['footjoy-flex-xp', 'women-golf-glove', 'callaway-supersoft'] },
  { slug: 'best-golf-gifts-under-50', line1: 'Golf Gifts', line2: 'Under $50', campaign: 'gifts_under_50',
    anchor: 'pick-1', picks: ['srixon-soft-feel', 'alignment-sticks', 'groove-cleaning-brush'] },
  { slug: 'best-beginner-golf-set-under-500', line1: 'Beginner Golf', line2: 'Sets Under $500', campaign: 'beginner_set', kicker: 'GOLF BUYING GUIDE',
    anchor: 'pick-2', picks: ['callaway-strata', 'taylormade-rbz-lite', 'wilson-profile-sgi'] },
];

const UTM = (c: string) => `?utm_source=pinterest&utm_medium=organic&utm_campaign=${c}`;
const destOf = (p: GiftPin) => `https://www.cubicalgolfer.com/${p.slug}/${UTM(p.campaign)}#${p.anchor}`;

// ── Resolve every pick against the registry; nothing is typed by hand ──────
interface Pick { name: string; file: string }
function resolve(p: GiftPin): Pick[] {
  return p.picks.map(key => {
    const rec = (AFFILIATE as any)[key];
    if (!rec) die(`${p.slug}: no registry record for '${key}'`);
    if (!rec.imgSrc) die(`${p.slug}: '${key}' has no imgSrc`);
    if (/placeholder/i.test(rec.imgSrc)) die(`${p.slug}: '${key}' still uses the placeholder image`);
    const file = path.join(process.cwd(), 'public', rec.imgSrc.replace(/^\//, ''));
    if (!fs.existsSync(file)) die(`${p.slug}: '${key}' points at ${rec.imgSrc}, which is not on disk`);
    const name = (rec.imgAlt || rec.name || key).replace(/\s*\(.*$/, '').trim();
    if (!name) die(`${p.slug}: '${key}' has no usable name`);
    return { name, file };
  });
}

const EM = 0.55;
function wrap(text: string, width: number, font: number, maxLines: number): string[] {
  const words = text.split(/\s+/); const lines: string[] = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (t.length * font * EM > width && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { const k = lines.slice(0, maxLines); k[maxLines - 1] = k[maxLines - 1].replace(/,?\s*\S*$/, '') + '…'; return k; }
  return lines;
}

const CARD_H = Math.floor((H - HEAD_H - FOOT_H) / 3);
const IMG_BOX = CARD_H - 56;
const PAD = 34;

function baseSvg(p: GiftPin, picks: Pick[]): Buffer {
  const cards = picks.map((pick, i) => {
    const top = HEAD_H + i * CARD_H;
    const textX = PAD + IMG_BOX + 30;
    const nameFont = 36;
    const lines = wrap(pick.name, W - textX - PAD, nameFont, 3);
    const startY = top + CARD_H / 2 - ((lines.length - 1) * (nameFont + 10)) / 2 + 12;
    return `
    <rect x="${PAD - 14}" y="${top + 14}" width="${W - (PAD - 14) * 2}" height="${CARD_H - 28}" rx="16" fill="#FFFFFF"/>
    <rect x="${PAD}" y="${top + 28}" width="${IMG_BOX}" height="${IMG_BOX}" rx="10" fill="#FFFFFF"/>
    ${lines.map((ln, li) => `<text x="${textX}" y="${startY + li * (nameFont + 10)}" font-family="${SANS}" font-size="${nameFont}" font-weight="700" fill="${INK}">${esc(ln)}</text>`).join('\n    ')}`;
  }).join('');

  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="${CREAM}"/>
  <rect width="${W}" height="${HEAD_H}" fill="${GREEN}"/>
  <text x="${W / 2}" y="78" text-anchor="middle" font-family="${SANS}" font-size="28" font-weight="700" letter-spacing="5" fill="${GOLD}">${esc(p.kicker ?? 'GOLF GIFT GUIDE')}</text>
  <text x="${W / 2}" y="170" text-anchor="middle" font-family="${SERIF}" font-size="72" font-weight="700" fill="#FFFFFF">${esc(p.line1)}</text>
  <text x="${W / 2}" y="250" text-anchor="middle" font-family="${SERIF}" font-size="72" font-weight="700" fill="#FFFFFF">${esc(p.line2)}</text>
  ${cards}
  <rect y="${H - FOOT_H}" width="${W}" height="${FOOT_H}" fill="${GREEN}"/>
  <text x="${W / 2}" y="${H - FOOT_H + 66}" text-anchor="middle" font-family="${SANS}" font-size="32" font-weight="700" fill="#FFFFFF">cubicalgolfer.com</text>
  <text x="${W / 2}" y="${H - FOOT_H + 112}" text-anchor="middle" font-family="${SANS}" font-size="26" fill="${GOLD}">Why each one makes the list \u2014 free to read</text>
</svg>`);
}

fs.mkdirSync(OUT, { recursive: true });
console.log('Gift pins:');
const seen = new Set<string>();
let made = 0;

for (const p of PINS) {
  const picks = resolve(p);

  const comps = [];
  for (let i = 0; i < picks.length; i++) {
    const top = HEAD_H + i * CARD_H;
    const img = await sharp(picks[i].file)
      .resize({ width: IMG_BOX - 16, height: IMG_BOX - 16, fit: 'inside', withoutEnlargement: false,
                background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .toBuffer();
    const m = await sharp(img).metadata();
    comps.push({ input: img,
      left: PAD + 8 + Math.round(((IMG_BOX - 16) - (m.width ?? 0)) / 2),
      top: top + 36 + Math.round(((IMG_BOX - 16) - (m.height ?? 0)) / 2) });
  }

  let q = 86, buf: Buffer = Buffer.alloc(0);
  for (;;) {
    buf = await sharp(baseSvg(p, picks)).composite(comps).webp({ quality: q }).toBuffer();
    if (buf.length <= 300_000 || q <= 50) break;
    q -= 6;
  }

  const out = `${p.slug}-pin.webp`;
  fs.writeFileSync(path.join(OUT, out), buf);
  const meta = await sharp(buf).metadata();
  if (meta.width !== W || meta.height !== H) die(`${out} is ${meta.width}x${meta.height}, expected ${W}x${H}`);

  // The two rules, enforced rather than remembered.
  const d = destOf(p);
  if (/amazon\./i.test(d)) die(`${out} would send a pin to Amazon \u2014 Associates does not permit this on Pinterest`);
  if (!d.startsWith('https://www.cubicalgolfer.com/')) die(`${out} destination is off-site: ${d}`);
  if (!d.includes('utm_campaign=')) die(`${out} destination carries no campaign tag`);
  if (seen.has(p.campaign)) die(`${out} reuses campaign tag '${p.campaign}'`);
  seen.add(p.campaign);

  console.log(`  ${out.padEnd(40)} ${meta.width}x${meta.height}  ${(buf.length / 1024).toFixed(0)}KB  q${q}  [${picks.map(x => x.name.split(' ')[0]).join(', ')}]`);
  made++;
}

if (made !== PINS.length) die('not every gift pin was written');
console.log(`\u2705 Gift pins: ${made} at ${W}x${H} (2:3), every link a cubicalgolfer.com page, no prices baked into the art.`);
console.log('   Paste these as the pin destinations:');
for (const p of PINS) console.log(`     ${(p.slug + '-pin.webp').padEnd(40)} ${destOf(p)}`);
