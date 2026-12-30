"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PopupCard, WelcomeCard } from "@/components/EventCards";
import { SHOP_FOLDER } from "@/lib/shops";
import { useBrand } from "@/store/BrandProvider";
import { useOffers } from "@/store/OffersProvider";

/** After the home page's opening intro has faded (components/PuzzleIntro.tsx). */
const WELCOME_DELAY_MS = 2000;
const POPUP_DELAY_MS = 3500;

// Remembered per event in this browser. Pages are the same for every visitor
// (saved copies), so who has seen what can only be known here.
const seenKey = (kind: "welcome" | "popup", id: string) => `rule-event-${kind}:${id}`;
function wasSeen(kind: "welcome" | "popup", id: string) {
  try {
    return localStorage.getItem(seenKey(kind, id)) === "1";
  } catch {
    return false;
  }
}
function markSeen(kind: "welcome" | "popup", id: string) {
  try {
    localStorage.setItem(seenKey(kind, id), "1");
  } catch {
    // Private browsing: it may show again.
  }
}

/** The live event's welcome screen (home page, once) and corner popup (other shop pages). */
export default function EventScreens() {
  const { brand } = useBrand();
  const { screen } = useOffers().offers;
  const pathname = usePathname();
  const path = pathname.startsWith(SHOP_FOLDER[brand]) ? pathname.slice(SHOP_FOLDER[brand].length) || "/" : pathname;
  const isHome = path === "/";
  const isBuying = path.startsWith("/cart") || path.startsWith("/checkout");
  const isProduct = path.startsWith("/product/");

  const [welcomeId, setWelcomeId] = useState<string | null>(null);
  const [popupId, setPopupId] = useState<string | null>(null);

  useEffect(() => {
    if (!screen || isBuying) return;
    const now = Date.now();
    // A saved page can be a few minutes behind the event's end.
    if (now < Date.parse(screen.startsAt) || now >= Date.parse(screen.endsAt)) return;
    // "View on site" in the admin: always show it, even to someone who closed it before.
    const always = isHome && new URLSearchParams(window.location.search).get("offer") === "show";
    if (!always && wasSeen("welcome", screen.id)) return;

    if (isHome && screen.welcome) {
      const t = setTimeout(() => {
        markSeen("welcome", screen.id);
        setPopupId(null);
        setWelcomeId(screen.id);
      }, WELCOME_DELAY_MS);
      return () => clearTimeout(t);
    }
    if (!isHome && screen.popup && !wasSeen("popup", screen.id)) {
      const t = setTimeout(() => setPopupId(screen.id), POPUP_DELAY_MS);
      return () => clearTimeout(t);
    }
  }, [screen, isHome, isBuying]);

  const closeWelcome = useCallback(() => setWelcomeId(null), []);

  if (!screen) return null;
  if (isHome && welcomeId === screen.id) return <Welcome screen={screen} onClose={closeWelcome} />;
  if (!isHome && !isBuying && popupId === screen.id) {
    return (
      <aside
        aria-label="Offer"
        className={`animate-event-popup fixed inset-x-3 z-[45] sm:inset-x-auto sm:right-5 sm:w-96 ${
          // Above the buy bar on phones' product pages.
          isProduct ? "bottom-24 lg:bottom-5" : "bottom-3 sm:bottom-5"
        }`}
      >
        <PopupCard
          look={screen.look}
          text={screen.popupText}
          onClose={() => {
            markSeen("popup", screen.id);
            setPopupId(null);
          }}
        />
      </aside>
    );
  }
  return null;
}

function Welcome({ screen, onClose }: { screen: NonNullable<ReturnType<typeof useOffers>["offers"]["screen"]>; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab") return;
      // Keep Tab inside the screen while it covers the page.
      const stops = [...(ref.current?.querySelectorAll<HTMLElement>("a[href], button") ?? [])];
      if (stops.length === 0) return;
      const at = stops.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      stops[(at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-welcome-title"
      tabIndex={-1}
      className="animate-event-welcome fixed inset-0 z-[95] bg-black/65 outline-none backdrop-blur-md"
      onClick={(e) => {
        // A click beside the card closes it too.
        if (!(e.target as HTMLElement).closest("[data-event-card]")) onClose();
      }}
    >
      <WelcomeCard look={screen.look} endsAt={screen.endsAt} onClose={onClose} titleId="event-welcome-title" />
    </div>
  );
}
