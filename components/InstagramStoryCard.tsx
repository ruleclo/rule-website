import Image from "next/image";
import ProductImage from "@/components/ProductImage";
import { ArrowRight, Instagram, Play } from "@/components/icons";

/**
 * A phone-sized "story" card that opens an Instagram story highlight.
 * Instagram doesn't allow stories/highlights to be embedded (only posts and
 * reels), so this shows a cover photo styled like a story and links out.
 */
export default function InstagramStoryCard({
  href,
  cover,
  coverPosition = "50% 50%",
  handle,
  title,
  label = "Story highlight",
}: {
  href: string;
  /** Cover photo; any shop photo works (portrait crops best). */
  cover: string;
  /** CSS object-position for the cover. */
  coverPosition?: string;
  handle: string;
  title: string;
  /** Small line above the title. */
  label?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`${title}: watch our story highlight on Instagram (opens in a new tab)`}
      className="group relative block aspect-[9/16] w-[min(72vw,300px)] overflow-hidden rounded-[1.75rem] bg-black text-white shadow-[0_40px_80px_-30px_rgba(0,0,0,0.85)] ring-1 ring-white/10 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:w-[320px]"
    >
      <div className="absolute inset-0 animate-story-zoom">
        <ProductImage
          preset="card"
          src={cover}
          alt=""
          fill
          sizes="(max-width: 1024px) 72vw, 320px"
          style={{ objectPosition: coverPosition }}
          className="object-cover"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/5 to-black/80" />

      {/* Story progress bars */}
      <div aria-hidden className="absolute inset-x-3 top-3 flex gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/35">
            <span className={`block h-full origin-left bg-white ${i === 0 ? "story-progress" : "scale-x-0"}`} />
          </span>
        ))}
      </div>

      {/* Account row */}
      <div className="absolute inset-x-3 top-6 flex items-center gap-2.5">
        <span className="shrink-0 rounded-full bg-[conic-gradient(from_210deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5,#feda75)] p-[2px]">
          <span className="block rounded-full bg-black p-[2px]">
            <span className="relative block h-8 w-8 overflow-hidden rounded-full bg-white">
              {/* Wide logo file with the K in the middle: cropped to the K, so it renders ~107px wide. */}
              <Image src="/logos/karmalu%20logo.png" alt="" fill sizes="110px" className="object-cover" />
            </span>
          </span>
        </span>
        <span className="min-w-0 truncate text-[13px] font-semibold">{handle}</span>
        <span className="shrink-0 text-xs text-white/65">Highlights</span>
        <Instagram size={18} className="ml-auto shrink-0 text-white/90" />
      </div>

      {/* Play */}
      <span
        aria-hidden
        className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/45 bg-white/15 backdrop-blur-md transition-all duration-500 group-hover:scale-110 group-hover:bg-white/25"
      >
        <Play size={22} className="translate-x-0.5" />
      </span>

      {/* Caption */}
      <div className="absolute inset-x-0 bottom-0 p-5">
        <p className="text-[10px] font-medium uppercase tracking-[0.25em] text-white/70">{label}</p>
        <p className="mt-2 font-hero text-[2rem] leading-[1.05]">{title}</p>
        <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--aw-ink)] transition-colors duration-300 group-hover:bg-[var(--aw-highlight)] group-hover:text-white">
          Watch on Instagram
          <ArrowRight size={12} className="-rotate-45 transition-transform duration-300 group-hover:rotate-0" />
        </span>
      </div>
    </a>
  );
}
