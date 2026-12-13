#!/usr/bin/env node
/**
 * validate-magnet-form-ids.ts — PRE-BUILD guard on the one unavoidable copy.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * Each lead magnet now subscribes to its own Kit form, because the Free plan
 * has no automations to branch a single form's delivery (Kit's pricing lists
 * the visual automation builder and email sequences as Creator features). The
 * mapping therefore has to be known in two places:
 *
 *   SOURCE  src/data/lead-magnets.ts      — `formId` on each LEAD_MAGNETS record
 *   MIRROR  functions/api/subscribe.ts    — MAGNET_FORMS
 *
 * They cannot be one place. A Cloudflare Pages Function is bundled separately
 * from src/, and no function in this repo has ever imported across that
 * boundary. Introducing the first such import to save two lines would put the
 * live signup endpoint on an untested bundling path, which is a bad trade.
 *
 * So the copy is allowed and GUARDED. Without this check, editing one and not
 * the other is a silent miscarriage: the build is green, the form still
 * accepts the subscriber, and they are simply sent the wrong PDF — or the old
 * one — with no error anywhere. That is the same failure shape as the shadow
 * files in validate-shadow-files.ts, and it gets the same treatment.
 *
 * Unlike a ratchet this is a HARD failure at any drift. There are two entries;
 * there is no legacy backlog to tolerate.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const SOURCE = join(ROOT, 'src/data/lead-magnets.ts');
const MIRROR = join(ROOT, 'functions/api/subscribe.ts');

for (const f of [SOURCE, MIRROR]) {
  if (!existsSync(f)) {
    console.error(`\n❌ Magnet form ids: expected file is missing — ${f}\n`);
    process.exit(1);
  }
}

/** Read `formId` out of each LEAD_MAGNETS record.
 *
 *  Records are delimited by their own two-space indent, exactly as in
 *  affiliate-links.ts. We slice record-by-record rather than running one regex
 *  over the whole file: a fixed character window around a key silently bleeds
 *  into the NEXT record, which has produced three wrong findings on this
 *  codebase already. */
function readSource(): Map<string, string> {
  const lines = readFileSync(SOURCE, 'utf8').split('\n');
  const out = new Map<string, string>();

  let key: string | null = null;
  let body: string[] = [];
  for (const line of lines) {
    const open = line.match(/^ {2}'([a-z0-9-]+)': \{$/);
    if (open) { key = open[1]; body = []; continue; }
    if (key && /^ {2}\},?$/.test(line)) {
      const m = body.join('\n').match(/^\s*formId:\s*'(\d+)'/m);
      if (!m) {
        console.error(`\n❌ Magnet form ids: LEAD_MAGNETS record '${key}' has no formId.`);
        console.error(`   Every magnet must name the Kit form it subscribes to.\n`);
        process.exit(1);
      }
      out.set(key, m[1]);
      key = null; body = [];
      continue;
    }
    if (key) body.push(line);
  }
  return out;
}

/** Read the MAGNET_FORMS object out of the Worker. */
function readMirror(): Map<string, string> {
  const src = readFileSync(MIRROR, 'utf8');
  const block = src.match(/const MAGNET_FORMS: Record<string, string> = \{([\s\S]*?)\n\};/);
  if (!block) {
    console.error(`\n❌ Magnet form ids: could not find MAGNET_FORMS in ${MIRROR}.`);
    console.error(`   The guard cannot read the mirror, so it cannot prove the two agree.\n`);
    process.exit(1);
  }
  const out = new Map<string, string>();
  for (const m of block[1].matchAll(/'([a-z0-9-]+)':\s*'(\d+)'/g)) out.set(m[1], m[2]);
  return out;
}

const source = readSource();
const mirror = readMirror();

if (source.size === 0) {
  console.error('\n❌ Magnet form ids: no LEAD_MAGNETS records parsed. Has the file shape changed?\n');
  process.exit(1);
}

const problems: string[] = [];

for (const [id, formId] of source) {
  if (!mirror.has(id)) {
    problems.push(`'${id}' is in LEAD_MAGNETS (form ${formId}) but missing from MAGNET_FORMS — signups for it would fall back to the default form and be sent the wrong PDF.`);
  } else if (mirror.get(id) !== formId) {
    problems.push(`'${id}' disagrees: lead-magnets.ts says form ${formId}, subscribe.ts says ${mirror.get(id)}.`);
  }
}
for (const [id, formId] of mirror) {
  if (!source.has(id)) {
    problems.push(`'${id}' is in MAGNET_FORMS (form ${formId}) but has no LEAD_MAGNETS record — the Worker would accept a magnet the site never offers.`);
  }
}

// The fallback must point at a form we actually know about.
const mirrorSrc = readFileSync(MIRROR, 'utf8');
const def = mirrorSrc.match(/const DEFAULT_FORM = MAGNET_FORMS\['([a-z0-9-]+)'\];/);
if (!def) {
  problems.push('DEFAULT_FORM is not derived from MAGNET_FORMS — a hardcoded fallback can outlive the id it points at.');
} else if (!mirror.has(def[1])) {
  problems.push(`DEFAULT_FORM points at '${def[1]}', which is not a key in MAGNET_FORMS.`);
}

// Nothing should still be posting to a hardcoded form id in the URL.
if (/forms\/\d+\/subscribe/.test(mirrorSrc)) {
  problems.push('subscribe.ts still builds a URL with a hardcoded numeric form id — routing must use the ${formId} binding.');
}

if (problems.length) {
  console.error('\n❌ Magnet form ids: source and mirror disagree.\n');
  for (const p of problems) console.error(`   • ${p}`);
  console.error(`\n   SOURCE  src/data/lead-magnets.ts    (formId on each record)`);
  console.error(`   MIRROR  functions/api/subscribe.ts  (MAGNET_FORMS)`);
  console.error(`   Fix both in the same commit. A mismatch does not fail at runtime —`);
  console.error(`   the subscriber is accepted and simply sent the wrong PDF.\n`);
  process.exit(1);
}

const pairs = [...source].map(([id, f]) => `${id}→${f}`).join(', ');
console.log(`✅ Magnet form ids: ${source.size} magnet(s) agree across lead-magnets.ts and subscribe.ts (${pairs}); fallback is '${def![1]}'.`);
