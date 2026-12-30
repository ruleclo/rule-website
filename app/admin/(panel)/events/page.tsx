import type { Metadata } from "next";
import Link from "next/link";
import EventsList from "@/components/admin/EventsList";
import { requireAdmin } from "@/lib/admin-auth";
import { loadEvents } from "@/lib/admin-data";
import { buttonPrimary } from "@/lib/admin-ui";

export const metadata: Metadata = { title: "Events" };

export default async function AdminEventsPage() {
  const { supabase } = await requireAdmin();
  const { events, needsSetup, error } = await loadEvents(supabase);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.02em]">Events</h1>
          <p className="mt-1 max-w-xl text-sm text-black/55">
            Offers like a Christmas sale: a welcome screen, discounts, quantity deals and free delivery. They start and
            end by themselves, and your normal prices come back afterwards.
          </p>
        </div>
        {!needsSetup && !error && (
          <Link href="/admin/events/new" className={buttonPrimary}>
            + New event
          </Link>
        )}
      </div>

      {needsSetup ? (
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-medium">One quick database update is needed.</p>
          <p className="mt-1">
            In Supabase, open <strong>SQL Editor → New query</strong>, paste the contents of <code>supabase/events.sql</code>,
            click <strong>Run</strong>, then refresh this page.
          </p>
        </div>
      ) : error ? (
        <p className="mt-8 rounded-2xl bg-red-50 p-5 text-sm text-red-800">{error}</p>
      ) : (
        <EventsList events={events} />
      )}
    </div>
  );
}
