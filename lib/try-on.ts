import type { TryOn, TryOnKind } from "@/types";

/**
 * Live try-on maths. MediaPipe Pose gives 33 body points per webcam frame;
 * each kind pins the product image to a pair of "anchor" joints and stretches
 * it towards the next joints down, so the image follows the shopper as they
 * move, lean or turn. Everything here is pure so the admin and shop share it.
 *
 * Landmark indices: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker
 * Odd indices are the person's left side, which is the screen's left in the
 * mirrored (selfie) view — so the image's left edge goes on the odd joint.
 */

type KindConfig = {
  label: string;
  /** Anchor joints: [person's left, person's right]. */
  anchor: [number, number];
  /** Joints the image stretches towards, nearest first; null keeps the image's aspect ratio. */
  towards: { joints: [number, number]; scale: number }[] | null;
  /** Anchor → "towards" distance as a multiple of the anchor width, when those joints are out of view. */
  fallback: number;
  defaults: Pick<TryOn, "width" | "anchor" | "length">;
  /** Shown when the anchor joints aren't visible. */
  hint: string;
};

export const TRY_ON_KINDS: Record<TryOnKind, KindConfig> = {
  top: {
    label: "Upper body — tees, hoodies, jackets",
    anchor: [11, 12], // shoulders
    towards: [{ joints: [23, 24], scale: 1 }], // hips
    fallback: 1.4,
    defaults: { width: 2.2, anchor: 0.12, length: 1.1 },
    hint: "Step back so your shoulders and chest are in view",
  },
  bottom: {
    label: "Lower body — trousers, leggings, shorts",
    anchor: [23, 24], // hips
    towards: [
      { joints: [27, 28], scale: 1 }, // ankles
      { joints: [25, 26], scale: 2 }, // knees (halfway down)
    ],
    fallback: 4.5,
    defaults: { width: 2.2, anchor: 0.06, length: 1.0 },
    hint: "Step back so your hips and legs are in view",
  },
  head: {
    label: "Head — caps, hats",
    anchor: [7, 8], // ears
    towards: null,
    fallback: 0,
    defaults: { width: 1.7, anchor: 1.25, length: 1 },
    hint: "Face the camera so your head is in view",
  },
};

export const TRY_ON_LIMITS = {
  width: { min: 0.5, max: 5, step: 0.05 },
  anchor: { min: 0, max: 1.5, step: 0.01 },
  length: { min: 0.2, max: 2, step: 0.01 },
} as const;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Best guess at the kind from a category, for new try-on images. */
export function guessTryOnKind(categorySlug: string): TryOnKind {
  if (/cap|hat|beanie/.test(categorySlug)) return "head";
  if (/trouser|denim|jean|legging|short|jogger|pant|skirt/.test(categorySlug)) return "bottom";
  return "top";
}

export function defaultTryOn(image: string, kind: TryOnKind): TryOn {
  return { image, kind, ...TRY_ON_KINDS[kind].defaults };
}

/** Reads a stored try-on value, filling in or clamping anything missing / out of range. */
export function normalizeTryOn(raw: unknown): TryOn | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.image !== "string" || !r.image) return null;
  const kind = (Object.keys(TRY_ON_KINDS) as TryOnKind[]).includes(r.kind as TryOnKind) ? (r.kind as TryOnKind) : "top";
  const d = TRY_ON_KINDS[kind].defaults;
  const num = (v: unknown, fallback: number, key: keyof typeof TRY_ON_LIMITS) => {
    const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
    return clamp(n, TRY_ON_LIMITS[key].min, TRY_ON_LIMITS[key].max);
  };
  return {
    image: r.image,
    kind,
    width: num(r.width, d.width, "width"),
    anchor: num(r.anchor, d.anchor, "anchor"),
    length: num(r.length, d.length, "length"),
  };
}

/** A body point in canvas pixels (already mirrored for the selfie view). */
export type BodyPoint = { x: number; y: number; visibility?: number };

const VISIBLE = 0.5;
const seen = (p: BodyPoint | undefined): p is BodyPoint => !!p && (p.visibility ?? 1) >= VISIBLE;

/**
 * Canvas transform (for ctx.setTransform) that draws an `iw × ih` product
 * image onto the body, or null when the anchor joints aren't in view.
 */
export function tryOnTransform(
  points: BodyPoint[],
  t: TryOn,
  iw: number,
  ih: number,
): [number, number, number, number, number, number] | null {
  const cfg = TRY_ON_KINDS[t.kind];
  const L = points[cfg.anchor[0]];
  const R = points[cfg.anchor[1]];
  if (!seen(L) || !seen(R)) return null;

  const mid = { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 };
  const span = { x: R.x - L.x, y: R.y - L.y }; // screen-left joint → screen-right joint
  if (Math.hypot(span.x, span.y) < 4) return null; // side-on: nothing sensible to draw

  // Image x-axis: the full image width, centred on the anchor joints.
  const across = { x: span.x * t.width, y: span.y * t.width };
  // "Down" the body, perpendicular to the anchor line (screen y grows downwards).
  const perp = { x: -span.y, y: span.x };

  let yAxis: { x: number; y: number };
  if (cfg.towards) {
    let down = { x: perp.x * cfg.fallback, y: perp.y * cfg.fallback };
    for (const { joints, scale } of cfg.towards) {
      const a = points[joints[0]];
      const b = points[joints[1]];
      if (seen(a) && seen(b)) {
        down = { x: ((a.x + b.x) / 2 - mid.x) * scale, y: ((a.y + b.y) / 2 - mid.y) * scale };
        break;
      }
    }
    // Rows below the anchor line stretch down to `length` of the way to the next joints.
    const k = t.length / (Math.max(0.05, 1 - Math.min(t.anchor, 0.95)) * ih);
    yAxis = { x: down.x * k, y: down.y * k };
  } else {
    // Keep the image's own proportions (caps).
    yAxis = { x: (perp.x * t.width) / iw, y: (perp.y * t.width) / iw };
  }

  const xAxis = { x: across.x / iw, y: across.y / iw };
  const origin = {
    x: mid.x - across.x / 2 - yAxis.x * t.anchor * ih,
    y: mid.y - across.y / 2 - yAxis.y * t.anchor * ih,
  };
  return [xAxis.x, xAxis.y, yAxis.x, yAxis.y, origin.x, origin.y];
}
