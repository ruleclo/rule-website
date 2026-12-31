"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ComponentProps, type FocusEvent, type PointerEvent } from "react";

/** Resting on a link this long counts as interest; scrolling or sweeping past doesn't. */
const INTENT_MS = 80;

type ShopLinkProps = Omit<ComponentProps<typeof Link>, "href" | "prefetch"> & { href: string };

/**
 * The shop's link. next/link loads the page behind every link that scrolls into
 * view, and each of those is a Cloudflare Worker request (one scroll of the home
 * page made 30). This loads a page only when the visitor points at, presses or
 * tabs to its link, so opening it still feels instant.
 */
export default function ShopLink({ href, onPointerEnter, onPointerLeave, onFocus, ...props }: ShopLinkProps) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const load = () => {
    if (href.startsWith("/")) router.prefetch(href);
  };

  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onPointerEnter={(e: PointerEvent<HTMLAnchorElement>) => {
        onPointerEnter?.(e);
        clearTimeout(timer.current);
        timer.current = setTimeout(load, INTENT_MS);
      }}
      // Also sent when a touch turns into a scroll.
      onPointerLeave={(e: PointerEvent<HTMLAnchorElement>) => {
        onPointerLeave?.(e);
        clearTimeout(timer.current);
      }}
      onFocus={(e: FocusEvent<HTMLAnchorElement>) => {
        onFocus?.(e);
        // Keyboard only: a mouse or finger press also focuses the link, and is handled above.
        if (e.currentTarget.matches(":focus-visible")) load();
      }}
    />
  );
}
