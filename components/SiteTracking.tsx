"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { captureVisitSource } from "@/lib/attribution";
import { loadPixel, track } from "@/lib/pixel";

/**
 * On every shop page view: remembers where the visitor came from (for their
 * order) and reports the page view to the Meta Pixel. Admin pages are left out.
 */
export default function SiteTracking() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    captureVisitSource();
    loadPixel();
    track("PageView");
  }, [pathname]);
  return null;
}
