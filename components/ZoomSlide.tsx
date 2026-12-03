"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import ProductImage from "@/components/ProductImage";

const LENS = 220;
const ZOOM = 2.5;
/** On touch the lens floats above the finger so the finger doesn't hide it. */
const TOUCH_LIFT = LENS / 2 + 24;

type Lens = {
  x: number;
  y: number;
  lift: number;
  url: string;
  /** The image as drawn with object-cover: rendered size and offset in the box. */
  dw: number;
  dh: number;
  ox: number;
  oy: number;
};

/**
 * Product photo with a click-to-magnify lens.
 * Click / tap turns the magnifier on at that point; it then follows the
 * cursor (or finger). Click again, move off the photo, or press Escape to
 * turn it off. `resetKey` turns it off when the visible photo changes.
 *
 * Only on/off lives in React state — the lens is moved by writing styles
 * directly, at most once per frame, so following the pointer never re-renders.
 */
export default function ZoomSlide({
  src,
  alt,
  priority,
  sizes,
  label,
  className = "",
  style,
  tabIndex,
  ariaHidden,
  dataIndex,
  buttonRef,
  wrapperClassName = "absolute inset-0",
  resetKey,
  hero,
  eager = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
  sizes: string;
  label: string;
  className?: string;
  style?: CSSProperties;
  tabIndex?: number;
  ariaHidden?: boolean;
  dataIndex?: number;
  buttonRef?: Ref<HTMLButtonElement>;
  wrapperClassName?: string;
  resetKey?: unknown;
  /** Download now instead of when scrolled near (see ProductImage). */
  eager?: boolean;
  /** Marks the product page's first photo as the target of the card → page morph. */
  hero?: boolean;
}) {
  const [zoomed, setZoomed] = useState(false);
  const lens = useRef<Lens | null>(null);
  const moverRef = useRef<HTMLSpanElement>(null);
  const glassRef = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);

  useEffect(() => setZoomed(false), [resetKey]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setZoomed(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomed]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const paint = () => {
    frame.current = 0;
    const l = lens.current;
    const mover = moverRef.current;
    const glass = glassRef.current;
    if (!l || !mover || !glass) return;
    mover.style.transform = `translate3d(${l.x - LENS / 2}px, ${l.y - LENS / 2 - l.lift}px, 0)`;
    glass.style.backgroundImage = `url("${l.url}")`;
    glass.style.backgroundSize = `${l.dw * ZOOM}px ${l.dh * ZOOM}px`;
    glass.style.backgroundPosition = `${-((l.x - l.ox) * ZOOM - LENS / 2)}px ${-((l.y - l.oy) * ZOOM - LENS / 2)}px`;
  };

  // Place the lens before the browser paints it for the first time.
  useLayoutEffect(() => {
    if (zoomed) paint();
  }, [zoomed]);

  const measure = (el: HTMLElement, clientX: number | null, clientY: number | null, touch: boolean): Lens => {
    const rect = el.getBoundingClientRect();
    const img = el.querySelector("img");
    const nw = img?.naturalWidth || rect.width;
    const nh = img?.naturalHeight || rect.height;
    const cover = Math.max(rect.width / nw, rect.height / nh);
    const dw = nw * cover;
    const dh = nh * cover;
    // Keyboard activation has no pointer position — start in the centre.
    const x = clientX === null ? rect.width / 2 : clientX - rect.left;
    const y = clientY === null ? rect.height / 2 : clientY - rect.top;
    return {
      x: Math.min(Math.max(x, 0), rect.width),
      y: Math.min(Math.max(y, 0), rect.height),
      lift: touch ? TOUCH_LIFT : 0,
      url: img?.currentSrc || src,
      dw,
      dh,
      ox: (rect.width - dw) / 2,
      oy: (rect.height - dh) / 2,
    };
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      data-index={dataIndex}
      data-vt-hero={hero || undefined}
      tabIndex={tabIndex}
      aria-hidden={ariaHidden}
      aria-label={label}
      aria-pressed={zoomed}
      data-zoomed={zoomed || undefined}
      style={{ ...style, touchAction: zoomed ? "none" : undefined }}
      onClick={(e) => {
        if (zoomed) {
          setZoomed(false);
          return;
        }
        const keyboard = e.detail === 0;
        const touch = e.currentTarget.dataset.touch === "1";
        lens.current = measure(e.currentTarget, keyboard ? null : e.clientX, keyboard ? null : e.clientY, touch);
        setZoomed(true);
      }}
      onPointerDown={(e) => {
        // Remember touch so the lens opens above the finger.
        if (e.pointerType !== "mouse") e.currentTarget.dataset.touch = "1";
        else delete e.currentTarget.dataset.touch;
      }}
      onPointerMove={(e) => {
        if (!zoomed) return;
        lens.current = measure(e.currentTarget, e.clientX, e.clientY, e.pointerType !== "mouse");
        if (!frame.current) frame.current = requestAnimationFrame(paint);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setZoomed(false);
      }}
      className={`group overflow-hidden ${zoomed ? "cursor-zoom-out" : "cursor-zoom-in"} ${className}`}
    >
      <div className={wrapperClassName}>
        <ProductImage
          preset="detail"
          src={src}
          alt={alt}
          fill
          priority={priority}
          eager={eager}
          sizes={sizes}
          className="object-cover transition-opacity duration-700"
        />
      </div>

      {zoomed && (
        // Outer span follows the pointer; inner one pops in and shows the zoom.
        <span
          ref={moverRef}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 z-20 will-change-transform"
          style={{ width: LENS, height: LENS }}
        >
          <span
            ref={glassRef}
            className="block h-full w-full rounded-full border-[3px] border-white bg-white bg-no-repeat shadow-[0_18px_50px_-12px_rgba(0,0,0,0.45),0_0_0_1px_rgba(0,0,0,0.08)] animate-[lens-in_0.25s_cubic-bezier(0.22,1,0.36,1)_both]"
          />
        </span>
      )}

      <span
        aria-hidden
        className={`pointer-events-none absolute bottom-5 left-5 z-10 hidden rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--aw-ink)] backdrop-blur transition-opacity duration-300 lg:block ${
          zoomed ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        }`}
      >
        {zoomed ? "Click to close zoom" : "Click to Magnify"}
      </span>
    </button>
  );
}
