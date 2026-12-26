import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

type SiteExports = { CachedSite?: { clear(): Promise<void> } };

/** Clears Cloudflare's saved shop pages (cloudflare/worker.mjs) after an admin change. Never throws. */
export async function clearEdgeCache() {
  let site: SiteExports["CachedSite"];
  try {
    site = (getCloudflareContext().ctx as unknown as { exports?: SiteExports }).exports?.CachedSite;
  } catch {
    return; // Not running on Cloudflare (next dev).
  }
  try {
    await site?.clear();
  } catch (error) {
    // Pages then catch up by themselves within the hour.
    console.error("[cache] saved pages not cleared:", error);
  }
}
