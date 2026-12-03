"use client";
import { SINGLE_SHOP } from "@/lib/shops";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getImageProps } from "next/image";
import { DETAIL_SIZES, IMAGE_QUALITY, ORIGINALS_STAGE_SIZES } from "@/lib/image";

const DURATION_MS = 1000;
/** Share of the timeline spent staggering cells from the centre outwards. */
const SPREAD = 0.42;
/** Enough keyframes that the per-cell easing curve stays smooth between them. */
const FRAMES = 60;
const PRODUCT_PATH = /\/product\/[^/]+\/?$/;
/** Longest we hold the old frame while the new hero photo decodes. */
const HERO_WAIT_MS = 300;
/** Safety net if the route never commits (e.g. navigation error). */
const ROUTE_WAIT_MS = 3000;

/** Fast start, long soft landing — each cube settles rather than snapping. */
const easeOutQuart = (t: number) => 1 - (1 - t) ** 4;

/**
 * Builds mask keyframes for the incoming page: one mask layer per grid cell,
 * each growing from its centre, with cells nearest the screen centre first.
 */
function cubeKeyframes(): Keyframe[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cols = vw >= 768 ? 8 : 4;
  const rows = Math.min(10, Math.max(4, Math.round((cols * vh) / vw)));
  const w = 100 / cols; // vw
  const h = 100 / rows; // vh

  const cells: { c: number; r: number; delay: number }[] = [];
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const maxDist = Math.hypot(cx, cy) || 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ c, r, delay: (Math.hypot(c - cx, r - cy) / maxDist) * SPREAD });
    }
  }

  const image = cells.map(() => "linear-gradient(#000 0 0)").join(",");
  const repeat = cells.map(() => "no-repeat").join(",");

  return Array.from({ length: FRAMES }, (_, f) => {
    const t = f / (FRAMES - 1);
    const sizes: string[] = [];
    const positions: string[] = [];
    for (const { c, r, delay } of cells) {
      const s = easeOutQuart(Math.min(1, Math.max(0, (t - delay) / (1 - SPREAD))));
      // +1px once visible hides hairline seams between neighbouring cells
      sizes.push(s === 0 ? "0px 0px" : `calc(${(w * s).toFixed(2)}vw + 1px) calc(${(h * s).toFixed(2)}vh + 1px)`);
      positions.push(`${(c * w + ((1 - s) * w) / 2).toFixed(2)}vw ${(r * h + ((1 - s) * h) / 2).toFixed(2)}vh`);
    }
    return {
      offset: t,
      maskImage: image,
      maskRepeat: repeat,
      maskSize: sizes.join(","),
      maskPosition: positions.join(","),
    } as Keyframe;
  });
}

function productAnchor(target: EventTarget | null): HTMLAnchorElement | null {
  const el = target as Element | null;
  const anchor = el?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!anchor) return null;
  const url = new URL(anchor.href, location.href);
  if (url.origin !== location.origin || !PRODUCT_PATH.test(url.pathname)) return null;
  return anchor;
}

/** The photo shown on the product card that links to the page. */
function cardPhoto(anchor: HTMLAnchorElement): HTMLImageElement | null {
  const scope = anchor.closest("[data-product-card]") ?? anchor;
  return scope.querySelector("img");
}

/** Original (un-optimized) URL behind a next/image `<img>`. */
function sourceUrl(img: HTMLImageElement): string | null {
  const src = img.currentSrc || img.src;
  if (!src) return null;
  const url = new URL(src, location.href);
  return url.pathname === "/_next/image" ? url.searchParams.get("url") : null;
}

const preloaded = new Set<string>();

/**
 * Warms the cache with the exact srcset candidate the product page's hero
 * will request, so the cubes reveal a finished photo, not a placeholder.
 */
function preloadHero(anchor: HTMLAnchorElement) {
  const img = cardPhoto(anchor);
  const src = img && sourceUrl(img);
  if (!src || preloaded.has(src)) return;
  preloaded.add(src);
  const originals = SINGLE_SHOP ? SINGLE_SHOP === "originals" : new URL(anchor.href).pathname.startsWith("/originals");
  const { props } = getImageProps({
    src,
    alt: "",
    fill: true,
    sizes: originals ? ORIGINALS_STAGE_SIZES : DETAIL_SIZES,
    quality: IMAGE_QUALITY.detail,
  });
  const pre = new Image();
  pre.decoding = "async";
  if (props.sizes) pre.sizes = props.sizes;
  if (props.srcSet) pre.srcset = props.srcSet;
  pre.src = props.src;
}

/** Waits (briefly) for the incoming page's visible hero photo to decode. */
function waitForHero(): Promise<void> {
  const hero = Array.from(document.querySelectorAll<HTMLElement>("[data-vt-hero]")).find(
    (el) => el.getClientRects().length > 0,
  );
  const img = hero?.querySelector("img");
  if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
  return Promise.race([
    img.decode().catch(() => {}),
    new Promise<void>((r) => setTimeout(r, HERO_WAIT_MS)),
  ]);
}

/**
 * Product-page transition: when a link to a product page is clicked, the
 * current page stays on screen while the product page appears over it in
 * cubes, starting at the centre and spreading outwards.
 *
 * Uses the View Transitions API (the browser snapshots the outgoing page).
 * Where that's unavailable, or with reduced motion, navigation is unchanged.
 */
export default function ProductTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const finishNavigation = useRef<(() => void) | null>(null);

  // The new route has committed — let the view transition capture it.
  // (Resolve directly: rendering, and so requestAnimationFrame, is paused
  // while the transition waits on this promise.)
  useEffect(() => {
    const finish = finishNavigation.current;
    if (!finish) return;
    finishNavigation.current = null;
    finish();
  }, [pathname]);

  useEffect(() => {
    const onHover = (e: PointerEvent) => {
      const anchor = productAnchor(e.target);
      if (anchor) preloadHero(anchor);
    };

    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        !document.startViewTransition ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      const target = e.target as Element | null;
      const anchor = productAnchor(target);
      // Buttons inside product cards (add to bag, wishlist) handle their own clicks.
      if (!anchor || target?.closest("button")) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, location.href);
      if (url.pathname === location.pathname) return;

      // Stops next/link from navigating; we navigate inside the transition.
      e.preventDefault();
      preloadHero(anchor);
      // Built now, while the old page is still interactive, not mid-transition.
      const keyframes = cubeKeyframes();

      const root = document.documentElement;
      root.classList.add("cube-vt");
      const transition = document.startViewTransition(async () => {
        await new Promise<void>((resolve) => {
          finishNavigation.current = resolve;
          setTimeout(resolve, ROUTE_WAIT_MS);
          router.push(url.pathname + url.search + url.hash);
        });
        await waitForHero();
      });

      transition.ready
        .then(() => {
          root.animate(keyframes, {
            duration: DURATION_MS,
            easing: "linear",
            fill: "both",
            pseudoElement: "::view-transition-new(root)",
          });
          // Dim the old page in place: fading over a dark backdrop reads as a
          // brightness dim but stays on the compositor (no filter). No scale —
          // shrinking it would expose the backdrop as black borders.
          root.animate(
            [{ opacity: 1 }, { opacity: 0.55 }],
            {
              duration: DURATION_MS,
              easing: "cubic-bezier(0.33, 1, 0.68, 1)",
              fill: "both",
              pseudoElement: "::view-transition-old(root)",
            },
          );
        })
        .catch(() => {});
      transition.finished.finally(() => root.classList.remove("cube-vt"));
    };

    document.addEventListener("pointerover", onHover, { passive: true });
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerover", onHover);
      document.removeEventListener("click", onClick, true);
    };
  }, [router]);

  return null;
}
