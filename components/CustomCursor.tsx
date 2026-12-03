"use client";

import { useEffect } from "react";

/**
 * Turns on the shop's arrow cursor (styles in app/globals.css, "Custom
 * cursor") everywhere, admin included. It's a plain cursor image, so there's
 * nothing to animate. Karmify uses the same arrow (karmify/app/globals.css).
 */
export default function CustomCursor() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("shop-cursor");
    return () => root.classList.remove("shop-cursor");
  }, []);

  return null;
}
