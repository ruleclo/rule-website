import Link from "next/link";
import type { Metadata } from "next";
import NotFoundView from "@/components/NotFoundView";
import { SINGLE_SHOP } from "@/lib/shops";

export const metadata: Metadata = {
  title: "Page Not Found",
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-noir)] text-white">
      <header className="relative z-10 flex h-14 items-center justify-center border-b border-white/5">
        <Link
          href="/"
          className="pl-[0.22em] text-base font-extrabold uppercase tracking-[0.22em] text-white transition-colors hover:text-white/70"
          style={{ fontFamily: "var(--font-display)" }}
        >
          KARMALU
        </Link>
      </header>

      <NotFoundView
        tone="dark"
        className="flex-1"
        primary={{ href: "/", label: "Back to home" }}
        secondary={
          SINGLE_SHOP
            ? []
            : [
                { href: "/living-decor", label: "Living & Decor" },
                { href: "/originals", label: "Karmalu Originals" },
              ]
        }
      />

      <footer className="relative z-10 flex items-center justify-center border-t border-white/5 px-6 py-5">
        <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/20">
          © {new Date().getFullYear()} KARMALU · Two collections, one soul
        </p>
      </footer>
    </div>
  );
}
