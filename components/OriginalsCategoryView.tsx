"use client";
import { SHOP_BASE } from "@/lib/shops";

import ProductImage from "@/components/ProductImage";
import Link from "@/components/ShopLink";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Category, Product } from "@/types";
import { useCatalog } from "@/store/CatalogProvider";
import { inCollection } from "@/lib/home-picks";
import OriginalsShopCard from "@/components/OriginalsShopCard";
import {
  ArrowRight,
  Check,
  Close,
  GridDense,
  GridMedium,
  GridSmall,
  MapPin,
  Search,
  SlidersHorizontal,
  Truck,
  Tag,
} from "@/components/icons";
import { formatNpr } from "@/lib/currency";
import { useOffers } from "@/store/OffersProvider";
import { focusStyle } from "@/lib/home-hero";

const basePath = SHOP_BASE.originals;
/** Products shown at first, and added by each "Load more". */
const STEP = 12;

/* ── Sorting ── */
type Sort = "featured" | "new" | "price-asc" | "price-desc";
const SORTS: { val: Sort; label: string }[] = [
  { val: "featured", label: "Featured" },
  { val: "new", label: "New in first" },
  { val: "price-asc", label: "Price: low to high" },
  { val: "price-desc", label: "Price: high to low" },
];

/* ── Filters ── */
type Flag = "new" | "sale" | "bestseller" | "essential";
const FLAGS: { key: Flag; label: string }[] = [
  { key: "new", label: "New in" },
  { key: "sale", label: "On sale" },
  { key: "bestseller", label: "Bestsellers" },
  { key: "essential", label: "Essentials" },
];
type Filters = { flags: Flag[]; sizes: string[]; colors: string[]; price: string | null; q: string };
const NO_FILTERS: Filters = { flags: [], sizes: [], colors: [], price: null, q: "" };

/* ── Grid size (computer: 2 / 4 / 6 per row, phone: 1 / 2) ── */
type View = "large" | "normal" | "dense";
const VIEWS: Record<View, { grid: string; sizes: string }> = {
  large: { grid: "grid-cols-1 sm:grid-cols-2", sizes: "(min-width: 640px) 50vw, 100vw" },
  normal: { grid: "grid-cols-2 lg:grid-cols-4", sizes: "(min-width: 1024px) 25vw, 50vw" },
  // 6 per row from 1280px; 5 on smaller laptops, where 6 would make the cards too small.
  dense: { grid: "grid-cols-2 lg:grid-cols-5 xl:grid-cols-6", sizes: "(min-width: 1280px) 17vw, (min-width: 1024px) 20vw, 50vw" },
};

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "XXXL", "4XL"];
const sizeRank = (s: string) => {
  const i = SIZE_ORDER.indexOf(s.toUpperCase());
  return i === -1 ? SIZE_ORDER.length : i;
};
const colorKey = (c: { hex: string; label: string }) => (c.label.trim() || c.hex).toLowerCase();
// Badge or picked in the admin's home sections (Sale: a real markdown or the Sale badge).
const flagMatch = (p: Product, f: Flag) => inCollection(p, f);

type Band = { id: string; label: string; min: number; max: number };

/** Up to three price bands, split at round numbers so each holds a similar share of the range. */
function priceBands(prices: number[]): Band[] {
  if (prices.length < 3) return [];
  const sorted = [...prices].sort((a, b) => a - b);
  const lo = sorted[0];
  const hi = sorted[sorted.length - 1];
  const round = (n: number) => Math.round(n / 500) * 500;
  const cuts = [...new Set([round(sorted[Math.floor(sorted.length / 3)]), round(sorted[Math.floor((sorted.length * 2) / 3)])])]
    .filter((c) => c > lo && c <= hi)
    .sort((a, b) => a - b);
  if (cuts.length === 0) return [];
  const bounds = [0, ...cuts, Infinity];
  return bounds.slice(0, -1).map((min, i) => {
    const max = bounds[i + 1];
    const label =
      min === 0 ? `Under ${formatNpr(max)}` : max === Infinity ? `${formatNpr(min)} and above` : `${formatNpr(min)} – ${formatNpr(max)}`;
    return { id: `${min}-${max === Infinity ? "" : max}`, label, min, max };
  });
}

/** Does a product pass every filter (optionally ignoring one group, for that group's counts)? */
function passes(p: Product, f: Filters, bands: Band[], skip?: keyof Filters) {
  if (skip !== "flags" && f.flags.length > 0 && !f.flags.some((fl) => flagMatch(p, fl))) return false;
  if (skip !== "sizes" && f.sizes.length > 0 && !p.sizes?.some((s) => f.sizes.includes(s))) return false;
  if (skip !== "colors" && f.colors.length > 0 && !p.colors?.some((c) => f.colors.includes(colorKey(c)))) return false;
  if (skip !== "price" && f.price) {
    const band = bands.find((b) => b.id === f.price);
    if (band && !(p.price >= band.min && p.price < band.max)) return false;
  }
  if (skip !== "q" && f.q.trim()) {
    const q = f.q.trim().toLowerCase();
    const hay = `${p.name} ${p.category} ${p.colors?.map((c) => c.label).join(" ") ?? ""}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/* ── Sort menu (a styled dropdown; native <select> can't be styled open) ── */
function SortMenu({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = SORTS.find((s) => s.val === value)!;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-10 items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--aw-ink)]"
      >
        <span className="hidden text-[var(--aw-ink-muted)] sm:inline">Sort:</span>
        {current.label}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <ul
        role="listbox"
        aria-label="Sort products"
        className={`absolute right-0 top-[calc(100%+6px)] z-40 w-56 origin-top-right rounded-2xl bg-[var(--aw-bg)] p-1.5 shadow-[0_24px_60px_-20px_rgba(17,17,17,0.35)] ring-1 ring-[var(--aw-ink)]/[0.06] transition-[opacity,transform] duration-200 ${
          open ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
        }`}
      >
        {SORTS.map((s) => (
          <li key={s.val} role="none">
            <button
              type="button"
              role="option"
              aria-selected={value === s.val}
              tabIndex={open ? 0 : -1}
              onClick={() => {
                onChange(s.val);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                value === s.val ? "font-medium text-[var(--aw-ink)]" : "text-[var(--aw-ink)]/70 hover:bg-[var(--aw-secondary)] hover:text-[var(--aw-ink)]"
              }`}
            >
              {s.label}
              {value === s.val && <Check size={14} />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = `filter-${title.toLowerCase()}`;
  return (
    <div role="group" aria-labelledby={id} className="border-t border-[var(--aw-ink)]/[0.08] py-6 first:border-t-0 first:pt-0">
      <h3 id={id} className="mb-4 text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--aw-ink-muted)]">
        {title}
      </h3>
      {children}
    </div>
  );
}

export default function OriginalsCategoryView({
  category,
  defaultFilter,
}: {
  category: Category;
  defaultFilter?: string;
}) {
  const { getProducts, getCategories } = useCatalog();
  const { freeDeliveryMin } = useOffers().offers;
  const allProducts = getProducts("originals");
  const allCategories = getCategories("originals");
  const isAll = defaultFilter === "all";

  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>("featured");
  const [shown, setShown] = useState(STEP);
  const [view, setView] = useState<View>("normal");
  const [panelOpen, setPanelOpen] = useState(false);
  const [restored, setRestored] = useState(false);
  const gridTopRef = useRef<HTMLDivElement>(null);

  const inCategory = (p: Product, slug: string) => p.categorySlug === slug || Boolean(p.tags?.includes(slug));

  /* ── Base list: this category, or everything on Shop all ── */
  const baseProducts = useMemo(
    () => (isAll ? allProducts : allProducts.filter((p) => inCategory(p, category.slug))),
    [allProducts, isAll, category.slug],
  );

  /* ── Options that actually exist in this list ── */
  const sizeOptions = useMemo(
    () => [...new Set(baseProducts.flatMap((p) => p.sizes ?? []))].sort((a, b) => sizeRank(a) - sizeRank(b)),
    [baseProducts],
  );
  const colorOptions = useMemo(() => {
    const map = new Map<string, { key: string; label: string; hex: string }>();
    baseProducts.forEach((p) => p.colors?.forEach((c) => !map.has(colorKey(c)) && map.set(colorKey(c), { key: colorKey(c), label: c.label.trim() || c.hex, hex: c.hex })));
    return [...map.values()];
  }, [baseProducts]);
  const bands = useMemo(() => priceBands(baseProducts.map((p) => p.price)), [baseProducts]);

  /* ── Filters and sort live in the address, so Back from a product (or a shared link) keeps them ── */
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const list = (k: string) => (sp.get(k) ? sp.get(k)!.split(",").filter(Boolean) : []);
    const sortParam = sp.get("sort") as Sort | null;
    setFilters({
      flags: list("tag").filter((f): f is Flag => FLAGS.some((x) => x.key === f)),
      sizes: list("size"),
      colors: list("colour"),
      price: sp.get("price"),
      q: sp.get("q") ?? "",
    });
    if (sortParam && SORTS.some((s) => s.val === sortParam)) setSort(sortParam);
    const show = Number(sp.get("show"));
    if (Number.isFinite(show) && show > STEP) setShown(show);
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    const sp = new URLSearchParams();
    if (filters.flags.length) sp.set("tag", filters.flags.join(","));
    if (filters.sizes.length) sp.set("size", filters.sizes.join(","));
    if (filters.colors.length) sp.set("colour", filters.colors.join(","));
    if (filters.price) sp.set("price", filters.price);
    if (filters.q.trim()) sp.set("q", filters.q.trim());
    if (sort !== "featured") sp.set("sort", sort);
    if (shown > STEP) sp.set("show", String(shown));
    const qs = sp.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(window.history.state, "", url);
    }
  }, [filters, sort, shown, restored]);

  /* ── Filter drawer: lock page scroll, close on Escape ── */
  useEffect(() => {
    if (!panelOpen) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanelOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [panelOpen]);

  /* ── Results ── */
  const filtered = useMemo(() => {
    const list = baseProducts.filter((p) => passes(p, filters, bands));
    if (sort === "price-asc") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "price-desc") return [...list].sort((a, b) => b.price - a.price);
    if (sort === "new") return [...list].sort((a, b) => Number(b.badge === "New") - Number(a.badge === "New"));
    return list;
  }, [baseProducts, filters, bands, sort]);

  // Each option's count respects every other active filter (but not its own group).
  const countFor = (group: keyof Filters, test: (p: Product) => boolean) =>
    baseProducts.filter((p) => passes(p, filters, bands, group) && test(p)).length;

  const visible = filtered.slice(0, shown);
  const activeCount = filters.flags.length + filters.sizes.length + filters.colors.length + (filters.price ? 1 : 0);

  const update = (next: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...next }));
    setShown(STEP);
  };
  const clearAll = () => {
    setFilters((f) => ({ ...NO_FILTERS, q: f.q }));
    setShown(STEP);
  };

  const flagOptions = FLAGS.map((f) => ({ ...f, count: countFor("flags", (p) => flagMatch(p, f.key)) })).filter(
    (f) => f.count > 0 || filters.flags.includes(f.key),
  );

  /* ── Active filter chips ── */
  const chips: { id: string; label: string; remove: () => void }[] = [
    ...filters.flags.map((f) => ({ id: `t-${f}`, label: FLAGS.find((x) => x.key === f)?.label ?? f, remove: () => update({ flags: filters.flags.filter((x) => x !== f) }) })),
    ...filters.sizes.map((s) => ({ id: `s-${s}`, label: `Size ${s}`, remove: () => update({ sizes: filters.sizes.filter((x) => x !== s) }) })),
    ...filters.colors.map((c) => ({ id: `c-${c}`, label: colorOptions.find((o) => o.key === c)?.label ?? c, remove: () => update({ colors: filters.colors.filter((x) => x !== c) }) })),
    ...(filters.price ? [{ id: "price", label: bands.find((b) => b.id === filters.price)?.label ?? "Price", remove: () => update({ price: null }) }] : []),
  ];

  const scrollToGrid = () =>
    requestAnimationFrame(() => {
      const el = gridTopRef.current;
      if (el && el.getBoundingClientRect().top < 0) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120, behavior: "smooth" });
    });

  const countIn = (slug: string) => allProducts.filter((p) => inCategory(p, slug)).length;
  const otherCategories = allCategories.filter((c) => c.slug !== category.slug && countIn(c.slug) > 0).slice(0, 4);
  const title = isAll ? "Shop all" : category.name;

  const searchField = (
    <label className="relative block">
      <Search size={15} className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-[var(--aw-ink-muted)]" />
      <input
        type="search"
        value={filters.q}
        onChange={(e) => update({ q: e.target.value })}
        placeholder={`Search ${isAll ? "the collection" : category.name.toLowerCase()}`}
        aria-label="Search products"
        className="h-10 w-full border-b border-[var(--aw-ink)]/15 bg-transparent pl-6 pr-2 text-base sm:text-sm text-[var(--aw-ink)] outline-none transition-colors placeholder:text-[var(--aw-ink-muted)] focus:border-[var(--aw-ink)]"
      />
    </label>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--aw-bg)]">
      {/* ── Header ── */}
      <header className="px-5 pb-5 pt-6 sm:px-8 sm:pt-8 lg:px-14">
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--aw-ink-muted)]">
            <li>
              <Link href={basePath || "/"} className="transition-colors hover:text-[var(--aw-ink)]">Home</Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              {isAll ? (
                <span aria-current="page" className="text-[var(--aw-ink)]">Shop</span>
              ) : (
                <Link href={`${basePath}/shop`} className="transition-colors hover:text-[var(--aw-ink)]">Shop</Link>
              )}
            </li>
            {!isAll && (
              <>
                <li aria-hidden>/</li>
                <li aria-current="page" className="text-[var(--aw-ink)]">{category.name}</li>
              </>
            )}
          </ol>
        </nav>
        {/* Page title for search engines and screen readers (the breadcrumb and tabs show it visually). */}
        <h1 className="sr-only">{isAll ? "Shop all" : category.name} — Rule</h1>
      </header>

      {/* ── Categories ── */}
      <nav aria-label="Categories" className="border-y border-[var(--aw-ink)]/[0.08]">
        <ul className="no-scrollbar flex gap-1 overflow-x-auto px-3 sm:px-6 lg:px-12">
          {[{ slug: "", name: "All", href: `${basePath}/shop`, count: allProducts.length, on: isAll }, ...allCategories.map((c) => ({ slug: c.slug, name: c.name, href: `${basePath}/${c.slug}`, count: countIn(c.slug), on: !isAll && c.slug === category.slug }))].map((c) => (
            <li key={c.slug || "all"} className="shrink-0">
              <Link
                href={c.href}
                aria-current={c.on ? "page" : undefined}
                className={`relative flex items-start gap-1 px-3 py-4 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-px after:origin-left after:bg-[var(--aw-ink)] after:transition-transform after:duration-300 ${
                  c.on ? "text-[var(--aw-ink)] after:scale-x-100" : "text-[var(--aw-ink)]/60 after:scale-x-0 hover:text-[var(--aw-ink)] hover:after:scale-x-100"
                }`}
              >
                {c.name}
                <sup className="text-[9px] tabular-nums tracking-normal text-[var(--aw-ink-muted)]">{c.count || "soon"}</sup>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* ── Toolbar (sticks under the navbar) ── */}
      <div className="sticky top-12 z-30 border-b border-[var(--aw-ink)]/[0.08] bg-[var(--aw-bg)]/92 backdrop-blur-md sm:top-14">
        <div className="flex h-14 items-center justify-between gap-4 px-5 sm:px-8 lg:px-14">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              disabled={baseProducts.length === 0}
              className="flex h-10 items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--aw-ink)] disabled:opacity-30"
            >
              <SlidersHorizontal size={15} />
              Filter
              {activeCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--aw-ink)] px-1.5 text-[10px] tracking-normal text-white">
                  {activeCount}
                </span>
              )}
            </button>
            <div className="hidden w-64 lg:block">{searchField}</div>
          </div>

          <div className="flex items-center gap-5">
            <p className="hidden text-[11px] uppercase tracking-[0.16em] text-[var(--aw-ink-muted)] sm:block" aria-live="polite">
              {filtered.length} {filtered.length === 1 ? "product" : "products"}
            </p>
            <SortMenu
              value={sort}
              onChange={(s) => {
                setSort(s);
                scrollToGrid();
              }}
            />
            <div className="flex items-center gap-0.5 border-l border-[var(--aw-ink)]/10 pl-4" role="group" aria-label="Grid size">
              {(
                [
                  { v: "large" as View, Icon: GridSmall, label: "2 per row", cls: "" },
                  { v: "normal" as View, Icon: GridMedium, label: "4 per row", cls: "" },
                  { v: "dense" as View, Icon: GridDense, label: "6 per row", cls: "hidden lg:flex" },
                ]
              ).map(({ v, Icon, label, cls }) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-label={label}
                  aria-pressed={view === v}
                  className={`h-9 w-9 items-center justify-center rounded-full transition-colors ${cls || "flex"} ${
                    view === v ? "text-[var(--aw-ink)]" : "text-[var(--aw-ink)]/30 hover:text-[var(--aw-ink)]"
                  }`}
                >
                  <Icon size={15} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Grid ── */}
      <section aria-label={`${title} products`} className="flex-1 px-5 pb-20 pt-6 sm:px-8 lg:px-14">
        <div ref={gridTopRef} />
        {chips.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            {chips.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={c.remove}
                className="group flex items-center gap-2 rounded-full bg-[var(--aw-secondary)] py-1.5 pl-3.5 pr-2.5 text-xs text-[var(--aw-ink)] transition-colors hover:bg-[var(--aw-ink)] hover:text-white"
                aria-label={`Remove filter ${c.label}`}
              >
                {c.label}
                <Close size={12} className="opacity-50 group-hover:opacity-100" />
              </button>
            ))}
            <button type="button" onClick={clearAll} className="ml-1 text-xs text-[var(--aw-ink-muted)] underline underline-offset-4 hover:text-[var(--aw-ink)]">
              Clear all
            </button>
          </div>
        )}

        {baseProducts.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center py-24 text-center">
            <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--aw-ink-muted)]">Coming soon</p>
            <p className="mt-4 font-display text-3xl tracking-[-0.02em] text-[var(--aw-ink)]">{category.name} is on its way.</p>
            <p className="mt-3 text-sm leading-relaxed text-[var(--aw-ink-muted)]">
              We&apos;re finishing the first pieces. Explore the rest of the collection in the meantime.
            </p>
            <Link href={`${basePath}/shop`} className="mt-8 inline-flex min-h-12 items-center gap-3 rounded-full bg-[var(--aw-ink)] px-8 text-[10px] font-medium uppercase tracking-[0.22em] text-white transition-colors hover:bg-[var(--aw-highlight)]">
              Shop all <ArrowRight size={14} />
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center py-24 text-center">
            <p className="font-display text-3xl tracking-[-0.02em] text-[var(--aw-ink)]">Nothing matches — yet.</p>
            <p className="mt-3 text-sm leading-relaxed text-[var(--aw-ink-muted)]">
              Try removing a filter{filters.q ? " or changing your search" : ""} to see more pieces.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilters(NO_FILTERS);
                setShown(STEP);
              }}
              className="mt-8 inline-flex min-h-12 items-center rounded-full border border-[var(--aw-ink)] px-8 text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--aw-ink)] transition-colors hover:bg-[var(--aw-ink)] hover:text-white"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className={`grid ${VIEWS[view].grid} gap-x-3 gap-y-12 sm:gap-x-5 lg:gap-x-6`}>
              {visible.map((p, i) => (
                <div
                  key={p.id}
                  className="animate-fade-in-up"
                  style={{ animationDelay: `${Math.min(i % STEP, 8) * 45}ms`, animationFillMode: "both" }}
                >
                  <OriginalsShopCard product={p} imageSizes={VIEWS[view].sizes} />
                </div>
              ))}
            </div>

            {/* Progress + load more (only once there's more than one batch) */}
            {filtered.length > STEP && (
            <div className="mx-auto mt-16 flex max-w-xs flex-col items-center gap-4 text-center">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--aw-ink-muted)]">
                Showing {visible.length} of {filtered.length}
              </p>
              <span className="h-px w-full overflow-hidden bg-[var(--aw-ink)]/10">
                <span
                  className="block h-full bg-[var(--aw-ink)] transition-[width] duration-500"
                  style={{ width: `${(visible.length / filtered.length) * 100}%` }}
                />
              </span>
              {visible.length < filtered.length && (
                <button
                  type="button"
                  onClick={() => setShown((n) => n + STEP)}
                  className="mt-2 inline-flex min-h-12 items-center rounded-full border border-[var(--aw-ink)] px-10 text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--aw-ink)] transition-colors hover:bg-[var(--aw-ink)] hover:text-white"
                >
                  Load more
                </button>
              )}
            </div>
            )}
          </>
        )}
      </section>

      {/* ── Keep exploring (category pages) ── */}
      {!isAll && otherCategories.length > 0 && (
        <section aria-labelledby="explore-heading" className="border-t border-[var(--aw-ink)]/[0.08] px-5 py-16 sm:px-8 lg:px-14 lg:py-24">
          <div className="mb-8 flex items-end justify-between gap-6">
            <h2 id="explore-heading" className="font-display text-3xl font-medium tracking-[-0.03em] text-[var(--aw-ink)] sm:text-4xl">
              Keep exploring
            </h2>
            <Link href={`${basePath}/shop`} className="text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--aw-ink)] underline underline-offset-4">
              Shop all
            </Link>
          </div>
          <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0">
            {otherCategories.map((c) => (
              <Link
                key={c.slug}
                href={`${basePath}/${c.slug}`}
                className="group relative aspect-[3/4] w-[62vw] max-w-[280px] shrink-0 snap-start overflow-hidden bg-[var(--aw-secondary)] sm:w-[36vw] lg:w-auto lg:max-w-none"
              >
                <ProductImage
                  preset="card"
                  src={c.image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 25vw, 62vw"
                  style={focusStyle(c.focus)}
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
                  <span>
                    <span className="block font-display text-xl font-medium tracking-[-0.02em]">{c.name}</span>
                    <span className="mt-1 block text-[10px] uppercase tracking-[0.2em] text-white/70">
                      {countIn(c.slug)} {countIn(c.slug) === 1 ? "piece" : "pieces"}
                    </span>
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[var(--aw-ink)] transition-transform duration-300 group-hover:-rotate-45">
                    <ArrowRight size={14} />
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── How ordering works (all true for this shop: see data/faqs.ts and checkout) ── */}
      <section aria-label="Ordering with Rule" className="bg-[var(--aw-accent)] px-5 py-12 text-white sm:px-8 lg:px-14">
        <ul className="grid gap-8 sm:grid-cols-3 sm:gap-6">
          {[
            freeDeliveryMin > 0
              ? { Icon: Truck, title: `Free delivery over ${formatNpr(freeDeliveryMin)}`, text: "Delivery charges for smaller orders are shown at checkout." }
              : { Icon: Truck, title: "Free delivery on every order", text: "For as long as this offer lasts." },
            { Icon: Tag, title: "Cash on delivery", text: "Pay in cash when your order arrives at your door." },
            { Icon: MapPin, title: "Delivered fast", text: "Inside Kathmandu Valley within 24 hours, elsewhere in Nepal in 2–3 days." },
          ].map(({ Icon, title: t, text }) => (
            <li key={t} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20">
                <Icon size={16} />
              </span>
              <span>
                <span className="block text-sm font-medium">{t}</span>
                <span className="mt-1 block text-xs leading-relaxed text-white/60">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Filter drawer: bottom sheet on phones, side panel on computers ── */}
      <div className={`fixed inset-0 z-[60] ${panelOpen ? "" : "pointer-events-none"}`} inert={!panelOpen}>
        <div
          aria-hidden
          onClick={() => setPanelOpen(false)}
          className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${panelOpen ? "opacity-100" : "opacity-0"}`}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
          className={`absolute inset-x-0 bottom-0 flex max-h-[88svh] flex-col rounded-t-3xl bg-[var(--aw-bg)] shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] lg:inset-y-0 lg:left-0 lg:right-auto lg:max-h-none lg:w-[420px] lg:rounded-none ${
            panelOpen ? "translate-y-0 lg:translate-x-0" : "translate-y-full lg:translate-x-[-100%] lg:translate-y-0"
          }`}
        >
          <div className="flex items-center justify-between border-b border-[var(--aw-ink)]/[0.08] px-6 py-5">
            <span aria-hidden className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-[var(--aw-ink)]/15 lg:hidden" />
            <p className="font-display text-xl font-medium tracking-[-0.02em] text-[var(--aw-ink)]">
              Filter{activeCount > 0 && <span className="text-[var(--aw-ink-muted)]"> ({activeCount})</span>}
            </p>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Close filters"
              className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-[var(--aw-secondary)]"
            >
              <Close size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6">
            <div className="mb-6 lg:hidden">{searchField}</div>

            {flagOptions.length > 0 && (
              <FilterGroup title="Highlights">
                <div className="flex flex-wrap gap-2">
                  {flagOptions.map((f) => {
                    const on = filters.flags.includes(f.key);
                    return (
                      <button
                        key={f.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => update({ flags: toggle(filters.flags, f.key) })}
                        className={`rounded-full border px-4 py-2 text-xs transition-colors ${
                          on ? "border-[var(--aw-ink)] bg-[var(--aw-ink)] text-white" : "border-[var(--aw-ink)]/15 text-[var(--aw-ink)] hover:border-[var(--aw-ink)]/50"
                        }`}
                      >
                        {f.label} <span className="opacity-50">{f.count}</span>
                      </button>
                    );
                  })}
                </div>
              </FilterGroup>
            )}

            {sizeOptions.length > 0 && (
              <FilterGroup title="Size">
                <div className="grid grid-cols-5 gap-2">
                  {sizeOptions.map((s) => {
                    const on = filters.sizes.includes(s);
                    const n = countFor("sizes", (p) => Boolean(p.sizes?.includes(s)));
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        disabled={n === 0 && !on}
                        onClick={() => update({ sizes: toggle(filters.sizes, s) })}
                        className={`h-11 rounded-lg border text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-25 disabled:line-through ${
                          on ? "border-[var(--aw-ink)] bg-[var(--aw-ink)] text-white" : "border-[var(--aw-ink)]/15 text-[var(--aw-ink)] hover:border-[var(--aw-ink)]/50"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </FilterGroup>
            )}

            {colorOptions.length > 1 && (
              <FilterGroup title="Colour">
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  {colorOptions.map((c) => {
                    const on = filters.colors.includes(c.key);
                    const n = countFor("colors", (p) => Boolean(p.colors?.some((pc) => colorKey(pc) === c.key)));
                    return (
                      <button
                        key={c.key}
                        type="button"
                        aria-pressed={on}
                        disabled={n === 0 && !on}
                        onClick={() => update({ colors: toggle(filters.colors, c.key) })}
                        className="flex items-center gap-3 rounded-lg py-2 text-left text-sm text-[var(--aw-ink)] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ring-black/15 ${on ? "outline outline-2 outline-offset-2 outline-[var(--aw-ink)]" : ""}`}
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="flex-1 truncate capitalize">{c.label}</span>
                        <span className="text-xs text-[var(--aw-ink-muted)]">{n}</span>
                      </button>
                    );
                  })}
                </div>
              </FilterGroup>
            )}

            {bands.length > 0 && (
              <FilterGroup title="Price">
                <div className="flex flex-col gap-1">
                  {bands.map((b) => {
                    const on = filters.price === b.id;
                    const n = countFor("price", (p) => p.price >= b.min && p.price < b.max);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        disabled={n === 0 && !on}
                        onClick={() => update({ price: on ? null : b.id })}
                        className="flex items-center gap-3 rounded-lg py-2 text-left text-sm text-[var(--aw-ink)] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${on ? "border-[var(--aw-ink)]" : "border-[var(--aw-ink)]/25"}`}>
                          {on && <span className="h-2.5 w-2.5 rounded-full bg-[var(--aw-ink)]" />}
                        </span>
                        <span className="flex-1">{b.label}</span>
                        <span className="text-xs text-[var(--aw-ink-muted)]">{n}</span>
                      </button>
                    );
                  })}
                </div>
              </FilterGroup>
            )}
          </div>

          <div className="flex items-center gap-3 border-t border-[var(--aw-ink)]/[0.08] px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={clearAll}
              disabled={activeCount === 0}
              className="min-h-12 px-4 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--aw-ink)] underline-offset-4 hover:underline disabled:opacity-30"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => {
                setPanelOpen(false);
                scrollToGrid();
              }}
              className="flex min-h-12 flex-1 items-center justify-center rounded-full bg-[var(--aw-ink)] text-[10px] font-medium uppercase tracking-[0.22em] text-white transition-colors hover:bg-[var(--aw-highlight)]"
            >
              Show {filtered.length} {filtered.length === 1 ? "product" : "products"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
