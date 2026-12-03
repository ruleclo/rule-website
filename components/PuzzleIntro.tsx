"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { BENTO_AREAS } from "@/components/BentoMark";

/** Gaps open — the screen becomes separate glass panels. */
const SPLIT_S = 0.6;
/** First panel starts gliding away. */
const SLIDE_S = 0.95;
const STAGGER_S = 0.09;
const SLIDE_DURATION_S = 1.1;

/**
 * The shared bento layout — six glass panels of different shapes that tile
 * the screen. Each glides out towards its nearest edge with a slight tilt
 * (the inner one shrinks away), in BENTO_AREAS order.
 */
const EXITS = [
  "scale(0.4)", // small square, centre
  "translateX(115%) rotate(1.5deg)", // big square, right
  "translateX(-115%) rotate(-1.5deg)", // tall, left
  "translateY(-120%) rotate(-1deg)", // wide, top
  "translateX(-115%) rotate(1deg)", // big square, bottom left
  "translateY(120%) rotate(-1deg)", // wide, bottom right
];
const BLOCKS = BENTO_AREAS.map((area, i) => ({ area, out: EXITS[i] }));

/**
 * The puzzle panels are switched off for now (see the commented-out grid
 * below): the intro is the dark glass background with the wordmark, which
 * fades straight to the page. To bring the puzzle back, restore the grid,
 * remove the veil and use PUZZLE_TOTAL_MS.
 */
const PUZZLE = false;
/** How long the dark glass takes to fade away once the wordmark has shown. */
const VEIL_FADE_S = 0.75;
const PUZZLE_TOTAL_MS = (SLIDE_S + (BLOCKS.length - 1) * STAGGER_S + SLIDE_DURATION_S) * 1000 + 100;
const TOTAL_MS = PUZZLE ? PUZZLE_TOTAL_MS : (SLIDE_S + VEIL_FADE_S) * 1000 + 100;

// Module state survives client-side navigation but resets on a full page
// load — so each intro plays when its site is opened (loaded directly, or
// entered from the landing page), not on every visit back to its home page.
const played = new Set<string>();

/**
 * Opening intro: the screen starts covered by dark frosted glass over two
 * soft brand-coloured glows, with the wordmark in the centre; then it fades
 * away to reveal the page. (The puzzle version, where the glass splits into
 * bento panels that glide away, is commented out below.)
 * Pure CSS animation in the server HTML, so it runs from the first paint,
 * before hydration.
 */
export default function PuzzleIntro({
  id,
  mark = "RULE",
  sub,
}: {
  /** Which site this intro opens — each plays once per page load. */
  id: string;
  mark?: string;
  /** Small line under the wordmark, e.g. the collection name. */
  sub?: string;
}) {
  const [show, setShow] = useState(() => !played.has(id));

  useEffect(() => {
    played.add(id);
    if (!show) return;
    const t = setTimeout(() => setShow(false), TOTAL_MS);
    return () => clearTimeout(t);
  }, [id, show]);

  if (!show) return null;

  return (
    <div
      aria-hidden
      className="puzzle-intro pointer-events-none fixed inset-0 z-[100] overflow-hidden"
      style={
        {
          "--split": `${SPLIT_S}s`,
          "--slide-dur": `${SLIDE_DURATION_S}s`,
          "--leave": `${SLIDE_S}s`,
          "--veil-fade": `${VEIL_FADE_S}s`,
        } as CSSProperties
      }
    >
      {/* Coloured light behind the glass, so it reads as glass on any page */}
      <span className="bento-orb bento-orb-gold" />
      <span className="bento-orb bento-orb-olive" />

      <span className="intro-veil" />

      {/* Puzzle panels (switched off for now — see PUZZLE above):
      <div className="bento-grid grid h-full w-full grid-cols-4 grid-rows-4">
        {BLOCKS.map((b, i) => (
          <span
            key={b.area}
            className="bento-slide"
            style={
              {
                gridArea: b.area,
                "--out": b.out,
                "--d": `${(SLIDE_S + i * STAGGER_S).toFixed(2)}s`,
              } as CSSProperties
            }
          >
            <span className="bento-block" />
          </span>
        ))}
      </div>
      */}

      <span className="puzzle-mark" style={{ fontFamily: "var(--font-display)", letterSpacing: 0, paddingLeft: 0 }}>
        {mark === "RULE" ? (
          // eslint-disable-next-line @next/next/no-img-element -- in the server HTML so it shows before hydration
          <img
            src="/logos/rule-wordmark.svg"
            alt=""
            width={661}
            height={105}
            className="mx-auto block h-auto w-[clamp(9rem,22vw,14rem)] brightness-0 invert"
          />
        ) : (
          mark
        )}
        {sub && <span className="puzzle-sub">{sub}</span>}
      </span>
    </div>
  );
}
