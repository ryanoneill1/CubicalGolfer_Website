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
  /** Served from public/. The Kit confirmation redirect points at this. */
  file: string;
  /** The Kit form this magnet subscribes to. SOURCE OF TRUTH.
   *  Mirrored in functions/api/subscribe.ts because a Pages Function is bundled
   *  separately from src/ and no function here has ever imported across that
   *  boundary; an unproven import would risk the live signup endpoint. The copy
   *  is guarded: scripts/validate-magnet-form-ids.ts fails the build if the two
   *  ever disagree, so the duplication cannot drift silently. */
  formId: string;
}

export const LEAD_MAGNETS: Record<string, LeadMagnet> = {
  'compression-cheat-sheet': {
    id: 'compression-cheat-sheet',
    heading: 'Download the Golf Ball Compression Cheat Sheet',
    sub: 'One-page PDF: the single best pick in every category — rangefinder, GPS watch, ball, glove, putter — based on 15+ rounds of on-course testing. Print it, take it to the store, and stop second-guessing.',
    button: 'Send Me the PDF →',
    thanks: 'Check your inbox — the cheat sheet is on its way!',
    file: '/downloads/compression-cheat-sheet.pdf',
    formId: '9359554',   // Kit "Cocoa form"
  },
  'simulator-checklist': {
    id: 'simulator-checklist',
    heading: 'Before you buy — get the room-size and true-cost checklist',
    sub: 'One page: the minimum ceiling height and room depth for every launch monitor we have tested, plus what a working setup actually costs once the screen, projector, mat and software are in — using the prices we verify each sweep, not sticker prices.',
    button: 'Send Me the Checklist →',
    thanks: 'Check your inbox — the simulator checklist is on its way!',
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
