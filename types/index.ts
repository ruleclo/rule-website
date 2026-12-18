import type { StoredSizeChart } from "@/lib/size-chart";

export type Brand = "originals";

/** Stock from Rulify: the total, and per size/colour for clothing. */
export interface ProductStock {
  total: number;
  variants: { size: string; color: string; quantity: number }[];
}

export interface Category {
  slug: string;
  name: string;
  tagline: string;
  image: string;
  /** Part of the photo kept in view when it's cropped (object-position %, set in admin → Categories). Centre if missing. */
  focus?: { x: number; y: number };
}

/** A photo or video attached to a product (stored in the catalogue database). */
export interface ProductMedia {
  url: string;
  type: "image" | "video";
  publicId?: string;
  /** Colour label (from the product's colours) this photo shows; picked in the admin. */
  color?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: Brand;
  categorySlug: string;
  category: string;
  tags?: string[];
  price: number;
  oldPrice?: number;
  image: string;
  hoverImage?: string;
  gallery: string[];
  /** Ordered photos and videos (database products only; `gallery` holds the photo URLs). */
  media?: ProductMedia[];
  /** Position in the home page "New Arrivals" / "Featured" section (hand-picked in the admin). */
  homeRank?: number;
  /** Positions in the home page Bestsellers / Essentials / Sale sections (picked in the admin). */
  bestsellerRank?: number;
  essentialRank?: number;
  saleRank?: number;
  description: string;
  details: string[];
  badge?: string;
  rating: number;
  reviews: number;
  sizes?: string[];
  /** Either chart format — read it with normalizeSizeChart() from lib/size-chart. */
  sizeChart?: StoredSizeChart;
  colors?: { hex: string; label: string }[];
  /** The linked Rulify inventory product (set by the admin sync). */
  rulifyProductId?: string;
  /** Live stock from Rulify, when RULIFY_LIVE_STOCK is on. Missing = not tracked (always available). */
  stock?: ProductStock;
  /** Live webcam try-on settings (database products only). */
  tryOn?: TryOn;
}

/** Which part of the body a try-on image is pinned to. */
export type TryOnKind = "top" | "bottom" | "head";

/** How a transparent, front-view product image is laid over the shopper's webcam. See lib/try-on.ts. */
export interface TryOn {
  image: string;
  kind: TryOnKind;
  /** Image width ÷ the distance between the anchor joints (shoulders / hips / ears). */
  width: number;
  /** How far down the image (0 = top edge, 1 = bottom edge) the anchor joints sit. */
  anchor: number;
  /** top/bottom only: where the image's bottom edge lands, as a fraction of the way to hips / ankles. */
  length: number;
}

export interface CartItem {
  /** Unique per product+size+color combination — see createCartStore's cartItemKey. */
  id: string;
  productId: string;
  slug: string;
  name: string;
  price: number;
  /** Original price when the product is on sale (for "You save"). */
  oldPrice?: number;
  image: string;
  category: string;
  qty: number;
  size?: string;
  color?: string;
}
