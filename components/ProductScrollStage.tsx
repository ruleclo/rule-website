"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import ZoomSlide from "@/components/ZoomSlide";
import VideoSlide from "@/components/VideoSlide";
import type { ProductMedia } from "@/types";
import { ORIGINALS_STAGE_SIZES } from "@/lib/image";
import { COLOUR_PICKED_EVENT, photoIndexForColour } from "@/lib/colour-photos";

/** Navbar height once scrolled (h-14) — the stage pins just below it. */
const HEADER_PX = 56;
/** Extra scroll distance (in svh) each additional photo takes up. */
const SCROLL_PER_IMAGE_SVH = 70;
/** Autoplay: how long each photo stays up while the visitor isn't scrolling. */
const PHOTO_MS = 4000;
/** Videos get longer before autoplay moves on. */
const VIDEO_MS = 8000;
/** Quiet time after a scroll / swipe / tap before the countdown starts again. */
const SETTLE_MS = 300;
/** While autoplay is on hold (zoomed, off screen, tab hidden…), how often to look again. */
const RECHECK_MS = 1000;

const dwellOf = (media: ProductMedia | undefined) => (media?.type === "video" ? VIDEO_MS : PHOTO_MS);

/**
 * Pinned product stage (Originals PDP).
 *
 * Desktop (lg+): the three columns — info, photo, actions — pin to the
 * viewport while a tall scroll track passes underneath. Scrolling doesn't
 * move the page; it slides the next photo into place. When the last photo
 * is reached the stage releases and the page continues normally.
 *
 * Mobile: photos become a horizontal swipe carousel above the info/actions.
 *
 * Autoplay: when nobody is scrolling, the next photo comes up every 4s (the
 * active dot fills up as a countdown). Desktop autoplay changes the photo
 * without moving the page; the next scroll carries on from the photo on show.
 * It holds while a photo is zoomed, the stage is off screen, the tab is
 * hidden or keyboard focus is in the photos, and is off with reduced motion.
 */
export default function ProductScrollStage({
  images,
  name,
  info,
  actions,
}: {
  /** Ordered photos and videos. */
  images: ProductMedia[];
  name: string;
  info: ReactNode;
  actions: ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  /** Desktop: the photo the scroll position points at. */
  const [scrollActive, setScrollActive] = useState(0);
  /** Desktop: where autoplay has moved to without moving the page (null = follow the scroll). */
  const [autoPhoto, setAutoPhoto] = useState<number | null>(null);
  const [mobileActive, setMobileActive] = useState(0);
  /** Autoplay countdown: running or on hold, and a counter that restarts the dot's fill. */
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoCycle, setAutoCycle] = useState(0);
  /**
   * Which gallery is on screen: the phone carousel or the desktop stage (null
   * until mounted). Its photos load straight away, so the next one is ready
   * before it is swiped or scrolled in; the hidden gallery's stay lazy and are
   * never downloaded.
   */
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(desktop.matches);
    sync();
    desktop.addEventListener("change", sync);
    return () => desktop.removeEventListener("change", sync);
  }, []);
  const count = images.length;
  const active = autoPhoto ?? scrollActive;

  // Latest values for the window listeners below, which are set up once.
  const live = useRef({ active, scrollActive, autoPhoto, mobileActive, images });
  live.current = { active, scrollActive, autoPhoto, mobileActive, images };

  // Desktop: map scroll progress through the track to the active photo.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = trackRef.current;
      if (!el || !desktop.matches) return;
      const stageHeight = window.innerHeight - HEADER_PX;
      const distance = el.offsetHeight - stageHeight;
      const scrolled = HEADER_PX - el.getBoundingClientRect().top;
      const progress = distance > 0 ? Math.min(1, Math.max(0, scrolled / distance)) : 0;
      setScrollActive(Math.min(count - 1, Math.floor(progress * count)));
      // The page moved, so the photo follows the scroll position again.
      setAutoPhoto(null);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    desktop.addEventListener("change", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      desktop.removeEventListener("change", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [count]);

  // Mobile: track which carousel slide is in view.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setMobileActive(Number((entry.target as HTMLElement).dataset.index));
          }
        }
      },
      { threshold: 0.6 },
    );
    slideRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [count]);

  /** Page scroll positions where the stage pins/unpins and where photo `i` shows. */
  const trackGeometry = useCallback(() => {
    const el = trackRef.current;
    if (!el) return null;
    const distance = el.offsetHeight - (window.innerHeight - HEADER_PX);
    const start = el.getBoundingClientRect().top + window.scrollY - HEADER_PX;
    return {
      start,
      end: start + distance,
      photoAt: (i: number) => start + ((i + 0.5) / count) * distance,
    };
  }, [count]);

  /** Scroll the page to the point in the track where photo `i` is shown. */
  const goTo = (i: number) => {
    const g = trackGeometry();
    if (!g) return;
    // In (or right next to) the pinned range the jump is invisible and the
    // photo's own slide does the animating; from further away, glide there.
    const near = window.scrollY >= g.start - 120 && window.scrollY <= g.end + 120;
    if (i === scrollActive) setAutoPhoto(null);
    window.scrollTo({ top: g.photoAt(i), behavior: near ? "instant" : "smooth" });
  };

  // A colour swatch was clicked: bring up the first photo tagged with that colour.
  useEffect(() => {
    const onColour = (e: Event) => {
      const i = photoIndexForColour(live.current.images, (e as CustomEvent<string>).detail);
      if (i < 0) return;
      if (window.matchMedia("(min-width: 1024px)").matches) {
        // Change the photo without moving the page, like autoplay does.
        setAutoPhoto(i === live.current.scrollActive ? null : i);
      } else {
        const carousel = carouselRef.current;
        carousel?.scrollTo({ left: i * carousel.clientWidth, behavior: "smooth" });
      }
    };
    window.addEventListener(COLOUR_PICKED_EVENT, onColour);
    return () => window.removeEventListener(COLOUR_PICKED_EVENT, onColour);
  }, []);

  // Desktop: one wheel notch / trackpad swipe = one photo while pinned.
  // The page position jumps instantly (invisible — the stage is pinned) and
  // the photo's own slide transition does the animating.
  useEffect(() => {
    if (count < 2) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const LOCK_MS = 750; // ≈ the photo slide duration
    let lockedUntil = 0;
    let lastEventAt = 0;
    let lastDelta = 0;

    const onWheel = (e: WheelEvent) => {
      const el = trackRef.current;
      const g = trackGeometry();
      if (!el || !g || !desktop.matches || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      // A drawer or dialog is open (the cart, the menu, the size guide): its own
      // content scrolls, and the page behind it stays put.
      if ((e.target as Element | null)?.closest?.("[role=dialog], [aria-modal=true]") || document.body.style.overflow === "hidden") return;

      const now = performance.now();
      const gap = now - lastEventAt;
      const delta = Math.abs(e.deltaY);
      // Trackpads keep firing decaying "inertia" events after a swipe; only a
      // pause or a fresh, stronger push counts as a new gesture.
      const newGesture = gap > 180 || delta > lastDelta * 1.6;
      lastEventAt = now;
      lastDelta = delta;

      const rect = el.getBoundingClientRect();
      const pinned = rect.top <= HEADER_PX + 2 && rect.bottom >= window.innerHeight - 2;
      // Scrolling down into the stage from the top of the page after autoplay
      // has moved on: carry on from the photo on show, not from the first.
      const entering =
        live.current.autoPhoto !== null && e.deltaY > 0 && rect.top > HEADER_PX + 2 && rect.top < window.innerHeight / 3;
      if ((!pinned && !entering) || e.deltaY === 0) return;

      const dir = e.deltaY > 0 ? 1 : -1;
      const target = live.current.active + dir;

      e.preventDefault();
      if (now < lockedUntil || !newGesture) return;
      lockedUntil = now + LOCK_MS;

      if (target < 0 || target >= count) {
        // Past the first/last photo: release the stage straight away
        // instead of making the user scroll out the rest of the track.
        window.scrollTo({ top: dir > 0 ? g.end + 4 : g.start - 4, behavior: "instant" });
        lockedUntil = now + 250;
        return;
      }
      // Already there (autoplay had only moved the photo): no scroll event will
      // follow, so hand the photo back to the scroll position directly.
      if (target === live.current.scrollActive) setAutoPhoto(null);
      window.scrollTo({ top: g.photoAt(target), behavior: "instant" });
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [count, trackGeometry]);

  // Autoplay: next photo every PHOTO_MS while nobody scrolls, swipes or taps.
  useEffect(() => {
    const stage = stageRef.current;
    if (count < 2 || !stage) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    let timer = 0;

    const held = () =>
      motion.matches ||
      document.hidden ||
      !inView ||
      // A photo is being magnified, or someone is moving through the photos by keyboard.
      stage.querySelector("[data-zoomed], :focus-visible") !== null;

    const shown = () => (desktop.matches ? live.current.active : live.current.mobileActive);

    /** Move to the next photo; returns its index. */
    const advance = () => {
      const next = (shown() + 1) % count;
      if (desktop.matches) {
        setAutoPhoto(next === live.current.scrollActive ? null : next);
      } else {
        const carousel = carouselRef.current;
        carousel?.scrollTo({ left: next * carousel.clientWidth, behavior: "smooth" });
      }
      return next;
    };

    const countDown = (index = shown()) => {
      window.clearTimeout(timer);
      if (held()) {
        setAutoRunning(false);
        timer = window.setTimeout(() => countDown(), RECHECK_MS);
        return;
      }
      setAutoRunning(true);
      setAutoCycle((c) => c + 1);
      timer = window.setTimeout(() => {
        if (held()) countDown();
        else countDown(advance());
      }, dwellOf(live.current.images[index]));
    };

    // Any scrolling or touching pauses it; it starts counting again once things settle.
    const interrupt = () => {
      window.clearTimeout(timer);
      setAutoRunning(false);
      timer = window.setTimeout(() => countDown(), SETTLE_MS);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        const wasInView = inView;
        inView = entry.isIntersecting;
        if (inView && !wasInView) countDown();
      },
      { threshold: 0.35 },
    );
    observer.observe(stage);
    window.addEventListener("scroll", interrupt, { passive: true });
    window.addEventListener("wheel", interrupt, { passive: true });
    stage.addEventListener("pointerdown", interrupt);
    stage.addEventListener("touchmove", interrupt, { passive: true });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("scroll", interrupt);
      window.removeEventListener("wheel", interrupt);
      stage.removeEventListener("pointerdown", interrupt);
      stage.removeEventListener("touchmove", interrupt);
    };
  }, [count]);

  /** The active dot fills over the time the current photo stays up. */
  const fillStyle = (i: number) => ({ "--pdp-auto": `${dwellOf(images[i])}ms` }) as CSSProperties;

  const alt = (i: number) => (i === 0 ? name : `${name} view ${i + 1}`);

  return (
    <div
      ref={trackRef}
      style={{ "--pdp-track": `${100 + (count - 1) * SCROLL_PER_IMAGE_SVH}svh` } as CSSProperties}
      className="relative lg:h-[var(--pdp-track)]"
    >
      <div className="flex flex-col lg:sticky lg:top-14 lg:grid lg:h-[calc(100svh-3.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)_minmax(0,1fr)] lg:overflow-hidden">
        {/* ── Centre: photos ── */}
        <section ref={stageRef} aria-label={`${name} images`} className="relative min-w-0 lg:order-2 lg:h-full">
          {/* Mobile swipe carousel */}
          <div className="relative lg:hidden">
            <div ref={carouselRef} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
              {images.map((m, i) =>
                m.type === "video" ? (
                  <VideoSlide
                    key={m.url + i}
                    slideRef={(el) => {
                      slideRefs.current[i] = el;
                    }}
                    dataIndex={i}
                    src={m.url}
                    label={`${name} video`}
                    playing={i === mobileActive}
                    className="relative aspect-[2/3] w-full shrink-0 snap-center bg-[var(--aw-secondary)]"
                  />
                ) : (
                  <ZoomSlide
                    key={m.url + i}
                    buttonRef={(el) => {
                      slideRefs.current[i] = el;
                    }}
                    dataIndex={i}
                    src={m.url}
                    alt={alt(i)}
                    priority={i === 0}
                    eager={isDesktop === false}
                    sizes={ORIGINALS_STAGE_SIZES}
                    hero={i === 0}
                    label={`Zoom image ${i + 1} of ${count}`}
                    resetKey={mobileActive}
                    className="relative aspect-[2/3] w-full shrink-0 snap-center bg-[var(--aw-secondary)]"
                  />
                ),
              )}
            </div>
            {count > 1 && (
              <>
                <div className="pointer-events-none absolute right-4 top-4 rounded-full bg-white/85 px-3 py-1 text-[10px] font-medium tracking-[0.2em] text-[var(--aw-ink)] backdrop-blur">
                  {mobileActive + 1} / {count}
                </div>
                <div aria-hidden className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
                  {images.map((_, i) => (
                    <span
                      key={i}
                      className={`relative h-1 overflow-hidden rounded-full transition-all duration-300 ${
                        i === mobileActive ? "w-6 bg-white/45" : "w-1.5 bg-white opacity-60"
                      }`}
                    >
                      {i === mobileActive && (
                        <span
                          key={autoCycle}
                          className={`absolute inset-0 origin-left bg-white ${autoRunning ? "pdp-auto-x" : ""}`}
                          style={fillStyle(i)}
                        />
                      )}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Desktop pinned stage — photos slide in as the page scrolls */}
          <div className="relative hidden h-full overflow-hidden [container-type:size] lg:flex lg:items-center lg:justify-center">
            {/* 2:3 photo frame — the largest that fits the column (width ≤ column, height ≤ stage) */}
            <div className="relative aspect-[2/3] w-[min(100cqw,66.667cqh)] overflow-hidden bg-[var(--aw-secondary)]">
            {images.map((m, i) =>
              m.type === "video" ? (
                <VideoSlide
                  key={m.url + i}
                  src={m.url}
                  label={`${name} video`}
                  playing={i === active}
                  ariaHidden={i !== active}
                  style={{ transform: `translate3d(0, ${(i - active) * 100}%, 0)` }}
                  className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
                />
              ) : (
              <ZoomSlide
                key={m.url + i}
                src={m.url}
                alt={alt(i)}
                priority={i === 0}
                eager={isDesktop === true}
                sizes={ORIGINALS_STAGE_SIZES}
                hero={i === 0}
                label={`Zoom image ${i + 1} of ${count}`}
                tabIndex={i === active ? 0 : -1}
                ariaHidden={i !== active}
                resetKey={active}
                style={{ transform: `translate3d(0, ${(i - active) * 100}%, 0)` }}
                wrapperClassName={`absolute inset-0 transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  i === active ? "scale-100" : "scale-110"
                }`}
                className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.76,0,0.24,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--aw-ink)]"
              />
              ),
            )}

            {/* Counter + dots sit on the photo itself, on frosted pills so they read on light and dark shots. */}
            {count > 1 && (
              <>
                <span className="pointer-events-none absolute right-4 top-4 z-10 rounded-full bg-white/85 px-3 py-1 text-[10px] font-medium tabular-nums tracking-[0.2em] text-[var(--aw-ink)] backdrop-blur">
                  {String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
                </span>
                <div className="absolute right-4 top-1/2 z-10 flex -translate-y-1/2 flex-col items-center gap-0.5 rounded-full bg-white/80 p-1 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)] backdrop-blur-md">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => goTo(i)}
                      aria-label={`Go to image ${i + 1}`}
                      aria-pressed={i === active}
                      className="group/dot flex w-6 justify-center rounded-full py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aw-ink)]"
                    >
                      <span
                        className={`relative block w-1 overflow-hidden rounded-full transition-all duration-500 ${
                          i === active ? "h-8 bg-[var(--aw-ink)]/20" : "h-2 bg-[var(--aw-ink)]/25 group-hover/dot:bg-[var(--aw-ink)]/50"
                        }`}
                      >
                        {i === active && (
                          <span
                            key={autoCycle}
                            className={`absolute inset-0 origin-top bg-[var(--aw-ink)] ${autoRunning ? "pdp-auto-y" : ""}`}
                            style={fillStyle(i)}
                          />
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
            </div>

            {count > 1 && (
              <>
                <div
                  aria-hidden
                  className={`pointer-events-none absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2 transition-opacity duration-500 ${
                    active === 0 ? "opacity-100" : "opacity-0"
                  }`}
                >
                  <span className="text-[9px] uppercase tracking-[0.3em] text-[var(--aw-ink)]/60">
                    Scroll
                  </span>
                  <span className="relative h-8 w-px overflow-hidden bg-[var(--aw-ink)]/15">
                    <span className="absolute inset-0 animate-scroll-cue bg-[var(--aw-ink)]" />
                  </span>
                </div>
              </>
            )}
          </div>
        </section>

        {/* ── Left: description ── */}
        <div className="no-scrollbar lg:order-1 lg:flex lg:h-full lg:flex-col lg:overflow-y-auto">
          {/* my-auto centres when there is room, starts at the top when there isn't */}
          <div className="lg:my-auto">{info}</div>
        </div>

        {/* ── Right: sizing & add to bag ── */}
        <div className="no-scrollbar lg:order-3 lg:flex lg:h-full lg:flex-col lg:overflow-y-auto">
          <div className="lg:my-auto">{actions}</div>
        </div>
      </div>

    </div>
  );
}
