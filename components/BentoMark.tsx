import type { CSSProperties } from "react";

/**
 * The six-panel bento layout (on a 4×4 grid) shared by the opening intro,
 * the loading screen and the 404 page, so they read as one motif.
 */
export const BENTO_AREAS = [
  "2 / 2 / 3 / 3", // small square, centre
  "2 / 3 / 4 / 5", // big square, right
  "1 / 1 / 3 / 2", // tall, left
  "1 / 2 / 2 / 5", // wide, top
  "3 / 1 / 5 / 3", // big square, bottom left
  "4 / 3 / 5 / 5", // wide, bottom right
] as const;

/**
 * Static bento mark. Each panel gets `blockClassName` plus a `--i` index
 * (for staggered CSS animation); the panel at `missing` is rendered with
 * `missingClassName` instead — an empty slot.
 */
export default function BentoMark({
  className = "",
  blockClassName,
  missing,
  missingClassName = "",
  children,
}: {
  className?: string;
  blockClassName: string;
  missing?: number;
  missingClassName?: string;
  /** Extra content placed in the grid (e.g. a floating piece). */
  children?: React.ReactNode;
}) {
  return (
    <div aria-hidden className={`grid grid-cols-4 grid-rows-4 ${className}`}>
      {BENTO_AREAS.map((area, i) => (
        <span
          key={area}
          className={i === missing ? missingClassName : blockClassName}
          style={{ gridArea: area, "--i": i } as CSSProperties}
        />
      ))}
      {children}
    </div>
  );
}
