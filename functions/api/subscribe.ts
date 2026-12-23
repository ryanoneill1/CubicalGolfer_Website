/**
 * Subscribe handler — backs POST /api/subscribe
 *
 * Proxies email subscriptions to Kit (formerly ConvertKit), routing each
 * signup to the FORM that carries the right lead magnet.
 * The API key is read from the CONVERTKIT_API_KEY environment secret.
 * It stays server-side — it never ships to the browser.
 *
 * ── Why this is not a Pages Function any more (13 Dec 2026) ───────────────
 * It never was one, in effect. This file used to export `onRequestPost`, the
 * Cloudflare PAGES convention: drop a file in functions/ and the platform routes
 * to it. But this site does not deploy as Pages. .github/workflows/deploy.yml
 * runs `wrangler deploy`, which publishes a WORKER with static assets, and a
 * Workers deploy ignores functions/ completely. So the endpoint was never
 * uploaded and never executed: POST /api/subscribe returned a bare 405 from the
 * asset server, the browser handler in BaseLayout threw on !res.ok, reset the
 * button and reddened the field — the signup form looked like it did nothing,
 * because it did nothing. Every opt-in since this form shipped was lost.
 *
 * The fix is worker/index.ts, a real Worker entry point (`main` in
 * wrangler.toml) that calls the function below. The file stays here so the
 * diff stays small and scripts/validate-magnet-form-ids.ts keeps its path; the
 * export is now a plain handler with no Pages types, since the Pages type
 * `PagesFunction` was never even resolvable (@cloudflare/workers-types is not a
 * dependency) — nothing type-checked this file, which is part of why a dead
 * endpoint looked healthy for so long.
 *
 * ── Why Kit API v4 (13 Dec 2026) ──────────────────────────────────────────
 * This file used to POST api.convertkit.com/v3/forms/{id}/subscribe with the
 * key in the body. That is Kit's v3 interface, which Kit has deprecated and
 * will sunset, and v3 keys are a different thing from v4 keys: this account
 * issues only a v4 key (kit_...), and v3 answered it with
 * 401 "API Key not valid". So the call now goes to api.kit.com/v4 with the key
 * in an X-Kit-Api-Key header.
 *
 * v4 needs TWO calls where v3 needed one, because adding someone to a form
 * requires the subscriber to exist first:
 *   1. POST /v4/subscribers            — an upsert, safe to repeat
 *   2. POST /v4/forms/{form_id}/subscribers
 *
 * ── The consequence that changed the product (13 Dec 2026) ────────────────
 * v4 creates subscribers in state `active`, so they are on the list without
 * clicking anything. Delivery therefore moved into the browser: on success
 * this endpoint simply reports ok, and the page reveals a download button for
 * the magnet's own PDF. Ryan chose this over staying on v3 — instant delivery
 * converts better than confirm-then-wait.
 *
 * CORRECTION, from reading the live Kit records after the first real signups:
 * this file previously claimed v4 "does NOT send Kit's confirmation email".
 * That was wrong. Both forms have double opt-in switched on in Kit, and
 * adding a subscriber to such a form still triggers "Important: confirm your
 * subscription". So a signup gets the PDF instantly AND that email, and the
 * FORM-level subscription stays Unconfirmed until they click it, even though
 * the account-level record reads Confirmed. Harmless — the email's redirect
 * points at the same PDF — but it is a real duplicate, and switching the
 * forms' double opt-in off in Kit is what removes it. Nothing in this file
 * controls that.
 *
 * The trade-off, recorded honestly: account-level opt-in is no longer
 * confirmed by a click, and someone could enter an address that is not
 * theirs.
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
 *  src/data/lead-magnets.ts. It is copied here, and that copy is now the one
 *  thing in this file that could reasonably be collapsed: as a bundled Worker
 *  this module CAN import from src/, which was not true of the Pages Function
 *  it replaced. That is deliberately left for a follow-up — this sprint's job
 *  is to make a dead endpoint execute, and changing what it imports in the same
 *  change would muddy the test of whether the routing fix worked.
 *  scripts/validate-magnet-form-ids.ts reads both files and fails the build if
 *  they disagree, so the copy cannot drift silently in the meantime.
 *
 *  Doubles as the allowlist: a magnet that is not a key here is ignored rather
 *  than trusted, because the value arrives from the browser and is input, not
 *  fact. An unknown or absent magnet falls back to DEFAULT_FORM. */
const MAGNET_FORMS: Record<string, string> = {
  'compression-cheat-sheet': '9359554',
  'simulator-checklist': '10323074',
  'glove-size-template': '10372475',
};

/** Where a signup goes when the browser sends no magnet, or one we do not know.
 *  This is the compression cheat sheet's form — the magnet the large majority of
 *  the site's opt-ins offer — so a stale cached script that still posts only
 *  { email } behaves exactly as it did before this change. */
const DEFAULT_FORM = MAGNET_FORMS['compression-cheat-sheet'];

export interface SubscribeEnv {
  CONVERTKIT_API_KEY: string;
}

/** Handle one POST to /api/subscribe. Method checking is the caller's job
 *  (worker/index.ts); by the time we are here the request is a POST. */
export async function handleSubscribe(
  request: Request,
  env: SubscribeEnv,
): Promise<Response> {
  // ── CORS for same-origin (belt-and-suspenders) ──
  const origin = request.headers.get('Origin') || '';
  if (origin && !origin.includes('cubicalgolfer.com') && !origin.includes('localhost')) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // ── Parse and validate input ──
  let body: { email?: string; magnet?: string };
  try {
    body = (await request.json()) as { email?: string; magnet?: string };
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
  // ── Read API key from environment secret ──
  // DELIBERATELY BEFORE the email check, so that a deliberately-invalid email
  // tells the two failure modes apart from outside:
  //   500 = the key is missing          400 = the endpoint is healthy
  // That is what lets .github/workflows/deploy.yml probe this endpoint after
  // every deploy without creating a subscriber. Keep this ordering.
  const apiKey = env.CONVERTKIT_API_KEY;
  if (!apiKey) {
    console.error('CONVERTKIT_API_KEY not set in environment');
    return new Response(JSON.stringify({ error: 'Server configuration error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return new Response(JSON.stringify({ error: 'Invalid email address' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // ── Forward to Kit (v4) ──
  const KIT = 'https://api.kit.com/v4';
  const kitHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Kit-Api-Key': apiKey,
  };

  try {
    // 1. Upsert the subscriber. v4 will not attach an unknown address to a
    //    form, so this must succeed first. Repeat calls are harmless.
    const created = await fetch(`${KIT}/subscribers`, {
      method: 'POST',
      headers: kitHeaders,
      body: JSON.stringify({ email_address: email }),
    });
    if (!created.ok) {
      console.error('Kit create-subscriber failed', created.status, await created.text());
      return new Response(JSON.stringify({ error: 'Subscription failed' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 2. Attach them to the form that represents this magnet. This is what
    //    makes the signup countable per magnet inside Kit.
    const attached = await fetch(`${KIT}/forms/${formId}/subscribers`, {
      method: 'POST',
      headers: kitHeaders,
      body: JSON.stringify({ email_address: email }),
    });
    if (!attached.ok) {
      console.error('Kit add-to-form failed (form ' + formId + ')', attached.status, await attached.text());
      return new Response(JSON.stringify({ error: 'Subscription failed' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Deliberately minimal. The browser needs to know only that it worked;
    // it already knows which PDF to offer, from the magnet rendered into the
    // page. Passing Kit's subscriber object through would leak account detail
    // into the page for no benefit.
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Kit API error (form ' + formId + '):', err);
    return new Response(JSON.stringify({ error: 'Subscription service unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
