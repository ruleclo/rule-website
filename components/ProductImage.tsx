"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  IMAGE_QUALITY,
  CARD_SIZES,
  DETAIL_SIZES,
  BANNER_SIZES,
  cloudinarySource,
} from "@/lib/image";

type Preset = "card" | "detail" | "banner" | "thumb";

const PRESET_QUALITY: Record<Preset, number> = {
  card: IMAGE_QUALITY.card,
  detail: IMAGE_QUALITY.detail,
  banner: IMAGE_QUALITY.banner,
  thumb: IMAGE_QUALITY.card,
};

const PRESET_SIZES: Record<Preset, string> = {
  card: CARD_SIZES,
  detail: DETAIL_SIZES,
  banner: BANNER_SIZES,
  thumb: "72px",
};

type ProductImageProps = Omit<ImageProps, "quality" | "sizes" | "placeholder"> & {
  /** Sizing/quality preset — picks the right srcset breakpoints and compression for the context. */
  preset: Preset;
  /** Override the preset's default `sizes` string when the layout needs something custom. */
  sizes?: string;
  /** Override the preset's default quality. */
  quality?: number;
  /** Fires the fade-in once the optimized image has actually loaded. */
  className?: string;
  /**
   * Start downloading at once (at low priority) instead of waiting until the
   * image nears the screen. For galleries and carousels whose next photo sits
   * off to the side: lazy loading only started it once it was swiped or
   * scrolled in, so it showed the shimmer first.
   */
  eager?: boolean;
};

const noSubscription = () => () => {};

/**
 * Thin, typed wrapper around `next/image` that standardizes sizing, quality
 * and loading behavior across product cards, detail galleries and banners.
 *
 * Shows a shimmer skeleton until the image loads, then fades it in — a
 * pragmatic stand-in for `placeholder="blur"`, which next/image can only
 * auto-generate for locally-imported (not remote-URL) images. Once real
 * product photos live under /public/images and are statically imported,
 * swap to `placeholder="blur"` with zero API changes here.
 */
export default function ProductImage({
  preset,
  sizes,
  quality,
  className = "",
  alt,
  onLoad,
  eager = false,
  ...rest
}: ProductImageProps) {
  const [loaded, setLoaded] = useState(false);
  // False for photos that arrive in the server's HTML, true for ones React adds
  // later (moving between pages, hover photos).
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  const [addedLater] = useState(inBrowser);
  // Fade only images that arrive after mount; ones already cached (or loaded
  // before hydration) appear at once instead of flickering in.
  const [fade, setFade] = useState(false);
  const mountedAt = useRef(0);
  useEffect(() => {
    mountedAt.current = performance.now();
  }, []);
  const isLocal = typeof rest.src === "string" && rest.src.startsWith("/images/");
  const src = typeof rest.src === "string" ? cloudinarySource(rest.src) : rest.src;
  // Photos in the server's HTML, and priority ones, are never hidden: they paint
  // over the skeleton as soon as the bytes arrive, without waiting for the
  // page's code. Only photos added later start hidden and fade in.
  const hidden = addedLater && !loaded && !rest.priority;

  return (
    <>
      {!loaded && (
        <div
          aria-hidden
          className="absolute inset-0 skeleton bg-gradient-to-br from-black/5 via-black/10 to-black/5 bg-[length:200%_200%]"
        />
      )}
      <Image
        {...rest}
        src={src}
        alt={alt}
        unoptimized={isLocal}
        quality={quality ?? PRESET_QUALITY[preset]}
        sizes={sizes ?? PRESET_SIZES[preset]}
        loading={rest.priority ? undefined : eager ? "eager" : "lazy"}
        fetchPriority={!rest.priority && eager ? "low" : rest.fetchPriority}
        className={`${hidden ? "opacity-0" : fade ? "img-fade-in" : ""} ${className}`}
        onLoad={(e) => {
          if (addedLater && !rest.priority && mountedAt.current && performance.now() - mountedAt.current > 60) setFade(true);
          setLoaded(true);
          onLoad?.(e);
        }}
      />
    </>
  );
}
