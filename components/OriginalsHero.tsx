"use client";
import { shopHref } from "@/lib/shops";

import Link from "@/components/ShopLink";
import { Fragment, useEffect, useRef, type CSSProperties } from "react";
import ProductImage from "@/components/ProductImage";
import JustDroppedCard, { type HeroFeature } from "@/components/JustDroppedCard";
import { ArrowRight } from "@/components/icons";
import { CENTER_FOCUS, DEFAULT_HERO_IMAGES, heroObjectPosition, type HeroFocus } from "@/lib/home-hero";

export type { HeroFeature };

/** Headline, line by line; `em` words are set in italic. */
const headline: { word: string; em?: boolean }[][] = [
  [{ word: "For" }, { word: "those" }, { word: "who" }, { word: "dare" }],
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
      aria-label="Rule introduction"
      className="relative h-[100svh] min-h-[600px] overflow-hidden bg-black"
    >
      {/* The photo starts under the fixed bar (89px on phones, 97px from sm, with
          the announcement strip), so the bar never hides the top of it. The bar is
          solid over the hero, so the parallax gap above the photo stays behind it.
          The phone and computer marks in components/admin/HomeHeroManager.tsx
          follow this layout. */}
      <div ref={mediaRef} className="absolute inset-x-0 bottom-0 top-[89px] will-change-transform sm:top-[97px]">
        <div className="absolute inset-0 animate-hero-zoom">
          <ProductImage
            preset="banner"
            src={image}
            alt="Rule everyday fashion"
            fill
            priority
            sizes="100vw"
            style={{ objectPosition: heroObjectPosition(focus) }}
            className="object-cover transition-opacity duration-1000"
          />
        </div>
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.35)_100%)]" />
      {/* Phones stack the text and the card along the bottom: a deeper fade there
          keeps them readable on any photo and leaves the top of it clear. */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/80 via-black/40 to-transparent md:hidden" />
      <div ref={shadeRef} aria-hidden className="absolute inset-0 bg-black opacity-0" />

      {/* Everything sits along the bottom, so the top of the photo stays clear.
          Phones: text, buttons, then the "Just dropped" card. From lg the card
          moves to the right of the text. */}
      <div
        ref={contentRef}
        className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-6 px-5 pb-8 will-change-transform sm:gap-10 sm:px-10 sm:pb-16 lg:flex-row lg:items-end lg:justify-between lg:px-16"
      >
        <div className="max-w-3xl">
          <p className="rise-in rise-in-1 text-xs font-semibold uppercase tracking-[0.25em] text-white/90">
            Rule.clo
          </p>

          <h1 className="hero-condensed mt-3 text-[clamp(2.75rem,6.5vw,5.5rem)] text-white">
            {/* The page's main heading names the brand for search engines and screen readers; the design shows only the line. */}
            <span className="sr-only">RULE: </span>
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
            className="rise-in mt-4 max-w-xl text-[13px] font-medium uppercase tracking-[0.08em] text-white/90 sm:text-base"
            style={{ animationDelay: "0.75s" }}
          >
            Breaking the norms. Setting the standard.
          </p>

          {/* Phones: two equal buttons side by side. Shop now is solid white, the one
              thing that stands out on the photo (bg-white turns dark grey in the
              Originals theme, so the white comes from --brand-contrast). */}
          <div
            className="rise-in mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:flex sm:flex-wrap sm:items-center"
            style={{ animationDelay: "0.9s" }}
          >
            <Link
              href={shopHref("originals", "/shop")}
              className="group relative inline-flex min-h-12 items-center justify-center gap-2.5 overflow-hidden rounded-full bg-[var(--brand-contrast)] px-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#0a0a0a] transition-transform active:scale-[0.97] sm:gap-3 sm:px-8 sm:tracking-[0.22em]"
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
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/60 px-4 text-xs font-semibold uppercase tracking-[0.18em] text-white backdrop-blur-md transition-colors hover:border-white hover:bg-white/10 sm:px-8 sm:tracking-[0.22em]"
            >
              {/* "Explore categories" doesn't fit half a phone screen. */}
              <span className="sm:hidden">Categories</span>
              <span className="hidden sm:inline">Explore categories</span>
            </a>
          </div>
        </div>

        {features.length > 0 && (
          // Hidden on short screens (small phones, landscape), where it would push the
          // text up over the photo or under the menu.
          <JustDroppedCard
            items={features}
            className="rise-in shrink-0 [@media(max-height:700px)]:hidden"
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
