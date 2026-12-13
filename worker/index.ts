/**
 * Worker entry point — the `main` named in wrangler.toml.
 *
 * ── Why this file exists (13 Dec 2026) ────────────────────────────────────
 * This site deploys with `wrangler deploy`, i.e. as a WORKER that serves static
 * assets, not as Cloudflare Pages. Before this file, wrangler.toml declared only
 * [assets] and no `main`, so there was no code in the deployment at all: every
 * request was answered by the asset server and nothing else. That is why
 * functions/api/subscribe.ts never ran — functions/ is a PAGES convention and a
 * Workers deploy does not look at it. The email capture form posted to
 * /api/subscribe, got a bare 405 from the asset server, and silently failed for
 * every visitor who ever filled it in.
 *
 * ── Why it is shaped so defensively ───────────────────────────────────────
 * Adding `main` changes the deployment shape of a live site, so the blast radius
 * is kept as close to zero as the platform allows:
 *
 *   • assets.run_worker_first = ["/api/*"] means this script is invoked FIRST
 *     only for /api/ paths. Every other URL — all 351 pages, every image, PDF,
 *     sitemap and redirect — keeps the exact asset-first path it has today and
 *     never enters this code.
 *   • Cloudflare also invokes fetch() when a request matches no asset at all.
 *     That case is handed straight back to env.ASSETS.fetch(request), which
 *     applies the configured not_found_handling ("404-page"), so unknown URLs
 *     still render the real 404 page rather than anything this file invents.
 *
 * Keep it that way. Anything added here runs in front of a working static site.
 */

import { handleSubscribe, type SubscribeEnv } from '../functions/api/subscribe';

export interface Env extends SubscribeEnv {
  /** Static assets for this same Worker version — see the [assets] binding. */
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === '/api/subscribe') {
      if (request.method !== 'POST') {
        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
          status: 405,
          headers: { ...JSON_HEADERS, Allow: 'POST' },
        });
      }
      return handleSubscribe(request, env);
    }

    // Any other path that reached this script matched no asset. Let the asset
    // server answer it so not_found_handling stays in charge of 404s.
    return env.ASSETS.fetch(request);
  },
};
