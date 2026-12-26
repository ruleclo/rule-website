"use client";

import { useEffect, useRef, useState } from "react";
import { Check, MapPin, Search } from "@/components/icons";
import { DELIVERY_AREAS_PATH, indexAreas, searchAreas, suggestAreas, type IndexedArea } from "@/lib/delivery-areas";
import type { ShippingArea } from "@/lib/shipping";

const field =
  "w-full pl-10 pr-4 py-3 rounded-xl border border-[var(--color-ink)]/15 bg-white text-base sm:text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/35 outline-none focus:ring-2 focus:ring-[var(--brand)]/50 transition";

let areaIndex: Promise<IndexedArea[]> | null = null;

/** Downloads the area list once, the first time the customer needs it. */
async function loadAreas(find: (areas: IndexedArea[]) => ShippingArea[]): Promise<ShippingArea[] | null> {
  areaIndex ??= fetch(DELIVERY_AREAS_PATH).then(async (res) => {
    if (!res.ok) throw new Error(`Area list returned ${res.status}`);
    return indexAreas(await res.text());
  });
  try {
    return find(await areaIndex);
  } catch {
    areaIndex = null; // Try the download again next time.
    return null;
  }
}

/** Finds the customer's Upaya hub location, starting from the address they typed. */
export default function DeliveryAreaPicker({
  near,
  value,
  onChange,
}: {
  near: string;
  value: ShippingArea | null;
  onChange: (area: ShippingArea | null) => void;
}) {
  const [suggestions, setSuggestions] = useState<ShippingArea[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ShippingArea[]>([]);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const latestSearch = useRef(0);

  // The address is still being typed, so wait for a pause before suggesting.
  useEffect(() => {
    const address = near.trim();
    if (address.length < 4) {
      setSuggestions([]);
      return;
    }
    let current = true;
    const timer = setTimeout(async () => {
      const areas = await loadAreas((all) => suggestAreas(all, address));
      if (!current) return;
      setFailed(areas === null);
      setSuggestions(areas ?? []);
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [near]);

  useEffect(() => {
    const id = ++latestSearch.current;
    const term = query.trim();
    if (term.length < 2) {
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const areas = await loadAreas((all) => searchAreas(all, term));
      if (id !== latestSearch.current) return;
      setSearching(false);
      setResults(areas ?? []);
      setFailed(areas === null);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[var(--brand)] bg-[var(--brand)]/5 px-4 py-3">
        <span className="flex items-center gap-2 min-w-0 text-sm font-semibold text-[var(--color-ink)]">
          <Check size={15} className="text-[var(--brand)] shrink-0" />
          <span className="truncate">{value.title}</span>
          {value.hub && (
            <span className="hidden sm:inline shrink-0 text-[11px] font-normal text-[var(--color-ink-muted)]">{value.hub}</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="text-xs font-semibold text-[var(--brand)] hover:underline shrink-0"
        >
          Change
        </button>
      </div>
    );
  }

  const typing = query.trim().length >= 2;
  const options = typing ? results : suggestions;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-ink)]/40" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          placeholder="Search your area or city, e.g. Baneshwor"
          aria-label="Search hub location"
          className={field}
        />
      </div>

      {options.length > 0 && (
        <div className="rounded-xl border border-[var(--color-ink)]/10 divide-y divide-[var(--color-ink)]/8 max-h-56 overflow-y-auto">
          {!typing && (
            <p className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink)]/70">
              Suggested from your address
            </p>
          )}
          {options.map((option) => (
            <button
              key={option.areaId}
              type="button"
              onClick={() => onChange(option)}
              className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-sm text-[var(--color-ink)] hover:bg-[var(--brand)]/5 transition-colors"
            >
              <MapPin size={14} className="text-[var(--color-ink)]/40 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{option.title}</span>
              {option.hub && (
                <span className="max-w-[35%] truncate text-xs text-[var(--color-ink-muted)]">{option.hub}</span>
              )}
            </button>
          ))}
        </div>
      )}

      <p aria-live="polite" className="text-xs text-[var(--color-ink-muted)]">
        {failed
          ? "We couldn't load hub locations right now."
          : typing && searching
            ? "Searching…"
            : typing && options.length === 0
              ? "No matching location. Try a shorter name."
              : ""}
      </p>
    </div>
  );
}
