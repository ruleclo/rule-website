import BentoMark from "@/components/BentoMark";

/**
 * Site-wide loading screen (landing page, and while a collection's layout
 * loads). Same motif as the opening intro: glass bento panels over soft
 * brand glows, lighting up one after another.
 */
export default function RootLoading() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--color-noir)]"
    >
      <span className="loader-orb loader-orb-gold" />
      <span className="loader-orb loader-orb-olive" />

      <div className="relative flex flex-col items-center gap-7">
        <BentoMark
          className="size-20 gap-1.5 sm:size-24"
          blockClassName="loader-block"
        />
        <div className="flex flex-col items-center gap-3">
          <span
            className="pl-[0.4em] text-sm font-extrabold uppercase tracking-[0.4em] text-white/85"
            style={{ fontFamily: "var(--font-display)" }}
          >
            KARMALU
          </span>
          <span className="relative h-px w-28 overflow-hidden bg-white/10">
            <span className="loader-bar absolute inset-y-0 left-0 w-2/5 bg-white/60" />
          </span>
        </div>
      </div>
    </div>
  );
}
