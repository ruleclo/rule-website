import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Which events the saved shop pages were last refreshed for. Kept beside the page
 * cache and not in it: refreshing the shop clears the page cache, so a record in
 * there would vanish with it and the timer would refresh again every 5 minutes.
 * One per build, because a new build brings its own pages.
 */
type Store = { get(key: string): Promise<string | null>; put(key: string, value: string, options?: { expirationTtl: number }): Promise<void> };

const KEY = `events-shown/${process.env.OPEN_NEXT_BUILD_ID ?? "local"}`;
const KEEP_S = 90 * 86_400;

// Outside Cloudflare (next dev, next start) memory is enough.
const memory = new Map<string, string>();
const local: Store = {
  get: async (key) => memory.get(key) ?? null,
  put: async (key, value) => void memory.set(key, value),
};

function store(): Store {
  try {
    return (getCloudflareContext().env as unknown as { NEXT_INC_CACHE_KV?: Store }).NEXT_INC_CACHE_KV ?? local;
  } catch {
    return local;
  }
}

/** Null: nothing recorded for this build yet. */
export const readShownEvents = () => store().get(KEY);
export const writeShownEvents = (events: string) => store().put(KEY, events, { expirationTtl: KEEP_S });
