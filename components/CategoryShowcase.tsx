"use client";

import Link from "@/components/ShopLink";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import ProductImage from "@/components/ProductImage";
import Reveal from "@/components/Reveal";
import { ArrowRight } from "@/components/icons";
import { focusStyle, type HeroFocus } from "@/lib/home-hero";

export type ShowcaseCategory = {
  slug: string;
  name: string;
  tagline: string;
  image: string;
  /** Part of the photo kept in view (admin → Categories). */
  focus?: HeroFocus;
  /** Published products in this category. */
  count: number;
};

const pad = (n: number) => String(n).padStart(2, "0");
const countLabel = (n: number) => (n === 0 ? "Coming soon" : `${n} ${n === 1 ? "piece" : "pieces"}`);

type RowBox = { top: number; height: number };
/** A photo on the stage and the wipe it came in with ("" = none, e.g. on first load). */
type Layer = { i: number; wipe: string };

/** How long the wipe takes (matches .cat-reveal-* in globals.css), plus a little slack. */
const WIPE_MS = 850;

/**
 * Originals home "Shop by Category".
 * Desktop: an editorial index — big category names on the right; a white
 * highlight glides to the hovered/focused row, and the photo stage on the left
 * wipes to that category (from below when moving down the list, from above when
 * moving up). Arrow keys move through the list.
 * Phones/tablets: a swipeable row of tall cards.
 * Works for any number of categories (they come from the admin).
 */
export default function CategoryShowcase({ categories, basePath }: { categories: ShowcaseCategory[]; basePath: string }) {
  // `front` wipes in over `back`. Each keeps its own wipe class, so a photo
  // that's still wiping when a newer one covers it simply carries on.
  const [front, setFront] = useState<Layer>({ i: 0, wipe: "" });
  const [back, setBack] = useState<Layer | null>(null);
  const [rows, setRows] = useState<RowBox[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  // Alternates between twin wipe animations so each switch restarts the wipe.
  const twin = useRef(false);

  // Where each row sits, for the gliding highlight. Re-measured when the list
  // resizes (window width, web fonts loading in).
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () =>
      setRows(Array.from(list.querySelectorAll<HTMLLIElement>(":scope > li")).map((li) => ({ top: li.offsetTop, height: li.offsetHeight })));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [categories.length]);

  if (categories.length === 0) return null;
  const current = Math.min(front.i, categories.length - 1);
  const shown = categories[current];
  const total = pad(categories.length);
  const pill = rows[current];

  const select = (i: number) => {
    if (i === current) return;
    twin.current = !twin.current;
    const direction = i > current ? "down" : "up";
    setBack({ i: current, wipe: front.wipe });
    setFront({ i, wipe: `cat-reveal-${direction}${twin.current ? "-b" : ""}` });
  };

  // ↑ / ↓ move focus through the list (focus also selects).
  const onListKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const links = Array.from(e.currentTarget.querySelectorAll<HTMLAnchorElement>("a"));
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (at === -1) return;
    e.preventDefault();
    links[(at + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length].focus();
  };

  return (
    <>
      {/* ── Phones & tablets: swipeable cards ── */}
      <Reveal className="lg:hidden">
        <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:gap-4 sm:px-8">
          {categories.map((c, i) => (
            <Link
              key={c.slug}
              href={`${basePath}/${c.slug}`}
              className="group relative aspect-[3/4] w-[72vw] max-w-[320px] shrink-0 snap-start overflow-hidden rounded-2xl bg-[var(--aw-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aw-highlight)] focus-visible:ring-offset-2 sm:w-[42vw]"
            >
              <ProductImage
                preset="card"
                src={c.image}
                alt={c.name}
                fill
                sizes="(max-width: 640px) 72vw, 42vw"
                eager
                style={focusStyle(c.focus)}
                className="object-cover transition-transform duration-700 group-active:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/25" />
              <span aria-hidden className="absolute left-4 top-4 font-display text-xs font-medium tracking-[0.2em] text-white/85">
                {pad(i + 1)}
                <span className="text-white/55"> / {total}</span>
              </span>
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-2xl font-medium tracking-[-0.02em]">{c.name}</h3>
                  <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.2em] text-white/70">{countLabel(c.count)}</p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[var(--aw-ink)]">
                  <ArrowRight size={14} className="-rotate-45" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Reveal>

      {/* ── Desktop: photo stage + category index ── */}
      {/* The photo stage is at least 33rem / 40rem tall, and stretches further if the list is taller. */}
      <div className="hidden items-stretch gap-14 lg:grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] xl:gap-20">
        <Reveal variant="clip" className="h-full overflow-hidden rounded-3xl">
          {/* Decorative + mouse shortcut; keyboard users get the same links in the list. */}
          <Link
            href={`${basePath}/${shown.slug}`}
            tabIndex={-1}
            aria-hidden
            className="group relative block h-full min-h-[33rem] overflow-hidden bg-[var(--aw-bg)] xl:min-h-[40rem]"
          >
            {/* All photos stay loaded, so switching never waits on a download.
                The new photo wipes in on top of the one it's covering. Photos further
                back stay visible underneath until the wipe has finished, so nothing
                dark ever shows through, however fast the pointer moves. */}
            {categories.map((c, i) => {
              const layer = i === current ? front : back && i === back.i ? back : null;
              const z = i === current ? "z-20" : layer ? "z-10" : "z-0";
              return (
                <div
                  key={c.slug}
                  className={`absolute inset-0 ${z} ${layer ? layer.wipe : "opacity-0"}`}
                  style={layer ? undefined : { transition: `opacity 0s ${WIPE_MS}ms` }}
                >
                  <div className="cat-photo absolute inset-0">
                    <ProductImage
                      preset="card"
                      src={c.image}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 40vw, 1px"
                      style={focusStyle(c.focus)}
                      className="object-cover transition-transform duration-[1.2s] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                    />
                  </div>
                </div>
              );
            })}
            <div className="absolute inset-0 z-30 bg-gradient-to-t from-black/70 via-black/5 to-transparent" />
            <div key={current} className="jd-swap absolute inset-x-0 bottom-0 z-40 p-8 text-white xl:p-10">
              <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-white/70">
                {pad(current + 1)} / {total} · {shown.name}
              </p>
              {shown.tagline && <p className="mt-3 max-w-sm font-hero text-3xl italic leading-[1.1] xl:text-4xl">{shown.tagline}</p>}
              <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--aw-ink)] transition-colors duration-300 group-hover:bg-[var(--aw-highlight)] group-hover:text-white">
                Shop {shown.name}
                <ArrowRight size={12} />
              </span>
            </div>
          </Link>
        </Reveal>

        <div className="relative self-center">
          {/* Highlight that glides to the selected row. */}
          {pill && (
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 rounded-2xl bg-white shadow-[0_18px_40px_-22px_rgba(17,17,17,0.35)] ring-1 ring-[var(--aw-ink)]/[0.04] transition-[transform,height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateY(${pill.top}px)`, height: pill.height }}
            />
          )}
          <ul ref={listRef} onKeyDown={onListKeyDown}>
            {categories.map((c, i) => {
              const on = i === current;
              return (
                <li key={c.slug} className="border-b border-[var(--aw-ink)]/[0.08] last:border-b-0">
                  <Reveal delay={i * 70}>
                    <Link
                      href={`${basePath}/${c.slug}`}
                      onMouseEnter={() => select(i)}
                      onFocus={() => select(i)}
                      aria-describedby={`category-count-${c.slug}`}
                      className="relative z-10 flex items-center gap-6 rounded-2xl px-6 py-5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--aw-highlight)] xl:py-6"
                    >
                      <span
                        aria-hidden
                        className={`w-7 shrink-0 font-display text-xs tabular-nums transition-colors duration-500 ${
                          on ? "text-[var(--aw-highlight)]" : "text-[var(--aw-ink)]/45"
                        }`}
                      >
                        {pad(i + 1)}
                      </span>
                      <span
                        className={`min-w-0 flex-1 truncate font-display text-4xl font-medium tracking-[-0.03em] transition-[color,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] xl:text-5xl ${
                          on ? "translate-x-1.5 text-[var(--aw-ink)]" : "text-[var(--aw-ink)]/55"
                        }`}
                      >
                        {c.name}
                      </span>
                      <span
                        id={`category-count-${c.slug}`}
                        className={`shrink-0 text-[10px] font-medium uppercase tracking-[0.2em] transition-colors duration-500 ${
                          on ? "text-[var(--aw-ink)]" : "text-[var(--aw-ink)]/55"
                        }`}
                      >
                        {countLabel(c.count)}
                      </span>
                      <span
                        aria-hidden
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all duration-500 ${
                          on
                            ? "border-[var(--aw-ink)] bg-[var(--aw-ink)] text-white"
                            : "border-[var(--aw-ink)]/20 text-[var(--aw-ink)]/55"
                        }`}
                      >
                        <ArrowRight size={15} className={`transition-transform duration-500 ${on ? "-rotate-45" : ""}`} />
                      </span>
                    </Link>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </>
  );
}
