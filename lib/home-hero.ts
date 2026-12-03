import type { Brand } from "@/types";

/** Built-in hero photos, used until a different one is chosen in the admin (Home hero). */
export const DEFAULT_HERO_IMAGES: Record<Brand, string> = {
  originals: "/Karmalu-images/mainimage.png",
  decor: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1600&q=85",
};

/**
 * Which part of the hero photo stays in view when the screen crops it,
 * as CSS object-position percentages (0 = left/top, 100 = right/bottom).
 */
export type HeroFocus = { x: number; y: number };

export const CENTER_FOCUS: HeroFocus = { x: 50, y: 50 };

export type HomeHero = { image: string; focus: HeroFocus };

export type HomeSettingsRow = {
  brand: Brand;
  hero_image: string | null;
  /** Missing until the latest supabase/home_settings.sql has been run. */
  hero_focus_x?: number | null;
  hero_focus_y?: number | null;
  updated_at: string;
};

/** A focus percentage clamped to 0–100 (one decimal); anything unusable becomes 50 (centre). */
export function toFocus(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return 50;
  return Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
}

export function heroObjectPosition({ x, y }: HeroFocus) {
  return `${x}% ${y}%`;
}

/** `style` for a photo with a chosen position; nothing when it's centred (the CSS default). */
export function focusStyle(focus: HeroFocus | undefined) {
  return focus && (focus.x !== 50 || focus.y !== 50) ? { objectPosition: heroObjectPosition(focus) } : undefined;
}

/**
 * True when Supabase says catalog_categories has no photo-position columns yet,
 * i.e. supabase/category_focus.sql hasn't been run.
 */
export function categoryFocusNeedsUpdate(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return ["42703", "PGRST204"].includes(error.code ?? "") || /image_focus_[xy]/i.test(error.message ?? "");
}

/**
 * True when Supabase says home_settings (or its photo-position columns) doesn't
 * exist yet, i.e. the latest supabase/home_settings.sql hasn't been run.
 */
export function homeSettingsNeedsUpdate(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    ["42P01", "PGRST205", "42703", "PGRST204"].includes(error.code ?? "") ||
    /could not find the table|hero_focus_[xy]/i.test(error.message ?? "")
  );
}
