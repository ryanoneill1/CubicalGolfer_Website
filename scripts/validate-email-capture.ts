#!/usr/bin/env node
/**
 * validate-email-capture.ts — POST-BUILD guard on the signup forms.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 * On 23 December 2026 the glove sizing template shipped completely broken and
 * passed all 125 validators, a clean build, and four separate manual checks.
 *
 * The mechanism: BaseLayout.astro bound its submit handler by iterating a
 * HARDCODED list of id suffixes, `['', '-inline']`. Sprint AJ added a third
 * magnet rendered with idSuffix="-glove". That suffix was not in the list, so
 * no handler ever attached. With no handler there is no preventDefault, so the
 * browser did what browsers do with an un-intercepted form: a native GET submit
 * back to the same URL. The reader typed their address, pressed the button, and
 * the page reloaded as
 *
 *     /golf-glove-size-chart/?email=them%40example.com&website=
 *
 * No request reached /api/subscribe. No subscriber was created. No PDF was
 * delivered. The page looked perfect and the form looked perfect.
 *
 * Why nothing caught it, and why this guard reads dist/ rather than src/:
 * every existing check verified a PIECE — the page renders, the Kit form
 * exists, the PDF is on disk, the form id matches the mirror. All four were
 * true. The BEHAVIOUR was broken, and behaviour lives in the join between the
 * component and the layout script, which no single-file check can see. Same
 * structural class as validate-freshness-claims.ts (Sprint AC): the component
 * looked right and the rendered reality did not.
 *
 * The root cause is now gone — BaseLayout discovers forms with
 * `form[id^="email-form"]` instead of listing suffixes — so this guard's job is
 * to stop anyone reintroducing a list, and to catch the adjacent failure of a
 * form pointing at a magnet that does not exist.
 */
import fs from 'fs';
import path from 'path';

const DIST = 'dist';
const LAYOUT = 'src/layouts/BaseLayout.astro';
const MAGNETS = 'src/data/lead-magnets.ts';

const problems: string[] = [];

/* ── 1. The layout must DISCOVER forms, not enumerate them ── */
const layout = fs.readFileSync(LAYOUT, 'utf8');

if (!layout.includes('form[id^="email-form"]')) {
  problems.push(
    `${LAYOUT} no longer binds with the selector form[id^="email-form"]. ` +
    `Every signup form must be discovered from the DOM. Enumerating suffixes ` +
    `means a new magnet silently gets no handler and submits as a native GET.`,
  );
}

const hardcodedList = layout.match(/var\s+suffixes\s*=\s*\[/);
if (hardcodedList) {
  problems.push(
    `${LAYOUT} declares a hardcoded suffix list again (\`var suffixes = [\`). ` +
    `This is exactly what broke the glove template on 23 Dec 2026. Discover the ` +
    `forms instead.`,
  );
}

/* ── 2. Every rendered form must name a magnet that actually exists ── */
const magnetSrc = fs.readFileSync(MAGNETS, 'utf8');
const knownMagnets = new Set(
  [...magnetSrc.matchAll(/^  '([a-z0-9-]+)':\s*\{/gm)].map((m) => m[1]),
);

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

if (!fs.existsSync(DIST)) {
  console.error(`\n❌ Email capture: ${DIST}/ not found — run this after astro build.\n`);
  process.exit(1);
}

const pages = walk(DIST);
let formCount = 0;
const suffixesSeen = new Set<string>();
const magnetsSeen = new Set<string>();
const pagesWithForms = new Set<string>();

for (const file of pages) {
  const html = fs.readFileSync(file, 'utf8');
  const forms = [...html.matchAll(/<form[^>]*\bid="(email-form[^"]*)"[^>]*>/g)];
  if (!forms.length) continue;
  pagesWithForms.add(file);

  for (const [tag, id] of forms) {
    formCount++;
    suffixesSeen.add(id.slice('email-form'.length) || '(none)');

    const magnet = tag.match(/data-magnet="([^"]*)"/);
    if (!magnet) {
      problems.push(`${file}: <form id="${id}"> has no data-magnet, so the endpoint cannot tell which PDF to send.`);
      continue;
    }
    magnetsSeen.add(magnet[1]);
    if (!knownMagnets.has(magnet[1])) {
      problems.push(
        `${file}: <form id="${id}"> names magnet '${magnet[1]}', which is not a key in lead-magnets.ts. ` +
        `The subscriber is accepted and sent nothing.`,
      );
    }

    // The thank-you panel the handler reveals must be on the same page.
    const thanksId = `strip-thanks${id.slice('email-form'.length)}`;
    if (!html.includes(`id="${thanksId}"`)) {
      problems.push(
        `${file}: <form id="${id}"> has no matching #${thanksId} panel, so a successful signup shows the reader nothing.`,
      );
    }
  }
}

if (formCount === 0) {
  problems.push('No email capture forms found in the rendered build at all. Either the component stopped rendering or the id changed.');
}

/* ── Report ── */
if (problems.length) {
  console.error(`\n❌ Email capture: ${problems.length} problem(s).\n`);
  for (const p of problems.slice(0, 25)) console.error(`   • ${p}`);
  if (problems.length > 25) console.error(`   … and ${problems.length - 25} more`);
  console.error(
    `\n   A signup form that does not bind is the worst failure on this site: the\n` +
    `   reader pays with their email address and receives nothing, and no error\n` +
    `   appears anywhere. Fix before shipping.\n`,
  );
  process.exit(1);
}

console.log(
  `✅ Email capture: ${formCount} form(s) across ${pagesWithForms.size} page(s); ` +
  `suffixes [${[...suffixesSeen].sort().join(', ')}] all discovered by selector; ` +
  `magnets [${[...magnetsSeen].sort().join(', ')}] all exist and each has its thank-you panel.`,
);
