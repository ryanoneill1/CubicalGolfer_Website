#!/usr/bin/env node
/**
 * apply-cj-subids.ts — post-build, stamps every CJ click URL with `sid=<page slug>`.
 *
 * ── Why post-build, like apply-tracking-ids.ts ────────────────────────────
 * The sub-ID we want is the PAGE a click came from, and a registry entry is
 * shared across pages: the Garmin S62 Golf Galaxy link sits on the GPS watch
 * round-up, the brand page and two comparisons. Editing the registry would
 * stamp the PRODUCT, which CJ already tells us. Operating on built HTML means
 * the file's own path IS the sub-ID, which is the question being asked, and no
 * render site can be missed because this sees final output rather than source.
 *
 * ── Safe by construction ──────────────────────────────────────────────────
 * Only ever APPENDS `&sid=…` to a CJ click URL that has none. It never edits an
 * existing sid, never touches a non-CJ link, and never changes the `url=`
 * destination. A link this script somehow misses still works — it is just
 * unattributed, which is the state every CJ link was in before this existed.
 *
 * Fails the build if any CJ link is left without a sid, because a silent miss
 * is the failure mode that made the Amazon tracking-ID split readable only
 * after Sprint 228 fixed it.
 *
 * ── Scope, honestly stated ────────────────────────────────────────────────
 * Every CJ link on this site resolves to golfgalaxy.com, a partner with one
 * lifetime sale. This buys per-page attribution on that partner and nothing
 * else; it is not progress on the revenue goal. It is here because it costs one
 * script and keeps working as pages change.
 */
import fs from 'node:fs';
import path from 'node:path';

const DIST = 'dist';
/** CJ (Commission Junction) click domains in use. */
const CJ_HOSTS = ['dpbolvw.net', 'jdoqocy.com', 'anrdoezrs.net', 'tkqlhce.com', 'kqzyfj.com', 'qksrv.net', 'emjcd.com'];
/** CJ truncates a long SID; keep well inside it. Longest slug today is 38 chars. */
const SID_MAX = 64;

/** /compare/a-vs-b/ -> compare-a-vs-b ; / -> home */
export function sidForPath(sitePath: string): string {
  const slug = sitePath.replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'home';
  return slug.slice(0, SID_MAX);
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.name.endsWith('.html')) out.push(full);
  }
  return out;
}

if (!fs.existsSync(DIST)) {
  console.error('apply-cj-subids: dist/ not found — run after astro build.');
  process.exit(1);
}

const hostAlt = CJ_HOSTS.map(h => h.replace(/\./g, '\\.')).join('|');
// Matches a CJ click URL inside an href, capturing the whole URL.
const linkRe = new RegExp(`href="(https?://[^"]*(?:${hostAlt})[^"]*)"`, 'g');

const files = walk(DIST);
const perSid: Record<string, number> = {};
let stamped = 0, alreadyHad = 0;
let sample = '';

for (const file of files) {
  const sitePath = '/' + path.relative(DIST, file).replace(/index\.html$/, '').replace(/\.html$/, '/');
  const sid = sidForPath(sitePath);
  const before = fs.readFileSync(file, 'utf8');

  const after = before.replace(linkRe, (whole, url: string) => {
    if (/[?&](?:amp;)?sid=/.test(url)) { alreadyHad++; return whole; }
    const sep = url.includes('?') ? (url.includes('&amp;') ? '&amp;' : '&') : '?';
    stamped++;
    perSid[sid] = (perSid[sid] ?? 0) + 1;
    const next = `${url}${sep}sid=${sid}`;
    if (!sample) sample = `${sitePath}  →  …${next.slice(-96)}`;
    return `href="${next}"`;
  });

  if (after !== before) fs.writeFileSync(file, after);
}

console.log(`\n✅ CJ sub-IDs: ${stamped} link(s) stamped with sid=<page slug> across ${Object.keys(perSid).length} page(s).`);
if (alreadyHad) console.log(`   ${alreadyHad} link(s) already carried a sid and were left alone.`);
if (process.env.SHOW_SAMPLES && sample) console.log(`   sample: ${sample}`);

const top = Object.entries(perSid).sort((a, b) => b[1] - a[1]).slice(0, 8);
if (top.length) {
  console.log('   busiest pages:');
  for (const [sid, n] of top) console.log(`     ${String(n).padStart(4)}  ${sid}`);
}

// A CJ link with no sid is a click we cannot attribute — that is the whole point.
const missing: string[] = [];
for (const file of files) {
  const sitePath = '/' + path.relative(DIST, file).replace(/index\.html$/, '').replace(/\.html$/, '/');
  const s = fs.readFileSync(file, 'utf8');
  for (const m of s.matchAll(linkRe)) {
    if (!/[?&](?:amp;)?sid=/.test(m[1])) missing.push(`${sitePath} -> ${m[1].slice(0, 90)}`);
  }
}
if (missing.length) {
  console.error(`\n❌ ${missing.length} CJ link(s) still carry no sid:`);
  for (const u of missing.slice(0, 12)) console.error(`   ${u}`);
  process.exit(1);
}
console.log('✅ No CJ link left without a sub-ID.');
