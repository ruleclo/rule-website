import type { HeroFrame } from "@/components/admin/HeroPositioner";
import type { Brand } from "@/types";

/**
 * Preview frames for positioning a category photo (admin → Categories → Edit).
 * Each frame has the shape the site crops the photo to, plus stand-ins for the
 * text and buttons drawn over it, so the admin can keep faces and products clear.
 */

/** A stand-in shape, in CSS px as measured on the site at `siteWidth`. */
type Mark = { left?: number; right?: number; top?: number; bottom?: number; w: number; h: number; className: string };

const TEXT = "rounded-[0.8cqw] bg-white/85";
const SOFT = "rounded-full bg-white/55";

function Overlay({ siteWidth, gradient, marks }: { siteWidth: number; gradient: string; marks: Mark[] }) {
  // Site px → % of this preview's width, so the stand-ins scale with the frame.
  const cq = (px: number | undefined) => (px === undefined ? undefined : `${(px / siteWidth) * 100}cqw`);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className={`absolute inset-0 ${gradient}`} />
      {marks.map((m, i) => (
        <span
          key={i}
          className={`absolute ${m.className}`}
          style={{ left: cq(m.left), right: cq(m.right), top: cq(m.top), bottom: cq(m.bottom), width: cq(m.w), height: cq(m.h) }}
        />
      ))}
    </div>
  );
}

/** Originals home, phones & tablets: swipeable 3:4 cards (281 px wide on a 390 px phone). */
const originalsCard = (
  <Overlay
    siteWidth={281}
    gradient="bg-gradient-to-t from-black/75 via-black/10 to-black/25"
    marks={[
      { left: 16, top: 16, w: 40, h: 9, className: SOFT },
      { left: 16, bottom: 34, w: 120, h: 22, className: TEXT },
      { left: 16, bottom: 18, w: 70, h: 7, className: SOFT },
      { right: 16, bottom: 16, w: 36, h: 36, className: "rounded-full bg-white" },
    ]}
  />
);

/** Originals home, computers: the photo stage beside the category list (530 px wide at 1440). */
function originalsStage(siteWidth: number, hasTagline: boolean) {
  const marks: Mark[] = [
    { left: 40, bottom: 40, w: 150, h: 34, className: "rounded-full bg-white/90" },
    { left: 40, bottom: hasTagline ? 190 : 110, w: 150, h: 8, className: SOFT },
  ];
  if (hasTagline) {
    marks.push(
      { left: 40, bottom: 138, w: 300, h: 30, className: TEXT },
      { left: 40, bottom: 98, w: 210, h: 30, className: TEXT },
    );
  }
  return <Overlay siteWidth={siteWidth} gradient="bg-gradient-to-t from-black/70 via-black/5 to-transparent" marks={marks} />;
}

/** Living & Decor home: 4:5 category cards. */
const decorCard = (
  <Overlay
    siteWidth={331}
    gradient="bg-gradient-to-t from-[#14100f]/65 via-[#14100f]/10 to-transparent"
    marks={[
      { left: 20, bottom: 62, w: 70, h: 9, className: SOFT },
      { left: 20, bottom: 22, w: 150, h: 28, className: TEXT },
      { right: 20, bottom: 20, w: 40, h: 40, className: "rounded-lg bg-white" },
    ]}
  />
);

// Previews share one height (≈160 px) so the different crops are easy to compare.
export function categoryFrames(brand: Brand, hasTagline: boolean): HeroFrame[] {
  if (brand === "decor") {
    return [{ label: "Home page card", ratio: 4 / 5, className: "w-[176px]", sizes: "176px", overlay: decorCard }];
  }
  return [
    { label: "Phone", ratio: 3 / 4, className: "w-[120px]", sizes: "120px", overlay: originalsCard },
    { label: "Laptop", ratio: 0.83, className: "w-[133px]", sizes: "133px", overlay: originalsStage(530, hasTagline) },
    { label: "Big screen", ratio: 1.15, className: "w-[184px]", sizes: "184px", overlay: originalsStage(734, hasTagline) },
  ];
}
