"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteEvent, duplicateEvent, endEvent } from "@/app/admin/actions";
import { useToast } from "@/components/admin/Toaster";
import { eventState, eventSummary, formatNepalTime, type EventState, type ShopEvent } from "@/lib/events";

const STATE: Record<EventState, { label: string; style: string }> = {
  live: { label: "Live", style: "bg-emerald-50 text-emerald-700" },
  scheduled: { label: "Scheduled", style: "bg-sky-50 text-sky-800" },
  draft: { label: "Draft", style: "bg-amber-50 text-amber-700" },
  ended: { label: "Ended", style: "bg-black/[0.05] text-black/55" },
};
const ORDER: EventState[] = ["live", "scheduled", "draft", "ended"];

type Result = { ok: boolean; error?: string; data?: { id: string } };

export default function EventsList({ events }: { events: ShopEvent[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; what: "end" | "delete" } | null>(null);
  const [, start] = useTransition();

  const run = (id: string, fn: () => Promise<Result>, done: string, detail: string, after?: (r: Result) => void) => {
    setBusy(id);
    start(async () => {
      let res: Result;
      try {
        res = await fn();
      } catch {
        res = { ok: false, error: "The connection dropped. Check your internet and try again." };
      }
      setBusy(null);
      setConfirm(null);
      if (!res.ok) return toast.error("That didn't work", res.error);
      toast.success(done, detail);
      after?.(res);
      router.refresh();
    });
  };

  if (events.length === 0) {
    return (
      <div className="mt-8 rounded-3xl border border-dashed border-black/15 bg-white p-8 text-center">
        <p className="font-medium">No events yet.</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-black/55">
          Create one from a Christmas, Dashain, New Year or Flash Sale template. Nothing shows in the shop until you publish it.
        </p>
      </div>
    );
  }

  const sorted = events
    .map((e) => ({ e, state: eventState(e) }))
    .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));

  return (
    <ul className="mt-8 divide-y divide-black/[0.06] rounded-3xl border border-black/[0.07] bg-white">
      {sorted.map(({ e, state }) => (
        <li key={e.id} className={`flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 ${busy === e.id ? "opacity-50" : ""}`}>
          <span aria-hidden className="h-11 w-11 shrink-0 rounded-xl" style={{ background: e.settings.look.background }} />
          <div className="min-w-0 flex-1 basis-60">
            <p className="flex flex-wrap items-center gap-2.5">
              <Link href={`/admin/events/${e.id}`} className="font-medium hover:underline">
                {e.name}
              </Link>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATE[state].style}`}>{STATE[state].label}</span>
            </p>
            <p className="mt-0.5 text-sm text-black/65">{eventSummary(e.settings)}</p>
            <p className="mt-0.5 text-xs text-black/55">
              {formatNepalTime(e.starts_at)} to {formatNepalTime(e.ends_at)}
            </p>
          </div>
          {confirm?.id === e.id ? (
            <div className="flex items-center gap-3 text-sm">
              <button
                type="button"
                disabled={busy === e.id}
                className="font-medium text-red-600 hover:underline"
                onClick={() =>
                  confirm.what === "end"
                    ? run(e.id, () => endEvent(e.id), `“${e.name}” ended`, "Normal prices are back.")
                    : run(e.id, () => deleteEvent(e.id), `“${e.name}” deleted`, "It's been permanently removed.")
                }
              >
                {confirm.what === "end" ? "End it now" : "Confirm delete"}
              </button>
              <button type="button" className="text-black/55 hover:underline" onClick={() => setConfirm(null)}>
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4 text-sm">
              {state === "live" && (
                <a href="/?offer=show" target="_blank" rel="noreferrer" className="font-medium hover:underline">
                  View on site
                </a>
              )}
              <Link href={`/admin/events/${e.id}`} className="font-medium hover:underline">
                Edit
              </Link>
              <button
                type="button"
                disabled={busy === e.id}
                className="text-black/60 hover:underline"
                onClick={() =>
                  run(e.id, () => duplicateEvent(e.id), `Copied “${e.name}”`, "The copy is a draft. Set its dates, then publish.", (r) =>
                    r.data && router.push(`/admin/events/${r.data.id}`),
                  )
                }
              >
                Duplicate
              </button>
              {state === "live" ? (
                <button type="button" className="text-red-600 hover:underline" onClick={() => setConfirm({ id: e.id, what: "end" })}>
                  End now
                </button>
              ) : (
                <button type="button" className="text-red-600 hover:underline" onClick={() => setConfirm({ id: e.id, what: "delete" })}>
                  Delete
                </button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
