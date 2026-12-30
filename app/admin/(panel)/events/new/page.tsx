import type { Metadata } from "next";
import EventEditor from "@/components/admin/EventEditor";
import { requireAdmin } from "@/lib/admin-auth";
import { loadCategoryOptions, loadEventProducts, loadEvents, otherEvents } from "@/lib/admin-data";
import { DEFAULT_SETTINGS } from "@/lib/events";

export const metadata: Metadata = { title: "New event" };

const HOUR = 3_600_000;

export default async function NewEventPage() {
  const { supabase } = await requireAdmin();
  const [{ events }, products, categories] = await Promise.all([
    loadEvents(supabase),
    loadEventProducts(supabase),
    loadCategoryOptions(supabase),
  ]);
  // Starts at the next full hour in Nepal (UTC+5:45) and runs for a week.
  const offset = 5.75 * HOUR;
  const start = Math.ceil((new Date().getTime() + offset) / HOUR) * HOUR - offset;

  return (
    <EventEditor
      initial={{
        brand: "originals",
        name: "",
        status: "draft",
        startsAt: new Date(start).toISOString(),
        endsAt: new Date(start + 7 * 24 * HOUR).toISOString(),
        settings: DEFAULT_SETTINGS,
      }}
      products={products}
      categories={categories}
      others={otherEvents(events)}
    />
  );
}
