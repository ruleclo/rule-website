"use client";

import { useEffect, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { saveHomeHero } from "@/app/admin/actions";
import { CENTER_FOCUS, DEFAULT_HERO_IMAGES, type HeroFocus } from "@/lib/home-hero";
import { buttonPrimary, buttonSecondary } from "@/lib/admin-ui";
import HeroPositioner, { type HeroFrame } from "@/components/admin/HeroPositioner";
import MediaPicker from "@/components/admin/MediaPicker";
import { useToast } from "@/components/admin/Toaster";
import type { Brand } from "@/types";

/** `image: null` = the built-in photo. */
export type SavedHero = { image: string | null; focus: HeroFocus };
export type SavedHeroes = Record<Brand, SavedHero>;

/* ── Previews sized like the live site ─────────────────────────────────
 * Overlay sizes are in cqw (% of the preview's width), measured from the
 * real layouts: Originals hero = full screen (1440px computer, 390px phone);
 * Living & Decor hero = the 644×620 right column (342×420 on a phone). */

function Bar({ w, h, className = "bg-white/30", style }: { w: number; h: number; className?: string; style?: CSSProperties }) {
  return <span className={`block shrink-0 rounded-full ${className}`} style={{ width: `${w}cqw`, height: `${h}cqw`, ...style }} />;
}

/** A stand-in placed where the real element sits; all numbers in cqw (% of the preview's width). */
type Mark = { left?: number; right?: number; top?: number; bottom?: number; w: number; h: number; className?: string };

const HEADLINE = "rounded-full bg-white/30";
const BODY_TEXT = "rounded-full bg-white/25";
const CARD = "border border-white/20 bg-white/15";

/* Measured from OriginalsHero + JustDroppedCard (2026-11, "Wear your own story."
   in Instrument Serif). Computers: text bottom-left, "Just dropped" card
   bottom-right. Phones: text top-left (under the menu), card at the bottom. */
const ORIGINALS_MARKS: Record<"computer" | "phone", Mark[]> = {
  computer: [
    { left: 4.4, bottom: 29.75, w: 18.7, h: 0.7, className: "rounded-full bg-white/50" },
    { left: 4.4, bottom: 22.6, w: 20.8, h: 5.2, className: HEADLINE },
    { left: 4.4, bottom: 15.3, w: 22.4, h: 5.2, className: HEADLINE },
    { left: 4.4, bottom: 11.9, w: 29.6, h: 1, className: BODY_TEXT },
    { left: 4.4, bottom: 10.2, w: 4.7, h: 1, className: BODY_TEXT },
    { left: 4.4, bottom: 4.4, w: 11.9, h: 3.3, className: "rounded-full bg-white/60" },
    { left: 17.1, bottom: 4.4, w: 16, h: 3.3, className: "rounded-full border border-white/45" },
    { right: 4.4, bottom: 4.4, w: 21.1, h: 7.4, className: `rounded-[1.1cqw] ${CARD}` },
  ],
  phone: [
    { left: 6.2, top: 22.8, w: 68.5, h: 2.6, className: "rounded-full bg-white/50" },
    { left: 6.2, top: 32, w: 36.7, h: 9, className: HEADLINE },
    { left: 6.2, top: 44.3, w: 39.7, h: 9, className: HEADLINE },
    { left: 6.2, top: 62.3, w: 77, h: 3, className: BODY_TEXT },
    { left: 6.2, top: 68.2, w: 49, h: 3, className: BODY_TEXT },
    { left: 6.2, top: 80.5, w: 43.8, h: 12.3, className: "rounded-full bg-white/60" },
    { left: 6.2, top: 95.9, w: 59.2, h: 12.3, className: "rounded-full border border-white/45" },
    { left: 6.2, bottom: 10.3, w: 73.8, h: 20.5, className: `rounded-[4cqw] ${CARD}` },
  ],
};

function OriginalsOverlay({ phone = false }: { phone?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.35)_100%)]" />
      {/* Same top fade the site adds on phones behind the text. */}
      {phone && <div className="absolute inset-x-0 top-0 h-3/5 bg-gradient-to-b from-black/70 via-black/30 to-transparent" />}
      {ORIGINALS_MARKS[phone ? "phone" : "computer"].map((m, i) => (
        <span
          key={i}
          className={`absolute ${m.className ?? HEADLINE}`}
          style={{
            left: m.left !== undefined ? `${m.left}cqw` : undefined,
            right: m.right !== undefined ? `${m.right}cqw` : undefined,
            top: m.top !== undefined ? `${m.top}cqw` : undefined,
            bottom: m.bottom !== undefined ? `${m.bottom}cqw` : undefined,
            width: `${m.w}cqw`,
            height: `${m.h}cqw`,
          }}
        />
      ))}
    </div>
  );
}

function DecorOverlay({ phone = false }: { phone?: boolean }) {
  const s = phone
    ? { inset: 7, width: 86, pad: 5.8, gap: 2.4, eyebrow: 3.5, title: 7, text: 3.5, titleW: [70, 50], textW: [74, 70, 40] }
    : { inset: 5, width: 59.6, pad: 3.1, gap: 1.3, eyebrow: 1.9, title: 4.4, text: 1.9, titleW: [48, 34], textW: [52, 50, 28] };
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/55 via-[#111111]/10 to-transparent" />
      <div
        className="absolute flex flex-col rounded-lg bg-white/90 shadow-xl"
        style={{ left: `${s.inset}cqw`, bottom: `${s.inset}cqw`, width: `${s.width}cqw`, padding: `${s.pad}cqw`, gap: `${s.gap}cqw` }}
      >
        <Bar w={s.titleW[1] / 2} h={s.eyebrow} className="bg-[#3d3d3d]/45" />
        {s.titleW.map((w, i) => (
          <Bar key={`t${i}`} w={w} h={s.title} className="bg-black/25" style={i === 0 ? { marginTop: `${s.gap}cqw` } : undefined} />
        ))}
        {s.textW.map((w, i) => (
          <Bar key={`p${i}`} w={w} h={s.text} className="bg-black/10" style={i === 0 ? { marginTop: `${s.gap}cqw` } : undefined} />
        ))}
      </div>
    </div>
  );
}

const SHOPS: { value: Brand; label: string; path: string; tip: string; frames: HeroFrame[] }[] = [
  {
    value: "originals",
    label: "Originals",
    path: "/originals",
    tip: "A wide landscape photo (about 2400px across) works best. The headline sits bottom-left on computers and top-left on phones.",
    frames: [
      {
        label: "Computer",
        ratio: 16 / 9,
        className: "min-w-0 flex-1 basis-64",
        sizes: "(max-width: 1024px) 90vw, 800px",
        overlay: <OriginalsOverlay />,
      },
      { label: "Phone", ratio: 390 / 700, className: "w-36 shrink-0 sm:w-44", sizes: "180px", overlay: <OriginalsOverlay phone /> },
    ],
  },
  {
    value: "decor",
    label: "Living & Decor",
    path: "/living-decor",
    tip: "A landscape or square photo works best. The card in the bottom-left covers part of it.",
    frames: [
      {
        label: "Computer",
        ratio: 644 / 620,
        className: "min-w-0 max-w-md flex-1 basis-56",
        sizes: "(max-width: 1024px) 90vw, 450px",
        overlay: <DecorOverlay />,
      },
      { label: "Phone", ratio: 342 / 420, className: "w-40 shrink-0 sm:w-52", sizes: "210px", overlay: <DecorOverlay phone /> },
    ],
  },
];

const NETWORK_ERROR = "The connection dropped. Check your internet and try again.";

const sameHero = (a: SavedHero, b: SavedHero) => a.image === b.image && a.focus.x === b.focus.x && a.focus.y === b.focus.y;

export default function HomeHeroManager({ saved }: { saved: SavedHeroes }) {
  const router = useRouter();
  const toast = useToast();
  const [drafts, setDrafts] = useState<SavedHeroes>(saved);
  const [pickingFor, setPickingFor] = useState<Brand | null>(null);
  const [savingFor, setSavingFor] = useState<Brand | null>(null);
  const [pending, start] = useTransition();

  const isDirty = (brand: Brand) => !sameHero(drafts[brand], saved[brand]);
  const anyDirty = SHOPS.some((s) => isDirty(s.value));

  // Warn before closing the tab with a moved-but-unsaved photo.
  useEffect(() => {
    if (!anyDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [anyDirty]);

  const update = (brand: Brand, patch: Partial<SavedHero>) =>
    setDrafts((d) => ({ ...d, [brand]: { ...d[brand], ...patch } }));

  const save = (brand: Brand) => {
    const shop = SHOPS.find((s) => s.value === brand)!;
    const draft = drafts[brand];
    setSavingFor(brand);
    start(async () => {
      let res: Awaited<ReturnType<typeof saveHomeHero>>;
      try {
        res = await saveHomeHero(brand, draft.image, draft.focus);
      } catch {
        toast.error("Couldn't save the hero photo", NETWORK_ERROR);
        return;
      }
      if (!res.ok) {
        toast.error("Couldn't save the hero photo", res.error);
        return;
      }
      toast.success(`${shop.label} hero photo saved`, "The home page shows it now.", {
        action: { label: "View on site", href: shop.path, external: true },
      });
      router.refresh();
    });
  };

  return (
    <>
      <div className="mt-8 flex flex-col gap-5">
        {SHOPS.map((shop) => {
          const draft = drafts[shop.value];
          const dirty = isDirty(shop.value);
          const busy = pending && savingFor === shop.value;
          const centred = draft.focus.x === CENTER_FOCUS.x && draft.focus.y === CENTER_FOCUS.y;
          return (
            <section
              key={shop.value}
              aria-labelledby={`hero-${shop.value}`}
              className={`rounded-3xl border bg-white p-5 transition sm:p-6 ${dirty ? "border-amber-200" : "border-black/[0.07]"}`}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2 id={`hero-${shop.value}`} className="font-semibold">
                  {shop.label}
                </h2>
                <span className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-medium text-black/55">
                  {draft.image ? "Your photo" : "Built-in photo"}
                </span>
                {dirty && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-800">Not saved yet</span>
                )}
                <a href={shop.path} target="_blank" rel="noreferrer" className="ml-auto text-[13px] text-black/60 hover:underline">
                  View on site ↗
                </a>
              </div>

              <div className="mt-4">
                <HeroPositioner
                  image={draft.image ?? DEFAULT_HERO_IMAGES[shop.value]}
                  focus={draft.focus}
                  onChange={(focus) => update(shop.value, { focus })}
                  frames={shop.frames}
                  disabled={busy}
                />
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-black/55">
                Drag the photo in either preview (or click it and use the arrow keys) until the part you want shows. Both
                previews move together, like the real site. {shop.tip}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" disabled={pending} onClick={() => setPickingFor(shop.value)} className={buttonSecondary}>
                  Change photo
                </button>
                {draft.image && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => update(shop.value, { image: null, focus: CENTER_FOCUS })}
                    className={buttonSecondary}
                  >
                    Use built-in photo
                  </button>
                )}
                {!centred && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => update(shop.value, { focus: CENTER_FOCUS })}
                    className="px-2 py-2.5 text-[13px] text-black/60 hover:text-black hover:underline disabled:opacity-50"
                  >
                    Re-centre
                  </button>
                )}
                {dirty && (
                  <div className="ml-auto flex gap-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setDrafts((d) => ({ ...d, [shop.value]: saved[shop.value] }))}
                      className={buttonSecondary}
                    >
                      Discard
                    </button>
                    <button type="button" disabled={pending} onClick={() => save(shop.value)} className={buttonPrimary}>
                      {busy ? "Saving…" : "Save"}
                    </button>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <MediaPicker
        open={pickingFor !== null}
        onClose={() => setPickingFor(null)}
        exclude={pickingFor && drafts[pickingFor].image ? [drafts[pickingFor].image!] : []}
        onPick={(assets) => {
          if (!pickingFor) return;
          const photo = assets.find((a) => a.type === "image");
          if (!photo) {
            toast.error("Choose a photo", "The hero needs a photo, not a video.");
            return;
          }
          // A new photo starts centred; drag it into place, then Save.
          update(pickingFor, { image: photo.url, focus: CENTER_FOCUS });
        }}
      />
    </>
  );
}
