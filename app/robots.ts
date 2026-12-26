import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** The shop is open to search engines; the admin and APIs aren't. The sitemap is on this site's own domain. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
