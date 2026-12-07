import type { ProductMedia } from "@/types";

const norm = (s: string | undefined) => (s ?? "").trim().toLowerCase();

/** Index of the first photo tagged with this colour in the admin, or -1. */
export function photoIndexForColour(media: ProductMedia[] | undefined, colour: string | undefined): number {
  if (!media || !norm(colour)) return -1;
  return media.findIndex((m) => m.type === "image" && norm(m.color) === norm(colour));
}

/** Window event the product page's colour swatches send so the photo stage can follow. */
export const COLOUR_PICKED_EVENT = "rule:colour-picked";
