"use client";
import { shopHref } from "@/lib/shops";

import Link from "next/link";
import { Fragment, useEffect, useRef, type CSSProperties } from "react";
import ProductImage from "@/components/ProductImage";
import JustDroppedCard, { type HeroFeature } from "@/components/JustDroppedCard";
import { ArrowRight } from "@/components/icons";
import { CENTER_FOCUS, DEFAULT_HERO_IMAGES, heroObjectPosition, type HeroFocus } from "@/lib/home-hero";

export type { HeroFeature };

/** Headline, line by line; `em` words are set in italic. */
const headline: { word: string; em?: boolean }[][] = [
  [{ word: "Wear" }, { word: "your" }],
  [{ word: "own", em: true }, { word: "story.", em: true }],
];

/**
 * Full-bleed Originals hero: slow drifting image with scroll parallax,
 * word-by-word headline rise, and a floating "just dropped" card.
 */
export default function OriginalsHero({
  image = DEFAULT_HERO_IMAGES.originals,
  focus = CENTER_FOCUS,
  features = [],
}: {
  /** Chosen in the admin (Home hero); falls back to the built-in photo. */
  image?: string;
  /** Part of the photo kept in view when the screen crops it (admin → Home hero). */
  focus?: HeroFocus;
  /** Newest pieces; they take turns on the "Just dropped" card. */
  features?: HeroFeature[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastY = -1;

    // The hero dims through a sibling overlay rather than fading the content:
    // opacity on the content wrapper would break its backdrop blurs and leave
    // invisible-but-focusable CTAs.
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const y = Math.min(window.scrollY, vh);
      // Pause the background drift while the hero is off screen (see globals.css).
      sectionRef.current?.classList.toggle("hero-offscreen", y >= vh);
      // Below the hero nothing changes, so skip the style writes entirely.
      if (y === lastY) return;
      lastY = y;
      if (mediaRef.current) {
        mediaRef.current.style.transform = `translate3d(0, ${y * 0.3}px, 0)`;
      }
      if (contentRef.current) {
        contentRef.current.style.transform = `translate3d(0, ${y * 0.12}px, 0)`;
      }
      if (shadeRef.current) {
        shadeRef.current.style.opacity = `${Math.min(0.6, y / vh)}`;
      }
    };
    const reset = () => {
      lastY = -1;
      sectionRef.current?.classList.remove("hero-offscreen");
      for (const el of [mediaRef.current, contentRef.current, shadeRef.current]) {
        el?.style.removeProperty("transform");
        el?.style.removeProperty("opacity");
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // A resize changes the hero's height, so redraw even at the same scroll position.
    const onResize = () => {
      lastY = -1;
      schedule();
    };
    const start = () => {
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", onResize);
      update();
    };
    const stop = () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      reset();
    };
    const onMotionChange = () => (motion.matches ? stop() : start());

    if (!motion.matches) start();
    motion.addEventListener("change", onMotionChange);
    return () => {
      motion.removeEventListener("change", onMotionChange);
      stop();
    };
  }, []);

  let wordIndex = 0;

  return (
    <section
      ref={sectionRef}
      aria-label="Karmalu Originals introduction"
      className="relative h-[100svh] min-h-[600px] overflow-hidden bg-[var(--aw-accent)]"
    >
      <div ref={mediaRef} className="absolute inset-0 will-change-transform">
        <div className="absolute inset-0 animate-hero-zoom">
          <ProductImage
            preset="banner"
            src={image}
            alt="Karmalu Originals everyday fashion"
            fill
            priority
            sizes="100vw"
            style={{ objectPosition: heroObjectPosition(focus) }}
            className="object-cover transition-opacity duration-1000"
          />
        </div>
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.35)_100%)]" />
      {/* Phones put the text at the top, so darken the top for legibility on any photo. */}
      <div aria-hidden className="absolute inset-x-0 top-0 h-3/5 bg-gradient-to-b from-black/70 via-black/30 to-transparent md:hidden" />
      <div ref={shadeRef} aria-hidden className="absolute inset-0 bg-black opacity-0" />

      {/* Phones: full height, text top-left and the "Just dropped" card at the bottom.
          Tablets/desktop: everything sits along the bottom. */}
      <div
        ref={contentRef}
        className="absolute inset-x-0 bottom-0 top-0 z-10 flex flex-col justify-between gap-6 px-6 pb-10 pt-20 will-change-transform sm:gap-10 sm:px-10 sm:pb-16 md:top-auto md:justify-end md:pt-28 lg:flex-row lg:items-end lg:justify-between lg:px-16"
      >
        <div className="max-w-3xl">
          <p className="rise-in rise-in-1 inline-flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.3em] text-white/80">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-white/70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
            Unique | EveryDay · Men &amp; women
          </p>

          <h1 className="mt-4 font-hero text-[clamp(2.75rem,7vw,5.75rem)] font-normal leading-[0.98] tracking-[-0.015em] text-white">
            {/* The page's main heading names the brand for search engines and screen readers; the design shows only the line. */}
            <span className="sr-only">KARMALU Originals: </span>
            {headline.map((line, li) => (
              <span key={li} className="block">
                {line.map(({ word, em }, wi) => {
                  const d = 200 + wordIndex++ * 90;
                  return (
                    <Fragment key={word}>
                      {wi > 0 && " "}
                      <span className="word-mask">
                        <span style={{ "--d": `${d}ms` } as CSSProperties}>
                          {em ? <em className="italic">{word}</em> : word}
                        </span>
                      </span>
                    </Fragment>
                  );
                })}{" "}
              </span>
            ))}
          </h1>

          <p
            className="rise-in mt-5 max-w-md text-[15px] leading-relaxed text-white/80"
            style={{ animationDelay: "0.75s" }}
          >
            Soft layers, easy fits and everyday staples, made to be worn your
            way.
          </p>

          <div
            className="rise-in mt-8 flex flex-wrap items-center gap-3"
            style={{ animationDelay: "0.9s" }}
          >
            <Link
              href={shopHref("originals", "/shop")}
              className="group relative inline-flex min-h-12 items-center justify-center gap-3 overflow-hidden rounded-full bg-white px-8 text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--aw-ink)] transition-transform active:scale-[0.97]"
            >
              <span className="absolute inset-0 origin-left scale-x-0 bg-[var(--aw-highlight)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100" />
              <span className="relative transition-colors duration-300 group-hover:text-white">
                Shop now
              </span>
              <ArrowRight
                size={14}
                className="relative transition-all duration-300 group-hover:translate-x-1 group-hover:text-white"
              />
            </Link>
            <a
              href="#categories"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/40 px-8 text-[11px] font-medium uppercase tracking-[0.22em] text-white backdrop-blur-md transition-colors hover:border-white hover:bg-white/10"
            >
              Explore categories
            </a>
          </div>
        </div>

        {features.length > 0 && (
          // Hidden on very short screens (landscape phones), where it would push the headline under the menu.
          <JustDroppedCard
            items={features}
            className="rise-in shrink-0 [@media(max-height:620px)]:hidden"
            style={{ animationDelay: "1.1s" }}
          />
        )}
      </div>

      <div
        aria-hidden
        className="absolute left-6 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex"
      >
        <span className="text-[9px] uppercase tracking-[0.3em] text-white/60 [writing-mode:vertical-rl]">
          Scroll
        </span>
        <span className="relative h-10 w-px overflow-hidden bg-white/20">
          <span className="absolute inset-0 animate-scroll-cue bg-white" />
        </span>
      </div>
    </section>
  );
}
