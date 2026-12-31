import Link from "@/components/ShopLink";
import BentoMark from "@/components/BentoMark";

type NavLink = { href: string; label: string };

/**
 * "Missing puzzle piece" 404: the site's bento mark with its centre panel
 * gone — the piece floats beside its empty slot, carrying the 404.
 *
 * `dark` is the standalone full-screen page (unknown URLs); `light` sits
 * inside a collection's layout (unknown product / category) and picks up
 * that collection's theme colours.
 */
export default function NotFoundView({
  tone,
  primary,
  secondary = [],
  browse = [],
  className = "",
}: {
  tone: "dark" | "light";
  primary: NavLink;
  secondary?: NavLink[];
  /** Optional quick links, e.g. the collection's categories. */
  browse?: NavLink[];
  className?: string;
}) {
  const dark = tone === "dark";

  return (
    <section
      className={`nf nf-${tone} relative flex items-center justify-center overflow-hidden px-6 py-16 sm:py-24 ${
        dark ? "text-white" : "text-[var(--color-ink)]"
      } ${className}`}
    >
      {dark && (
        <>
          <span className="loader-orb loader-orb-gold" />
          <span className="loader-orb loader-orb-olive" />
        </>
      )}

      <div className="relative flex w-full max-w-5xl flex-col items-center gap-12 lg:flex-row lg:justify-center lg:gap-20">
        <BentoMark
          className="size-56 shrink-0 gap-2 sm:size-72"
          blockClassName="nf-block"
          missing={0}
          missingClassName="nf-slot"
        >
          <span className="nf-piece" style={{ gridArea: "2 / 2 / 3 / 3" }}>
            404
          </span>
        </BentoMark>

        <div className="flex max-w-md flex-col items-center text-center lg:items-start lg:text-left">
          <p
            className={`rise-in text-[10px] font-bold uppercase tracking-[0.4em] ${
              dark ? "text-white/40" : "text-[var(--color-ink-muted)]"
            }`}
          >
            Error 404
          </p>
          <h1 className="rise-in rise-in-1 mt-4 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            This piece is missing.
          </h1>
          <p
            className={`rise-in rise-in-2 mt-5 text-sm leading-relaxed sm:text-base ${
              dark ? "text-white/55" : "text-[var(--color-ink-muted)]"
            }`}
          >
            The page you&apos;re looking for has moved, sold out or never existed. Let&apos;s get
            you back to something beautiful.
          </p>

          <div className="rise-in rise-in-3 mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Link
              href={primary.href}
              className={`rounded-full px-7 py-3 text-xs font-bold uppercase tracking-[0.18em] transition-[transform,background-color] duration-300 hover:-translate-y-0.5 active:translate-y-0 ${
                dark
                  ? "bg-white text-[var(--color-noir)] hover:bg-white/85"
                  : "bg-[var(--color-ink)] text-white hover:bg-[var(--brand-dark)]"
              }`}
            >
              {primary.label}
            </Link>
            {secondary.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-full border px-7 py-3 text-xs font-bold uppercase tracking-[0.18em] transition-colors duration-300 ${
                  dark
                    ? "border-white/15 text-white hover:border-white/50"
                    : "border-[var(--color-ink)]/15 hover:border-[var(--color-ink)]/50"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {browse.length > 0 && (
            <div className="rise-in rise-in-4 mt-10 flex flex-col items-center gap-3 lg:items-start">
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[var(--color-ink-muted)]">
                Or browse
              </p>
              <div className="flex flex-wrap justify-center gap-2 lg:justify-start">
                {browse.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="rounded-full bg-[var(--brand-soft)] px-4 py-2 text-xs font-medium transition-colors duration-300 hover:bg-[var(--brand)] hover:text-[var(--brand-contrast)]"
                  >
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
