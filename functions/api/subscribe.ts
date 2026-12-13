/**
 * Cloudflare Pages Function — /api/subscribe
 *
 * Proxies email subscriptions to Kit (formerly ConvertKit), routing each
 * signup to the FORM that carries the right lead magnet.
 * The API key is read from the CONVERTKIT_API_KEY environment secret
 * (set in Cloudflare Pages dashboard → Settings → Environment Variables).
 *
 * This keeps the key server-side — it never ships to the browser.
 *
 * ── Why a form per magnet (12 Dec 2026) ───────────────────────────────────
 * Sprint M posted every signup to one form and attached the magnet id as a
 * `magnet` custom field, so a delivery automation could branch and send the
 * right PDF. That branch could never run: Kit's pricing lists the visual
 * automation builder and email sequences as Creator-plan features, and this
 * account is on Free. Unlimited forms and a per-form opt-in incentive ARE on
 * Free, so each magnet now has its own form whose confirmation redirect points
 * straight at its own PDF. Delivery is configured in Kit; this file only picks
 * the form.
 */

/** Magnet id → Kit form id.
 *
 *  MIRROR, NOT SOURCE. The source of truth is `formId` on each record in
 *  src/data/lead-magnets.ts. It is copied here because a Pages Function is
 *  bundled separately from src/ and no function in this repo has ever imported
 *  across that boundary — an unproven import would put the live signup endpoint
 *  at risk for no reader benefit. scripts/validate-magnet-form-ids.ts reads both
 *  files and fails the build if they disagree, so the copy cannot drift silently.
 *
 *  Doubles as the allowlist: a magnet that is not a key here is ignored rather
 *  than trusted, because the value arrives from the browser and is input, not
 *  fact. An unknown or absent magnet falls back to DEFAULT_FORM. */
const MAGNET_FORMS: Record<string, string> = {
  'compression-cheat-sheet': '9359554',
  'simulator-checklist': '10323074',
};

/** Where a signup goes when the browser sends no magnet, or one we do not know.
 *  This is the compression cheat sheet's form — the magnet the large majority of
 *  the site's opt-ins offer — so a stale cached script that still posts only
 *  { email } behaves exactly as it did before this change. */
const DEFAULT_FORM = MAGNET_FORMS['compression-cheat-sheet'];

interface Env {
  CONVERTKIT_API_KEY: string;
}

export const onRequestPost: PagesFunction<Env> = async (ctx) => {
  // ── CORS for same-origin (belt-and-suspenders) ──
  const origin = ctx.request.headers.get('Origin') || '';
  if (origin && !origin.includes('cubicalgolfer.com') && !origin.includes('localhost')) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // ── Parse and validate input ──
  let body: { email?: string; magnet?: string };
  try {
    body = await ctx.request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const email = (body.email || '').trim().toLowerCase();
  // Which form this signup lands in. Allowlisted via MAGNET_FORMS, so a forged
  // value cannot post to an arbitrary form — it simply falls back to the default.
  const formId = MAGNET_FORMS[body.magnet || ''] || DEFAULT_FORM;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return new Response(JSON.stringify({ error: 'Invalid email address' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // ── Read API key from environment secret ──
  const apiKey = ctx.env.CONVERTKIT_API_KEY;
  if (!apiKey) {
    console.error('CONVERTKIT_API_KEY not set in environment');
    return new Response(JSON.stringify({ error: 'Server configuration error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // ── Forward to ConvertKit ──
  try {
    const ckResponse = await fetch(`https://api.convertkit.com/v3/forms/${formId}/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        api_key: apiKey,
        email: email,
        // No `fields` payload. The old `magnet` custom field existed only to
        // feed an automation this plan cannot run, and sending a field Kit does
        // not have defined is a needless way for a subscribe to fail. The form
        // itself now carries the magnet.
      }),
    });

    const ckData = await ckResponse.json();

    return new Response(JSON.stringify(ckData), {
      status: ckResponse.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Kit API error (form ' + formId + '):', err);
    return new Response(JSON.stringify({ error: 'Subscription service unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
