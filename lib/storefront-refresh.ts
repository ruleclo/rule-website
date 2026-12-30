import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { CATALOG_TAG } from "@/lib/catalog-server";
import { clearEdgeCache } from "@/lib/edge-cache";
import { writeShownEvents } from "@/lib/events-record";

/** Storefront pages are saved copies: rebuild them after an admin change, or when an event starts or ends. */
export function refreshStorefront() {
  revalidateTag(CATALOG_TAG);
  revalidatePath("/", "layout");
  // Last, so Cloudflare can't save a page again before the lines above count.
  after(clearEdgeCache);
}

/** Refreshes the shop once for a change found by eventsChanged(), and records it so it isn't repeated. */
export async function syncStorefrontWithEvents(changed: string | null) {
  if (changed === null) return;
  refreshStorefront();
  try {
    await writeShownEvents(changed);
  } catch (error) {
    // The next timer run refreshes once more.
    console.error("[events] change not recorded:", error);
  }
}
