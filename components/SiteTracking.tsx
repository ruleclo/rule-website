"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { captureVisitSource } from "@/lib/attribution";

/**
 * On every shop page view: remembers where the visitor came from (Instagram,
 * Google, …) so their order shows its source in Rulify. Admin pages are left out.
 */
export default function SiteTracking() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    captureVisitSource();
  }, [pathname]);
  return null;
}
