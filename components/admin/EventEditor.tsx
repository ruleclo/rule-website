"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { saveEvent, type EventInput } from "@/app/admin/actions";
import { PopupCard, WelcomeCard } from "@/components/EventCards";
import MediaPicker from "@/components/admin/MediaPicker";
import { useToast } from "@/components/admin/Toaster";
import type { CategoryOption, EventProduct } from "@/lib/admin-data";
import { buttonPrimary, buttonSecondary, inputClass, labelClass } from "@/lib/admin-ui";
import { formatNpr } from "@/lib/currency";
import { EVENT_TEMPLATES, DEFAULT_SETTINGS, eventPrice, eventState, fromNepalInput, inScope, toNepalInput, type EventSettings } from "@/lib/events";
import { cloudinarySource } from "@/lib/image";

function Section({ title, hint, on, onToggle, children }: { title: string; hint?: string; on?: boolean; onToggle?: (on: boolean) => void; children?: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-black/[0.07] bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-black/55">{hint}</p>}
        </div>
        {onToggle && <Switch label={title} on={on === true} onChange={onToggle} />}
      </div>
      {(!onToggle || on) && children && <div className="mt-4 flex flex-col gap-4">{children}</div>}
    </section>
  );
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current`}
      // Fixed colours: they must read on the light and the dark admin.
      style={{ background: on ? "#16A34A" : "#8A8A8A" }}
    >
      <span className={`absolute left-1 top-1 h-5 w-5 rounded-full transition-transform ${on ? "translate-x-5" : ""}`} style={{ background: "#FFFFFF" }} />
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className={labelClass}>{label}</span>
      {children}
      {hint && <span className="text-[11px] text-black/55">{hint}</span>}
    </label>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
            value === o.value ? "border-[#111111] bg-[#111111] text-white" : "border-black/12 bg-white hover:border-black/30"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function NumberInput({ value, onChange, unit, ...rest }: { value: number; onChange: (n: number) => void; unit?: string; min?: number; max?: number; placeholder?: string; "aria-label"?: string }) {
  return (
    <span className="relative block">
      <input
        {...rest}
        type="number"
        step="1"
        className={`${inputClass} ${unit ? "pr-14" : ""}`}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
      />
      {unit && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-black/55">{unit}</span>}
    </span>
  );
}

/** Contrast between two colours (WCAG), to warn about text that's hard to read. */
function contrast(a: string, b: string) {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Shows children drawn at a real screen size, scaled down to fit. */
function Frame({ width, height, scale, children }: { width: number; height: number; scale: number; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-black/10" style={{ width: width * scale, height: height * scale }}>
      <div inert className="bg-[#1c1c1c]" style={{ width, height, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        {children}
      </div>
    </div>
  );
}

/** Another published event, to warn about overlapping dates. */
export type OtherEvent = { id: string; name: string; startsAt: string; endsAt: string };

export default function EventEditor({
  initial,
  products,
  categories,
  others,
}: {
  initial: EventInput;
  products: EventProduct[];
  categories: CategoryOption[];
  others: OtherEvent[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [event, setEvent] = useState(initial);
  const [dates, setDates] = useState({ start: toNepalInput(initial.startsAt), end: toNepalInput(initial.endsAt) });
  const [query, setQuery] = useState("");
  const [groupValue, setGroupValue] = useState(NaN);
  const [pickerFor, setPickerFor] = useState<"card" | "image" | null>(null);
  const [device, setDevice] = useState<"phone" | "computer">("phone");
  const [saving, start] = useTransition();

  const s = event.settings;
  const uploads = s.look.design === "upload";
  const set = <K extends keyof EventSettings>(key: K, value: Partial<EventSettings[K]>) =>
    setEvent((prev) => ({ ...prev, settings: { ...prev.settings, [key]: { ...prev.settings[key], ...value } } }));

  const startsAt = fromNepalInput(dates.start);
  const endsAt = fromNepalInput(dates.end);
  const state = eventState({ status: initial.status, starts_at: initial.startsAt, ends_at: initial.endsAt });

  const dirty = useMemo(
    () => JSON.stringify([event, dates]) !== JSON.stringify([initial, { start: toNepalInput(initial.startsAt), end: toNepalInput(initial.endsAt) }]),
    [event, dates, initial],
  );
  useEffect(() => {
    if (!dirty || saving) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  const applyTemplate = (key: string) => {
    const t = EVENT_TEMPLATES.find((x) => x.key === key)!;
    setEvent((prev) => ({
      ...prev,
      name: t.name,
      settings: {
        ...prev.settings,
        look: { ...DEFAULT_SETTINGS.look, image: prev.settings.look.image, card: prev.settings.look.card, design: t.key === "blank" ? "upload" : "built", ...t.look },
        popup: { ...prev.settings.popup, text: t.popup },
        bar: { ...prev.settings.bar, text: t.bar },
      },
    }));
  };

  const togglePick = (ids: string[], on: boolean) => {
    const next = on ? [...new Set([...s.scope.products, ...ids])] : s.scope.products.filter((id) => !ids.includes(id));
    set("scope", { products: next });
    // Unticked products leave their group too.
    if (!on) set("discount", { overrides: Object.fromEntries(Object.entries(s.discount.overrides).filter(([id]) => next.includes(id))) });
  };
  const setOverride = (id: string, value: number) => {
    const overrides = { ...s.discount.overrides };
    if (Number.isFinite(value)) overrides[id] = value;
    else delete overrides[id];
    set("discount", { overrides });
  };

  const q = query.trim().toLowerCase();
  const found = products.filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  // Products with their own discount, grouped by it. A new group is made from the
  // ticked products that aren't in one yet, so it never changes an earlier group.
  const picked = products.filter((p) => s.scope.products.includes(p.id));
  const ungrouped = picked.filter((p) => s.discount.overrides[p.id] === undefined);
  const groups = [...new Set(picked.flatMap((p) => s.discount.overrides[p.id] ?? []))]
    .sort((a, b) => b - a)
    .map((value) => ({ value, items: picked.filter((p) => s.discount.overrides[p.id] === value) }));
  const amountOff = (value: number) => (s.discount.unit === "percent" ? `${value}% off` : `Rs ${value} off`);
  const nameList = (items: EventProduct[]) =>
    items.slice(0, 3).map((p) => p.name).join(", ") + (items.length > 3 ? ` and ${items.length - 3} more` : "");

  const addGroup = () => {
    if (s.discount.unit === "percent" ? !(groupValue >= 1 && groupValue <= 95) : !(groupValue >= 1))
      return toast.error("Check the discount", s.discount.unit === "percent" ? "Type a number between 1 and 95." : "Type at least Rs 1.");
    set("discount", { overrides: { ...s.discount.overrides, ...Object.fromEntries(ungrouped.map((p) => [p.id, groupValue])) } });
    // Ready for the next group.
    setGroupValue(NaN);
    setQuery("");
  };
  const removeGroup = (items: EventProduct[]) => {
    const overrides = { ...s.discount.overrides };
    for (const p of items) delete overrides[p.id];
    set("discount", { overrides });
  };
  const overlapping = others.filter(
    (o) => o.id !== event.id && startsAt && endsAt && Date.parse(o.startsAt) < Date.parse(endsAt) && Date.parse(o.endsAt) > Date.parse(startsAt),
  );
  const allFound = found.length > 0 && found.every((p) => s.scope.products.includes(p.id));

  // Old and new price of every product the discount covers.
  const checks = s.discount.on
    ? products
        .filter((p) => inScope(s.scope, p))
        .map((p) => {
          const next = eventPrice(s, p);
          const full = p.oldPrice && p.oldPrice > p.price ? p.oldPrice : p.price;
          return { p, next, full, off: next === null ? 0 : Math.round((1 - next / full) * 100) };
        })
    : [];
  const unchanged = checks.filter((c) => c.next === null).length;
  const steep = checks.filter((c) => c.off > 50).length;

  const save = (status: "draft" | "published") => {
    if (!startsAt || !endsAt) return toast.error("Couldn't save", "Choose when the event starts and ends.");
    start(async () => {
      let res: Awaited<ReturnType<typeof saveEvent>>;
      try {
        res = await saveEvent({ ...event, status, startsAt, endsAt });
      } catch {
        return toast.error("Couldn't save", "The connection dropped. Check your internet and try again. Your changes are still here.");
      }
      if (!res.ok) return toast.error("Couldn't save", res.error);
      if (status === "draft") toast.success(`“${event.name.trim()}” saved as a draft`, "Customers can't see it.");
      else if (Date.parse(startsAt) <= Date.now()) toast.success(`“${event.name.trim()}” is live`, "The shop is showing it now.", { action: { label: "View on site", href: "/?offer=show", external: true } });
      else toast.success(`“${event.name.trim()}” is scheduled`, "It starts by itself, within about 5 minutes of the time you set.");
      router.push("/admin/events");
      router.refresh();
    });
  };

  const lowContrast = contrast(s.look.background, s.look.color) < 4.5 || contrast(s.look.background, s.look.accent) < 3;

  return (
    <div className="mx-auto max-w-6xl pb-28">
      <Link href="/admin/events" className="text-sm text-black/55 hover:text-black">
        ← Events
      </Link>
      <h1 className="mt-1 font-display text-3xl font-semibold tracking-[-0.02em]">{event.id ? event.name || "Untitled event" : "New event"}</h1>

      {!event.id && (
        <div className="mt-5">
          <p className="text-sm text-black/60">Start from a ready-made design, or choose Blank to upload your own card. You can change everything afterwards.</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {EVENT_TEMPLATES.map((t) => (
              <button key={t.key} type="button" onClick={() => applyTemplate(t.key)} className={buttonSecondary}>
                <span aria-hidden className="h-3.5 w-3.5 rounded-full" style={{ background: t.look.background ?? "#d4d4d4" }} />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Name and dates">
            <Field label="Event name" hint="Only you see this.">
              <input className={inputClass} maxLength={80} value={event.name} placeholder="Christmas Offer" onChange={(e) => setEvent({ ...event, name: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts (Nepal time)">
                <input type="datetime-local" className={inputClass} value={dates.start} onChange={(e) => setDates({ ...dates, start: e.target.value })} />
              </Field>
              <Field label="Ends (Nepal time)">
                <input type="datetime-local" className={inputClass} value={dates.end} onChange={(e) => setDates({ ...dates, end: e.target.value })} />
              </Field>
            </div>
            {overlapping.length > 0 && (
              <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Runs at the same time as {overlapping.map((o) => `“${o.name}”`).join(", ")}. Where both discount a product, customers get the lower
                price. Only one popup and one top bar can show: the ones from the event that starts later.
              </p>
            )}
          </Section>

          <Section title="Products in this event" hint="The discount and the quantity deal below apply to these.">
            <Choice
              label="Products in this event"
              value={s.scope.kind}
              onChange={(kind) => set("scope", { kind })}
              options={[
                { value: "all", label: "Whole shop" },
                { value: "categories", label: "Categories" },
                { value: "products", label: "Choose products" },
              ]}
            />
            {s.scope.kind === "categories" && (
              <div className="flex flex-wrap gap-x-6 gap-y-3">
                {categories.map((c) => (
                  <label key={c.slug} className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#111111]"
                      checked={s.scope.categories.includes(c.slug)}
                      onChange={(e) =>
                        set("scope", { categories: e.target.checked ? [...s.scope.categories, c.slug] : s.scope.categories.filter((x) => x !== c.slug) })
                      }
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            )}
            {s.scope.kind === "products" && (
              <div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <input type="search" aria-label="Search products" className={`${inputClass} sm:max-w-xs`} value={query} placeholder="Search name or category" onChange={(e) => setQuery(e.target.value)} />
                  <button type="button" disabled={found.length === 0} onClick={() => togglePick(found.map((p) => p.id), !allFound)} className="text-sm font-medium hover:underline disabled:opacity-50">
                    {allFound ? "Clear" : "Select"} {q ? "these" : "all"} ({found.length})
                  </button>
                  <span className="ml-auto text-sm text-black/60" aria-live="polite">
                    {s.scope.products.length} selected
                  </span>
                </div>
                {s.discount.on ? (
                  <div className="mt-3 rounded-2xl bg-black/[0.03] px-4 py-3 text-sm">
                    <p className="font-medium">Groups with their own discount</p>
                    {groups.length > 0 && (
                      <ul className="mt-2 divide-y divide-black/[0.06]">
                        {groups.map((g) => (
                          <li key={g.value} className="flex items-baseline gap-3 py-2">
                            <strong className="w-24 shrink-0 font-semibold">{amountOff(g.value)}</strong>
                            <span className="min-w-0 flex-1 text-black/65">{nameList(g.items)}</span>
                            <button type="button" aria-label={`Remove the ${amountOff(g.value)} group`} className="shrink-0 text-black/60 hover:underline" onClick={() => removeGroup(g.items)}>
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span className="w-28">
                        <NumberInput aria-label="Group discount" min={1} unit={s.discount.unit === "percent" ? "%" : "Rs"} value={groupValue} onChange={setGroupValue} />
                      </span>
                      <button type="button" className={buttonSecondary} disabled={ungrouped.length === 0 || !Number.isFinite(groupValue)} onClick={addGroup}>
                        {groups.length > 0 ? "Add another group" : "Make a group"} ({ungrouped.length})
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-black/60" aria-live="polite">
                      {ungrouped.length > 0
                        ? `In this group: ${nameList(ungrouped)}. Without a group they get the event's ${Number.isFinite(s.discount.value) ? amountOff(s.discount.value) : "discount"}.`
                        : `Tick the products for ${groups.length > 0 ? "the next" : "a"} group below, then type its discount here.`}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-black/60">Turn on Discount below to give products or groups their own discount.</p>
                )}
                <ul className="mt-3 max-h-96 divide-y divide-black/[0.06] overflow-y-auto rounded-2xl border border-black/[0.08]">
                  {found.map((p) => {
                    const on = s.scope.products.includes(p.id);
                    return (
                      <li key={p.id} className="flex items-center gap-3 px-3.5 py-2.5">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                          <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#111111]" checked={on} onChange={(e) => togglePick([p.id], e.target.checked)} />
                          <span className="relative h-11 w-9 shrink-0 overflow-hidden rounded-lg bg-black/[0.05]">
                            {p.image && <Image src={cloudinarySource(p.image)} alt="" fill sizes="36px" className="object-cover" unoptimized={p.image.startsWith("/")} />}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{p.name}</span>
                            <span className="block truncate text-xs text-black/55">
                              {formatNpr(p.price)} · {p.category}
                              {!p.published && " · hidden draft"}
                            </span>
                          </span>
                        </label>
                        {on && s.discount.on && (
                          <span className="w-28 shrink-0">
                            <NumberInput
                              aria-label={`Own discount for ${p.name}`}
                              min={1}
                              unit={s.discount.unit === "percent" ? "%" : "Rs"}
                              value={s.discount.overrides[p.id] ?? NaN}
                              placeholder={Number.isFinite(s.discount.value) ? String(s.discount.value) : ""}
                              onChange={(n) => setOverride(p.id, n)}
                            />
                          </span>
                        )}
                      </li>
                    );
                  })}
                  {found.length === 0 && <li className="px-4 py-8 text-center text-sm text-black/55">No products match.</li>}
                </ul>
                {s.discount.on && (
                  <p className="mt-2 text-xs text-black/55">Type a number beside a product to give it its own discount. Leave it empty to use the event&apos;s.</p>
                )}
              </div>
            )}
          </Section>

          <Section title="Discount" hint="Shown as a crossed-out price in the shop." on={s.discount.on} onToggle={(on) => set("discount", { on })}>
            <Choice
              label="Kind of discount"
              value={s.discount.unit}
              // Each product's own amount was in the other unit.
              onChange={(unit) => unit !== s.discount.unit && set("discount", { unit, overrides: {} })}
              options={[
                { value: "percent", label: "% off" },
                { value: "amount", label: "Rs off" },
              ]}
            />
            <div className="max-w-52">
              <Field label={s.discount.unit === "percent" ? "Percent off" : "Rupees off each piece"}>
                <NumberInput min={1} max={s.discount.unit === "percent" ? 95 : undefined} unit={s.discount.unit === "percent" ? "%" : "Rs"} value={s.discount.value} onChange={(value) => set("discount", { value })} />
              </Field>
            </div>
            <details className="rounded-2xl bg-black/[0.03] px-4 py-3 text-sm">
              <summary className="font-medium">Check prices ({checks.length})</summary>
              <ul className="mt-3 max-h-80 divide-y divide-black/[0.06] overflow-y-auto">
                {checks.map(({ p, next, full, off }) => (
                  <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2 pr-2">
                    <span className="min-w-0 truncate">{p.name}</span>
                    {next === null ? (
                      <span className="text-black/60">
                        {formatNpr(p.price)}, {p.price < full ? "already lower" : "no change"}
                      </span>
                    ) : (
                      <span className="tabular-nums">
                        <span className="text-black/55 line-through">{formatNpr(full)}</span> <strong className="font-semibold">{formatNpr(next)}</strong>{" "}
                        <span className={off > 50 ? "font-medium text-red-700" : "text-black/60"}>{off}% off</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
            {steep > 0 && (
              <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {steep === 1 ? "1 product is" : `${steep} products are`} more than 50% off. Open “Check prices” to make sure that&apos;s right.
              </p>
            )}
            {unchanged > 0 && (
              <p className="text-xs text-black/60">
                {unchanged === 1 ? "1 product stays" : `${unchanged} products stay`} at the current price, because it&apos;s already as low or the discount is bigger than the price.
              </p>
            )}
          </Section>

          <Section title="Quantity deal" hint="Like “buy 3, save 10%”. Counts any mix of the event's products." on={s.deal.on} onToggle={(on) => set("deal", { on })}>
            <div className="grid max-w-md gap-4 sm:grid-cols-2">
              <Field label="Buy at least">
                <NumberInput min={2} max={50} unit="pieces" value={s.deal.minQty} onChange={(minQty) => set("deal", { minQty })} />
              </Field>
              <Field label="Save">
                <NumberInput min={1} max={95} unit="%" value={s.deal.percent} onChange={(percent) => set("deal", { percent })} />
              </Field>
            </div>
            <p className="text-xs text-black/60">
              Every one of the event&apos;s products in the bag gets the saving.
              {s.discount.on && " It comes off the price shown, so it's on top of this event's discount and any sale."}
            </p>
          </Section>

          <Section title="Free delivery" on={s.freeDelivery.on} onToggle={(on) => set("freeDelivery", { on })} hint="Normally orders over NPR 5,000 are free.">
            <Choice
              label="Which orders get free delivery"
              value={s.freeDelivery.minSubtotal === 0 ? "every" : "over"}
              onChange={(v) => set("freeDelivery", { minSubtotal: v === "every" ? 0 : 2000 })}
              options={[
                { value: "every", label: "Every order" },
                { value: "over", label: "Orders over an amount" },
              ]}
            />
            {s.freeDelivery.minSubtotal !== 0 && (
              <div className="max-w-52">
                <Field label="Order amount" hint={s.freeDelivery.minSubtotal >= 5000 ? "Orders over NPR 5,000 are already free, so this changes nothing." : undefined}>
                  <NumberInput min={1} unit="Rs" value={s.freeDelivery.minSubtotal} onChange={(minSubtotal) => set("freeDelivery", { minSubtotal: minSubtotal === 0 ? NaN : minSubtotal })} />
                </Field>
              </div>
            )}
            <p className="text-xs text-black/60">You pay the courier for these orders. This covers the whole shop, not only the products above.</p>
          </Section>

          <Section title="Welcome popup" hint="Opens over the home page once for each visitor. They can close it." on={s.welcome.on} onToggle={(on) => set("welcome", { on })}>
            <Choice
              label="How to make the card"
              value={s.look.design}
              onChange={(design) => set("look", { design })}
              options={[
                { value: "upload", label: "Upload my own card" },
                { value: "built", label: "Design it here" },
              ]}
            />
            {uploads ? (
              <>
                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-black/20 p-4">
                  {s.look.card && (
                    <Image
                      src={cloudinarySource(s.look.card.url)}
                      alt="Your card"
                      width={s.look.card.width}
                      height={s.look.card.height}
                      sizes="160px"
                      className="h-40 w-auto max-w-40 rounded-xl object-contain"
                      unoptimized={s.look.card.url.startsWith("/")}
                    />
                  )}
                  <div className="flex min-w-48 flex-1 flex-col items-start gap-2">
                    <button type="button" className={s.look.card ? buttonSecondary : buttonPrimary} onClick={() => setPickerFor("card")}>
                      {s.look.card ? "Change card" : "Upload card"}
                    </button>
                    <p className="text-xs text-black/60">
                      Shown whole, exactly as you made it. A tall picture works best on phones, about 1080 × 1500 pixels.
                    </p>
                    {s.look.card && (
                      <button type="button" className="text-sm text-red-600 hover:underline" onClick={() => set("look", { card: null })}>
                        Remove card
                      </button>
                    )}
                  </div>
                </div>
                <label className="flex items-center gap-2.5 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-[#111111]" checked={s.look.cardButton} onChange={(e) => set("look", { cardButton: e.target.checked })} />
                  Add a button under the card (tapping the picture works too)
                </label>
              </>
            ) : (
              <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Greeting" hint="Handwritten line at the top. Optional.">
                <input className={inputClass} maxLength={32} value={s.look.greeting} placeholder="Happy New Year" onChange={(e) => set("look", { greeting: e.target.value })} />
              </Field>
              <Field label="Big text" hint="Very large and gold. Optional.">
                <input className={inputClass} maxLength={12} value={s.look.big} placeholder="2027 or 20% OFF" onChange={(e) => set("look", { big: e.target.value })} />
              </Field>
            </div>
            <Field label="Text on the welcome screen" hint="Up to 44 letters is shown as a banner line.">
              <textarea className={`${inputClass} min-h-20 resize-y`} maxLength={240} value={s.look.text} onChange={(e) => set("look", { text: e.target.value })} />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              {s.look.image && (
                <span className="relative h-20 w-16 overflow-hidden rounded-xl bg-black/[0.05]">
                  <Image src={cloudinarySource(s.look.image)} alt="Event photo" fill sizes="64px" className="object-cover" unoptimized={s.look.image.startsWith("/")} />
                </span>
              )}
              <button type="button" className={buttonSecondary} onClick={() => setPickerFor("image")}>
                {s.look.image ? "Change photo" : "Add a photo"}
              </button>
              {s.look.image && (
                <button type="button" className="text-sm text-red-600 hover:underline" onClick={() => set("look", { image: null })}>
                  Remove photo
                </button>
              )}
            </div>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#111111]" checked={s.look.lights} onChange={(e) => set("look", { lights: e.target.checked })} />
              Hang a string of lights along the top
            </label>
              </>
            )}
            <div className="flex flex-col gap-1.5">
              <span className={labelClass}>Effect around the card</span>
              <Choice
                label="Effect on the welcome screen"
                value={s.look.effect}
                onChange={(effect) => set("look", { effect })}
                options={[
                  { value: "none", label: "None" },
                  { value: "snow", label: "Snow" },
                  { value: "confetti", label: "Confetti and fireworks" },
                ]}
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#111111]" checked={s.look.countdown} onChange={(e) => set("look", { countdown: e.target.checked })} />
              Show a countdown to the end of the event
            </label>
          </Section>

          <Section title="Offer name, link and colours" hint="Used by everything customers see: the welcome popup, the small popup and the top bar.">
            <Field label="Offer name">
              <input className={inputClass} maxLength={80} value={s.look.heading} placeholder="New Year Sale" onChange={(e) => set("look", { heading: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Button text">
                <input className={inputClass} maxLength={30} value={s.look.button} onChange={(e) => set("look", { button: e.target.value })} />
              </Field>
              <Field label="Button opens">
                <select className={inputClass} value={s.look.href} onChange={(e) => set("look", { href: e.target.value })}>
                  {[
                    { value: "/shop", label: "All products" },
                    { value: "/shop?tag=sale", label: "Products on sale" },
                    { value: "/shop?tag=new", label: "New arrivals" },
                    ...categories.map((c) => ({ value: `/${c.slug}`, label: c.name })),
                  ].map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              {(
                [
                  ["background", "Background colour"],
                  ["color", "Text colour"],
                  ["accent", "Frame and big text colour"],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label}>
                  <input type="color" className="h-11 w-full rounded-xl border border-black/12 bg-white p-1" value={s.look[key]} onChange={(e) => set("look", { [key]: e.target.value })} />
                </Field>
              ))}
            </div>
            {lowContrast && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">The text or frame colour is too close to the background, so it will be hard to read. Make one lighter or darker.</p>}
          </Section>

          <Section title="Small popup" hint="In the corner of other shop pages, for people who haven't seen the welcome screen." on={s.popup.on} onToggle={(on) => set("popup", { on })}>
            <Field label="Popup text">
              <input className={inputClass} maxLength={120} value={s.popup.text} onChange={(e) => set("popup", { text: e.target.value })} />
            </Field>
          </Section>
          <Section title="Top bar" hint="Replaces the free delivery line above the menu." on={s.bar.on} onToggle={(on) => set("bar", { on })}>
            <Field label="Top bar text">
              <input className={inputClass} maxLength={90} value={s.bar.text} onChange={(e) => set("bar", { text: e.target.value })} />
            </Field>
          </Section>
        </div>

        <aside aria-label="Preview" className="flex flex-col gap-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Preview</h2>
            <Choice
              label="Preview size"
              value={device}
              onChange={setDevice}
              options={[
                { value: "phone", label: "Phone" },
                { value: "computer", label: "Computer" },
              ]}
            />
          </div>
          {s.bar.on && (
            <p className="truncate rounded-xl px-4 py-2 text-center text-xs font-medium" style={{ background: s.look.background, color: s.look.color }}>
              {s.bar.text || "Top bar text"}
            </p>
          )}
          {s.welcome.on &&
            (device === "phone" ? (
              <Frame width={390} height={780} scale={0.64}>
                <WelcomeCard look={s.look} endsAt={endsAt ?? initial.endsAt} />
              </Frame>
            ) : (
              <Frame width={1280} height={760} scale={0.2656}>
                <WelcomeCard look={s.look} endsAt={endsAt ?? initial.endsAt} />
              </Frame>
            ))}
          {s.popup.on && (
            <div inert>
              <PopupCard look={s.look} text={s.popup.text} />
            </div>
          )}
          {!s.bar.on && !s.welcome.on && !s.popup.on && <p className="text-sm text-black/60">Nothing extra shows in the shop. Customers only see the offer in prices and at checkout.</p>}
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.07] bg-white px-5 py-3 lg:left-60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-3">
          <span className="mr-auto text-sm text-black/60">
            {state === "live" ? "Live now" : state === "scheduled" ? "Scheduled" : state === "ended" ? "Ended" : "Draft"}
            {dirty && ", with unsaved changes"}
          </span>
          <button type="button" disabled={saving} className={buttonSecondary} onClick={() => save("draft")}>
            {state === "live" || state === "scheduled" ? "Take down (save as draft)" : "Save draft"}
          </button>
          <button type="button" disabled={saving} className={buttonPrimary} onClick={() => save("published")}>
            {saving ? "Saving…" : state === "live" || state === "scheduled" ? "Save changes" : "Publish"}
          </button>
        </div>
      </div>

      <MediaPicker
        open={pickerFor !== null}
        onClose={() => setPickerFor(null)}
        exclude={[]}
        onPick={(assets) => {
          const photo = assets.find((a) => a.type === "image");
          if (photo && pickerFor === "card") {
            const setCard = (width: number, height: number) => set("look", { card: { url: photo.url, width, height } });
            if (photo.width && photo.height) setCard(photo.width, photo.height);
            else {
              // Older library files have no saved size: measure the picture itself.
              const img = new window.Image();
              img.onload = () => setCard(img.naturalWidth, img.naturalHeight);
              img.onerror = () => toast.error("Couldn't open that picture", "Try uploading it again.");
              img.src = photo.url;
            }
          }
          else if (photo) set("look", { image: photo.url });
          else toast.error("Choose a photo", "Videos can't be used here.");
        }}
      />
    </div>
  );
}
