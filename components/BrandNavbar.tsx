"use client";

import Link from "@/components/ShopLink";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useBrand } from "@/store/BrandProvider";
import { useCatalog } from "@/store/CatalogProvider";
import CartIcon from "@/components/CartIcon";
import WishlistIcon from "@/components/WishlistIcon";
import { Menu, Close, ArrowRight, Search } from "@/components/icons";
import { SHOP_FOLDER } from "@/lib/shops";
import { freeDeliveryText } from "@/lib/currency";
import { useOffers } from "@/store/OffersProvider";
import type { Brand } from "@/types";

/**
 * The address as visitors see it. With one live shop, its pages are built
 * under their folder ("/originals/shop") but shown at the root ("/shop", via
 * the middleware rewrite). Pages pre-rendered at build time see the folder
 * path, the browser sees the root one, and React keeps the server's classes
 * when they disagree, so the bar used to load in its plain white style over
 * the home hero until the first scroll re-rendered it. Compare against the
 * root form in both places.
 */
function publicPath(pathname: string, brand: Brand, basePath: string) {
  const folder = SHOP_FOLDER[brand];
  if (basePath || !(pathname === folder || pathname.startsWith(`${folder}/`))) return pathname;
  return pathname.slice(folder.length) || "/";
}

export default function BrandNavbar() {
  const { brand, label, basePath } = useBrand();
  const pathname = publicPath(usePathname(), brand, basePath);
  const isOriginalsHome = brand === "originals" && pathname === (basePath || "/");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const { bar, freeDeliveryMin } = useOffers().offers;
  const { getCategories } = useCatalog();
  const categories = getCategories(brand);

  // Originals keeps the bar to Shop and Contact; About and FAQ are linked from the footer.
  const links =
    brand === "originals"
      ? [{ href: `${basePath}/contact`, label: "Contact" }]
      : [
          { href: `${basePath}/about`, label: "About" },
          { href: `${basePath}/faq`, label: "FAQ" },
          { href: `${basePath}/contact`, label: "Contact" },
        ];

  const isActive = (href: string) =>
    href === (basePath || "/") ? pathname === href : pathname.startsWith(href);

  const shopActive =
    pathname.startsWith(`${basePath}/shop`) ||
    categories.some((c) => pathname.startsWith(`${basePath}/${c.slug}`));

  // Shrink + solidify on scroll. On most pages the bar sits in the page flow, so
  // shrinking it (about 40px: the announcement folds away and the nav gets
  // shorter) moves the page by that much. With one threshold that move crossed
  // it back and the bar flickered between sizes near the top (on phones it never
  // stopped). So it shrinks past SHRINK_AT and grows again only at the very top:
  // the gap between the two is wider than the bar's change in height.
  useEffect(() => {
    const SHRINK_AT = 56;
    const GROW_AT = 2;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled((was) => (was ? y > GROW_AT : y > SHRINK_AT));
      // Originals home: switch from the see-through hero style once the
      // full-screen hero has scrolled out from under the bar.
      setPastHero(window.scrollY > window.innerHeight - 64);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /** White-on-photo styling: only while the bar sits over the Originals hero. */
  const overHero = isOriginalsHome && !pastHero;

  // Close everything on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <header
      className={`${
        isOriginalsHome
          ? "fixed top-0 left-0"
          : "sticky top-0"
      } z-50 w-full transition-all duration-300 ${
        overHero
          ? // Solid over the hero: the photo starts below the bar (see OriginalsHero).
            "bg-[#0a0a0a]"
          : scrolled
            ? "backdrop-blur-xs bg-[var(--page-bg)]/85 border-b border-[var(--color-ink)]/10 shadow-[0_4px_24px_-12px_rgba(34,34,34,0.25)]"
            : "backdrop-blur-xs bg-[var(--page-bg)]/60 border-b border-transparent"
      }`}
    >
      {/* Thin announcement bar, like the old ruleclo.com. Folds away once the page
          scrolls, so the bar is back to its usual height under sticky elements. */}
      {brand === "originals" && (
        <div
          className={`overflow-hidden border-b text-center transition-all duration-300 ${
            scrolled ? "max-h-0 border-transparent opacity-0" : "max-h-9 opacity-100"
          } ${overHero ? "border-white/10 bg-[#111111]" : "border-[var(--color-ink)]/10 bg-[#111111]"}`}
          style={bar ? { background: bar.background, color: bar.color } : undefined}
        >
          {bar ? (
            <Link href={bar.href} className="block truncate px-4 py-2 text-xs font-medium tracking-wide hover:underline">
              {bar.text}
            </Link>
          ) : (
            <p className="px-4 py-2 text-xs font-medium tracking-wide text-white">{freeDeliveryText(freeDeliveryMin)}</p>
          )}
        </div>
      )}
      <nav
        className={`relative w-full px-4 sm:px-6 flex items-center justify-between gap-4 transition-all duration-300 ${
          // Desktop stays 3.5rem once scrolled: ProductScrollStage's sticky offset (lg:top-14) relies on it.
          scrolled ? "h-12 sm:h-14" : "h-14 sm:h-16"
        }`}
      >
        {/* Logo */}
        <Link href={basePath || "/"} className="group flex items-center gap-2.5 shrink-0">
          {brand === "originals" ? (
            <Image
              src="/logos/rule-wordmark.svg"
              alt="Rule"
              width={661}
              height={105}
              sizes="144px"
              priority
              className="h-auto w-28 brightness-0 invert transition-transform duration-300 group-hover:scale-[1.03] sm:w-32"
            />
          ) : (
            <>
              <span className="relative inline-flex items-center">
                <span className="font-display text-lg font-extrabold tracking-[0.14em] uppercase text-[var(--color-ink)] sm:text-xl">
                  RULE
                </span>
                <span className="ml-0.5 w-1.5 h-1.5 rounded-full bg-[var(--brand)] translate-y-1.5 transition-transform duration-300 group-hover:scale-150" />
              </span>
              <span className="hidden border-l border-[var(--color-ink)]/15 pl-2.5 text-[10px] font-semibold tracking-[0.2em] uppercase text-[var(--brand)] sm:inline">
                {label}
              </span>
            </>
          )}
        </Link>

        {/* Desktop links — centered */}
        <ul className="hidden lg:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
          {/* Shop link */}
          <li>
            <Link
              href={`${basePath}/shop`}
              className={`group relative px-3.5 py-2 text-sm font-medium transition-colors ${
                shopActive
                  ? "text-[var(--brand)]"
                  : overHero
                    ? "text-white/85 hover:text-white"
                    : "text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
              }`}
            >
              Shop
              <span
                className={`pointer-events-none absolute left-3.5 right-3.5 -bottom-0.5 h-0.5 rounded-full bg-[var(--brand)] origin-left transition-transform duration-300 ${
                  shopActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                }`}
              />
            </Link>
          </li>

          {links.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                className={`group relative px-3.5 py-2 text-sm font-medium transition-colors ${
                  isActive(href)
                    ? "text-[var(--brand)]"
                    : overHero
                      ? "text-white/85 hover:text-white"
                      : "text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                }`}
              >
                {label}
                <span
                  className={`pointer-events-none absolute left-3.5 right-3.5 -bottom-0.5 h-0.5 rounded-full bg-[var(--brand)] origin-left transition-transform duration-300 ${
                    isActive(href) ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                  }`}
                />
              </Link>
            </li>
          ))}
        </ul>

        {/* Right actions */}
        <div className="flex items-center gap-1 shrink-0">
          {brand !== "originals" && (
            <>
              <button
                aria-label="Search"
                className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full text-[var(--color-ink-muted)] hover:text-[var(--brand)] hover:bg-[var(--brand-soft)] transition-colors"
              >
                <Search size={19} />
              </button>
              <Link
                href="/"
                className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--brand)] px-3 py-2 rounded-full hover:bg-[var(--brand-soft)] transition-colors"
              >
                <ArrowRight size={14} className="rotate-180" /> All brands
              </Link>
            </>
          )}
          <WishlistIcon className={overHero ? "text-white hover:bg-white/15 hover:text-white" : undefined} />
          <CartIcon className={overHero ? "text-white hover:bg-white/15 hover:text-white" : undefined} />
          <button
            className={`lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full transition-colors ${overHero ? "text-white hover:bg-white/15" : "hover:bg-[var(--brand-soft)]"}`}
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <Close size={20} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <div
        className={`lg:hidden overflow-hidden transition-all duration-300 ${
          mobileOpen ? `max-h-[600px] pb-4 border-t ${overHero ? "border-white/20 bg-black/20 backdrop-blur-2xl" : "border-[var(--color-ink)]/8"}` : "max-h-0"
        }`}
      >
        <div className="px-4 pt-3 flex flex-col gap-3">
          {/* Shop section */}
          <div>
            <div className="flex items-center justify-between pl-4 pr-1 mb-1">
              <p className="text-xs font-semibold tracking-widest uppercase text-[var(--color-ink-muted)]">
                Shop
              </p>
              <Link
                href={`${basePath}/shop`}
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-10 items-center px-3 text-xs font-bold uppercase tracking-widest text-[var(--brand)]"
              >
                All →
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-0.5">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`${basePath}/${c.slug}`}
                    onClick={() => setMobileOpen(false)}
                    className={`block px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                      pathname.startsWith(`${basePath}/${c.slug}`)
                        ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                        : "text-[var(--color-ink-muted)] hover:bg-[var(--brand-soft)]"
                    }`}
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Pages */}
          <ul className="flex flex-col gap-0.5 border-t border-[var(--color-ink)]/8 pt-2">
            {links.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className={`block px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive(href)
                      ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "text-[var(--color-ink-muted)] hover:bg-[var(--brand-soft)]"
                  }`}
                >
                  {label}
                </Link>
              </li>
            ))}
            {brand !== "originals" && (
              <li>
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="block px-4 py-2.5 rounded-xl text-sm font-medium text-[var(--color-ink-muted)] hover:bg-[var(--brand-soft)]"
                >
                  ← All brands
                </Link>
              </li>
            )}
          </ul>
        </div>
      </div>
    </header>
  );
}
