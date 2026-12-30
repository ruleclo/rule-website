// What Cloudflare runs first. Shop pages are the same for every visitor, so they are
// answered from CachedSite's cache without running Next.js (the free plan allows
// 10 ms of CPU per request). Admin and API requests go straight to Next.js.
import { WorkerEntrypoint } from "cloudflare:workers";
import openNext from "../.open-next/worker.js";

export { DOQueueHandler } from "../.open-next/worker.js";

const VARY = "RSC, Next-Router-Prefetch, Next-Router-Segment-Prefetch";
const EDGE_CACHE = "public, max-age=3600, stale-while-revalidate=86400";
const BROWSER_CACHE = "public, max-age=0, must-revalidate";

/** Checks whether an event has started or ended (app/api/events/tick). Only the timer below may call it. */
const EVENTS_TICK = "/api/events/tick";

const isShopPage = (request, pathname) =>
  (request.method === "GET" || request.method === "HEAD") && !/^\/(admin|api|_next|cdn-cgi)(\/|$)/.test(pathname);

/** Runs the site for a shop page. Its cache is switched on in wrangler.jsonc ("exports"). */
export class CachedSite extends WorkerEntrypoint {
  async fetch(request) {
    const page = await openNext.fetch(request, this.env, this.ctx);
    const response = new Response(page.body, page);
    // The gateway already put everything the page varies on into the address.
    response.headers.set("Vary", "Accept-Encoding");
    const reusable = page.status === 200 && /s-maxage/.test(page.headers.get("Cache-Control") ?? "");
    response.headers.set("Cache-Control", reusable ? EDGE_CACHE : "private, no-store");
    return response;
  }

  /** Forgets every saved page. A cache can only be cleared from its own entrypoint. */
  async clear() {
    const result = await this.ctx.cache.purge({ purgeEverything: true });
    if (!result.success) throw new Error(JSON.stringify(result.errors));
  }
}

const gateway = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === "ruleclo.com") {
      url.hostname = "www.ruleclo.com";
      return Response.redirect(url.href, 308);
    }
    if (url.pathname.startsWith(EVENTS_TICK)) return new Response("Not found", { status: 404 });
    if (!isShopPage(request, url.pathname)) return openNext.fetch(request, env, ctx);

    // No cookies or ad tags (fbclid, utm_...) go in, so every visitor shares one copy.
    // Visit tracking reads those tags in the browser (lib/attribution.ts).
    // Host must stay: without it Next.js takes our own pages for another site.
    const headers = new Headers({ Host: url.host });
    const kind = [];
    for (const name of ["RSC", "Next-Router-Prefetch", "Next-Router-Segment-Prefetch"]) {
      const value = request.headers.get(name);
      if (value) {
        headers.set(name, value);
        kind.push(`${name}:${value}`);
      }
    }
    const search = url.search;
    url.search = kind.length ? `?_rsc=${encodeURIComponent(kind.join("|"))}` : "";

    const saved = await ctx.exports.CachedSite.fetch(
      new Request(url, { method: request.method, headers, redirect: "manual" }),
    );
    const response = new Response(saved.body, saved);
    response.headers.set("Vary", VARY);
    if (saved.status === 200 && saved.headers.get("Cache-Control") === EDGE_CACHE) {
      response.headers.set("Cache-Control", BROWSER_CACHE);
      const etag = saved.headers.get("ETag");
      if (etag && request.headers.get("If-None-Match")?.replace(/^W\//, "") === etag.replace(/^W\//, "")) {
        return new Response(null, { status: 304, headers: response.headers });
      }
    }
    // A redirect keeps the visitor's ad tags.
    const location = saved.headers.get("Location");
    if (location && search && !location.includes("?")) response.headers.set("Location", location + search);
    return response;
  },

  /** Every 5 minutes ("triggers" in wrangler.jsonc): starts and ends events on time. */
  async scheduled(_controller, env, ctx) {
    const result = await openNext.fetch(new Request(`https://www.ruleclo.com${EVENTS_TICK}`), env, ctx);
    if (!result.ok) console.error("[events] timer failed:", result.status);
    const { changed } = await result.json().catch(() => ({}));
    if (changed) console.log("[events] an event started, ended or changed: shop pages refreshed");
  },
};

export default gateway;
