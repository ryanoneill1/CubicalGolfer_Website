/**
 * lead-magnets.ts — the single source for every email opt-in on the site.
 *
 * ── Why this file exists ───────────────────────────────────────────────────
 * Until Sprint M there was one magnet, and EmailCapture.astro had its copy
 * hardcoded: the sub-paragraph, the button and the confirmation all said
 * "cheat sheet". Worse, the browser posted only { email } and the Worker
 * forwarded only { api_key, email } to ConvertKit form 9359554, so every
 * signup from every page arrived identical and untagged. A second magnet would
 * have been delivered the first magnet's PDF and been impossible to measure.
 *
 * So: copy, file and form live here, one record per magnet. Add a magnet by
 * adding a record, not by editing a component.
 *
 * ── Delivery is a download, not an email (13 Dec 2026) ─────────────────────
 * The plan below — each form's own confirmation email carrying its own PDF
 * link — stopped being something to rely on when the signup moved to Kit's v4
 * API, the only interface this account's key works with. v4 adds subscribers
 * already active, so nobody has to click anything to be on the list. Delivery
 * therefore moved into the page: on a successful signup the form is replaced
 * by `thanks` plus a button to `file`. Hence `downloadLabel`. `file` is now
 * read by the SITE, not only by a Kit redirect.
 *
 * CORRECTION (13 Dec, from the live records): an earlier version of this note
 * said Kit sends no confirmation email on v4. Wrong — both forms have double
 * opt-in on, so Kit still emails "Important: confirm your subscription", and
 * the form-level subscription sits Unconfirmed until it is clicked. The PDF
 * arrives instantly regardless. Turning that email off is a switch in Kit,
 * not a change here.
 *
 * ── Why a form id rather than a custom field (12 Dec 2026) ─────────────────
 * Sprint M sent the magnet id to Kit as a `magnet` custom field so a delivery
 * AUTOMATION could branch on it and send the right PDF. That design cannot
 * work on this account: Kit's own pricing table lists "Visual automation
 * builder", "Automated email sequences" and "Kit MCP" as Creator-plan
 * features — Free: No. The branch had nowhere to run.
 *
 * What Free DOES include is unlimited forms and a per-form opt-in incentive.
 * So the magnet now selects a FORM, and each form carries its own confirmation
 * redirect straight to its own PDF. No automation, no custom field, no upgrade.
 * The delivery is configured in Kit, not here; this file only decides which
 * form a signup lands in.
 */
export interface LeadMagnet {
  /** Sent to ConvertKit as the `magnet` custom field. Keep kebab-case and stable. */
  id: string;
  heading: string;
  sub: string;
  button: string;
  /** Shown in place of the form after a successful subscribe. */
  thanks: string;
  /** Label on the download button shown beside `thanks`. */
  downloadLabel: string;
  /** Served from public/. The download button beside `thanks` points at this. */
  file: string;
  /** Optional override for the line under the form. Sprint AJ (23 Dec 2026).
   *  The shared default states the cadence but does not frame it as consent.
   *  A magnet built to grow a promo list needs to say plainly that signing up
   *  IS agreeing to be emailed. Left undefined on the existing two magnets on
   *  purpose: changing their copy would move 351 pages' content hashes and so
   *  their visible Updated dates, for a line nobody asked to change (#227). */
  consent?: string;
  /** The Kit form this magnet subscribes to. SOURCE OF TRUTH.
   *  Mirrored in functions/api/subscribe.ts. That mirror could now be collapsed
   *  — the endpoint is a bundled Worker and CAN import from src/ — but it is
   *  deliberately left alone while the signup path is being repaired, so that
   *  each fix can be tested on its own. The copy is guarded meanwhile:
   *  scripts/validate-magnet-form-ids.ts fails the build if the two ever
   *  disagree, so the duplication cannot drift silently. */
  formId: string;
}

export const LEAD_MAGNETS: Record<string, LeadMagnet> = {
  'compression-cheat-sheet': {
    id: 'compression-cheat-sheet',
    heading: 'Download the Golf Ball Compression Cheat Sheet',
    sub: 'One-page PDF: the single best pick in every category — rangefinder, GPS watch, ball, glove, putter — based on our on-course testing. Print it, take it to the store, and stop second-guessing.',
    button: 'Send Me the PDF →',
    thanks: "You're on the list — your cheat sheet is ready.",
    downloadLabel: 'Download the Cheat Sheet (PDF) →',
    file: '/downloads/compression-cheat-sheet.pdf',
    formId: '9359554',   // Kit "Cocoa form"
  },
  'glove-size-template': {
    id: 'glove-size-template',
    heading: 'Get the printable glove sizing template',
    sub: 'One page to print at 100%: lay your hand on it, read your hand circumference and middle finger length off the scale, and take the two numbers to any brand\u2019s chart. Built because FootJoy publishes no numeric size table at all and Nike\u2019s bands overlap.',
    button: 'Send Me the Template \u2192',
    thanks: "You're on the list \u2014 your template is ready.",
    downloadLabel: 'Download the Template (PDF) \u2192',
    file: '/downloads/golf-glove-sizing-template.pdf',
    consent: 'By entering your email you are agreeing to join our list, and we may email you about gear and deals around twice a month. Unsubscribe any time.',
    formId: '10372475',  // Kit "Glove Size Template", created 23 Dec 2026
  },
  'simulator-checklist': {
    id: 'simulator-checklist',
    heading: 'Before you buy — get the room-size and true-cost checklist',
    sub: 'One page: the minimum ceiling height and room depth for every launch monitor we have tested, plus what a working setup actually costs once the screen, projector, mat and software are in — using the prices we verify each sweep, not sticker prices.',
    button: 'Send Me the Checklist →',
    thanks: "You're on the list — your checklist is ready.",
    downloadLabel: 'Download the Checklist (PDF) →',
    file: '/downloads/home-simulator-room-size-and-true-cost-checklist.pdf',
    formId: '10323074',  // Kit "Simulator Checklist"
  },
};

/** Pages whose mid-article opt-in should offer the simulator checklist. */
const SIMULATOR_SLUG = /(simulator|launch-monitor|skytrak|mevo|rapsodo|mlm2pro|trackman|uneekor|foresight|square-golf|launch-pro|impact-screen|hitting-mat|hitting-net|projector|low-ceiling|indoor-golf|garage|basement)/;

/** Which magnet a given page should offer. Slug in, magnet out. */
export function magnetForSlug(slug: string): LeadMagnet {
  return SIMULATOR_SLUG.test(slug)
    ? LEAD_MAGNETS['simulator-checklist']
    : LEAD_MAGNETS['compression-cheat-sheet'];
}
