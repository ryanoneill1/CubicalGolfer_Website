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
 * So: copy, file and tag live here, one record per magnet, and the `id` is the
 * value sent to ConvertKit in the `magnet` custom field. Add a magnet by adding
 * a record, not by editing a component.
 */
export interface LeadMagnet {
  /** Sent to ConvertKit as the `magnet` custom field. Keep kebab-case and stable. */
  id: string;
  heading: string;
  sub: string;
  button: string;
  /** Shown in place of the form after a successful subscribe. */
  thanks: string;
  /** Served from public/. The ConvertKit delivery email links to this. */
  file: string;
}

export const LEAD_MAGNETS: Record<string, LeadMagnet> = {
  'compression-cheat-sheet': {
    id: 'compression-cheat-sheet',
    heading: 'Download the Golf Ball Compression Cheat Sheet',
    sub: 'One-page PDF: the single best pick in every category — rangefinder, GPS watch, ball, glove, putter — based on 15+ rounds of on-course testing. Print it, take it to the store, and stop second-guessing.',
    button: 'Send Me the PDF →',
    thanks: 'Check your inbox — the cheat sheet is on its way!',
    file: '/downloads/compression-cheat-sheet.pdf',
  },
  'simulator-checklist': {
    id: 'simulator-checklist',
    heading: 'Before you buy — get the room-size and true-cost checklist',
    sub: 'One page: the minimum ceiling height and room depth for every launch monitor we have tested, plus what a working setup actually costs once the screen, projector, mat and software are in — using the prices we verify each sweep, not sticker prices.',
    button: 'Send Me the Checklist →',
    thanks: 'Check your inbox — the simulator checklist is on its way!',
    file: '/downloads/home-simulator-room-size-and-true-cost-checklist.pdf',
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
