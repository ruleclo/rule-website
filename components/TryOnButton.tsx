"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import type { TryOn } from "@/types";

// Camera + tracking code only downloads when a shopper opens the try-on.
const VirtualTryOn = dynamic(() => import("@/components/VirtualTryOn"), { ssr: false });

/** "Try it on live" — opens the webcam mirror with this product drawn on the shopper. */
export default function TryOnButton({ tryOn, productName }: { tryOn: TryOn; productName: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2.5 border border-[var(--color-ink)]/20 py-3.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
      >
        <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M23 7l-7 5 7 5V7z" />
          <rect x="1" y="5" width="15" height="14" rx="2" />
        </svg>
        Try it on live
      </button>
      {open && <VirtualTryOn tryOn={tryOn} productName={productName} onClose={close} />}
    </>
  );
}
