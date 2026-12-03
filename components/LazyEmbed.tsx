"use client";

import { useEffect, useRef, useState } from "react";

/**
 * An iframe that only loads once it's about to scroll into view. The browser's
 * own `loading="lazy"` starts iframes thousands of pixels early, so heavy
 * embeds (Instagram) were loading alongside the hero on every visit. `delay`
 * staggers several embeds so they don't all start at the same moment.
 */
export default function LazyEmbed({
  src,
  title,
  className = "",
  delay = 0,
  noScroll = false,
}: {
  src: string;
  title: string;
  className?: string;
  delay?: number;
  /** Turn off the embed's own scrollbar (Instagram's profile widget forces one, which covers its grid on Windows). */
  noScroll?: boolean;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(false);

  useEffect(() => {
    const el = holder.current;
    if (!el || load) return;
    if (typeof IntersectionObserver === "undefined") {
      setLoad(true);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let idle: number | undefined;
    // Start the iframe when the page is idle (e.g. the shopper pauses scrolling),
    // so creating it never lands in the middle of a scroll frame.
    const mount = () => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(() => setLoad(true), { timeout: 1500 });
      else setLoad(true);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        timer = setTimeout(mount, delay);
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, [delay, load]);

  return (
    <div ref={holder} className={`relative ${className}`}>
      {load ? (
        <iframe
          title={title}
          src={src}
          scrolling={noScroll ? "no" : undefined}
          className="h-full w-full"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <div aria-hidden className="skeleton absolute inset-0 bg-gradient-to-br from-black/[0.03] via-black/[0.06] to-black/[0.03] bg-[length:200%_200%]" />
      )}
    </div>
  );
}
