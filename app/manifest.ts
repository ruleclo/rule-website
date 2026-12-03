import type { MetadataRoute } from "next";
import { SHOP_NAME } from "@/lib/seo";
import { SINGLE_SHOP } from "@/lib/shops";

/** Name and icon used when the site is added to a phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SINGLE_SHOP ? SHOP_NAME[SINGLE_SHOP] : "RULE",
    short_name: "RULE",
    description: "Everyday clothing from Rule, delivered across Nepal.",
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#111111",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
