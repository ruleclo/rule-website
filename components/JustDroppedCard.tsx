"use client";

import Link from "@/components/ShopLink";
import {
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import ProductImage from "@/components/ProductImage";
import { ArrowRight } from "@/components/icons";

export type HeroFeature = {
  name: string;
  href: string;
  image: string;
  category?: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Floating "Just dropped" card in the Originals hero. Takes turns through the
 * newest pieces with story-style progress bars (timing lives in the
 * `.jd-progress` CSS animation). It pauses while hovered or focused, stops once
 * a shopper picks a piece, and stays still for reduced-motion users.
 * Shoppers can also slide it sideways: drag with the mouse on computers, swipe
 * with a finger on phones and tablets (a vertical swipe still scrolls the page).
 */

// How far (px) the pointer must travel sideways before it counts as a slide, and
// how far a slide must go to move to the next piece.
const DRAG_START = 6;
const SWIPE_MIN = 40;
export default function JustDroppedCard({
  items,
  className = "",
  style,
}: {
  items: HeroFeature[];
  className?: string;
  style?: CSSProperties;
}) {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [manual, setManual] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [enterFrom, setEnterFrom] = useState<"left" | "right" | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  // A slide ends with a click on the link under the pointer; that click must not open it.
  const swallowClick = useRef(false);

  const count = items.length;
  if (count === 0) return null;
  const current = Math.min(active, count - 1);
  const item = items[current];
  const multiple = count > 1;
  const running = multiple && !manual;

  const onProgressEnd = (e: AnimationEvent<HTMLSpanElement>) => {
    if (e.animationName !== "jd-progress") return;
    setEnterFrom(null);
    setActive((i) => (i + 1) % count);
  };
  const show = (i: number, from: "left" | "right") => {
    setEnterFrom(from);
    setActive(i);
    setManual(true);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!multiple || (e.pointerType === "mouse" && e.button !== 0)) return;
    // A swipe on a touch screen fires no click afterwards, so never carry a swallow over to the next tap.
    swallowClick.current = false;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < DRAG_START) return;
      // Mostly vertical: the shopper is scrolling the page, not sliding the card.
      if (Math.abs(e.clientY - d.y) > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      d.moved = true;
      setDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDragX(dx);
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    const dx = e.clientX - d.x;
    swallowClick.current = true;
    setDragging(false);
    setDragX(0);
    if (e.type === "pointerup" && Math.abs(dx) >= SWIPE_MIN) {
      // Slide left = next piece (it comes in from the right), slide right = previous.
      show(dx < 0 ? (current + 1) % count : (current - 1 + count) % count, dx < 0 ? "right" : "left");
    }
  };
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  };
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  };

  return (
    <div
      role="region"
      aria-label="Just dropped"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={onClickCapture}
      // Stops the browser dragging the link or photo away instead of sliding.
      onDragStart={(e) => e.preventDefault()}
      style={style}
      className={`group/card flex touch-pan-y select-none w-full max-w-[18rem] flex-col overflow-hidden rounded-2xl border border-white/15 bg-black/25 text-white shadow-[0_20px_50px_-24px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-colors duration-500 hover:bg-black/35 lg:w-[19rem] lg:max-w-none ${className}`}
    >
      <Link
        href={item.href}
        draggable={false}
        className="group flex items-center gap-3 px-2.5 pb-2.5 pt-1.5 outline-none focus-visible:bg-white/10 lg:px-3 lg:pb-3"
        style={{
          // Follows the pointer (damped) while sliding, then springs back.
          transform: dragX ? `translateX(${dragX * 0.45}px)` : undefined,
          opacity: dragX ? 1 - Math.min(Math.abs(dragX) / 320, 0.35) : undefined,
          transition: dragging ? "none" : "transform 0.45s cubic-bezier(0.22,1,0.36,1), opacity 0.45s ease",
        }}
      >
        {/* Photos stay stacked so switching never waits on a download. */}
        <div className="relative h-11 w-9 shrink-0 overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/10 lg:h-[4.25rem] lg:w-[3.4rem]">
          {items.map((it, i) => (
            <div
              key={it.href}
              className={`absolute inset-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                i === current ? "scale-100 opacity-100" : "scale-105 opacity-0"
              }`}
            >
              <ProductImage
                preset="thumb"
                src={it.image}
                alt={i === current ? it.name : ""}
                fill
                sizes="64px"
                className="object-cover transition-transform duration-700 group-hover/card:scale-110"
              />
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[9px] font-medium uppercase tracking-[0.22em] text-white/60">
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-white/70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
            </span>
            Just dropped
            {multiple && (
              <span className="ml-auto pl-2 tabular-nums tracking-[0.1em] text-white/40">
                {pad(current + 1)}/{pad(count)}
              </span>
            )}
          </p>

          {/* Re-keyed so each piece eases in as the card moves on. */}
          <div key={current} className={`mt-1 ${enterFrom === "right" ? "jd-swap-right" : enterFrom === "left" ? "jd-swap-left" : "jd-swap"}`}>
            <p className="line-clamp-1 font-display text-sm font-medium leading-snug lg:line-clamp-2 lg:text-[15px]">
              {item.name}
            </p>
            {item.category && <p className="mt-0.5 hidden truncate text-[11px] text-white/50 lg:block">{item.category}</p>}
          </div>
        </div>

        <span
          aria-hidden
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/25 transition-colors duration-300 group-hover:border-white group-hover:bg-white group-hover:text-[var(--aw-ink)]"
        >
          <ArrowRight size={12} className="transition-transform duration-300 group-hover:-rotate-45" />
        </span>
      </Link>

      {/* Story-style bars along the top (after the link in the DOM, so keyboard order stays link first). */}
      {multiple && (
        <div role="group" aria-label="Choose a new piece" className="order-first flex gap-1 px-2.5 pt-1 lg:px-3">
          {items.map((it, i) => (
            <button
              key={it.href}
              type="button"
              aria-label={`Show ${it.name}`}
              aria-current={i === current ? "true" : undefined}
              onClick={() => show(i, i < current ? "left" : "right")}
              className="relative h-3.5 flex-1 cursor-pointer outline-none focus-visible:rounded focus-visible:ring-1 focus-visible:ring-white/70"
            >
              <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 overflow-hidden rounded-full bg-white/20">
                <span
                  onAnimationEnd={i === current ? onProgressEnd : undefined}
                  className={`absolute inset-0 origin-left rounded-full bg-white ${i === current && running ? "jd-progress" : ""}`}
                  style={{
                    transform: i <= current ? "scaleX(1)" : "scaleX(0)",
                    animationPlayState: hovered || focused || dragging ? "paused" : "running",
                  }}
                />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
