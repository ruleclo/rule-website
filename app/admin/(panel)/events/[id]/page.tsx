import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EventEditor from "@/components/admin/EventEditor";
import { requireAdmin } from "@/lib/admin-auth";
import { loadCategoryOptions, loadEventProducts, loadEvents, otherEvents } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Edit event" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  const [{ events }, products, categories] = await Promise.all([
    loadEvents(supabase),
    loadEventProducts(supabase),
    loadCategoryOptions(supabase),
  ]);
  const event = events.find((e) => e.id === id);
  if (!event) notFound();

  return (
    <EventEditor
      key={`${event.id}:${event.updated_at}`}
      initial={{
        id: event.id,
        brand: event.brand,
        name: event.name,
        status: event.status,
        startsAt: event.starts_at,
        endsAt: event.ends_at,
        settings: event.settings,
      }}
      products={products}
      categories={categories}
      others={otherEvents(events)}
    />
  );
}
