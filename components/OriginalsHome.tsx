import { SHOP_BASE } from "@/lib/shops";
import Link from "@/components/ShopLink";
import ProductImage from "@/components/ProductImage";
import OriginalsShopCard from "@/components/OriginalsShopCard";
import CategoryShowcase from "@/components/CategoryShowcase";
import InstagramStoryCard from "@/components/InstagramStoryCard";
import LazyEmbed from "@/components/LazyEmbed";
import NewsletterForm from "@/components/NewsletterForm";
import OriginalsHero from "@/components/OriginalsHero";
import Reveal from "@/components/Reveal";
import { ArrowRight } from "@/components/icons";
import { getCatalog, getHomeHero, getOffers } from "@/lib/catalog-server";
import { freeDeliveryText } from "@/lib/currency";
import { collectionPicks, homePicks, HOME_COLLECTIONS } from "@/lib/home-picks";
import type { Product } from "@/types";
import { INSTAGRAM } from "@/lib/contact";

const basePath = SHOP_BASE.originals;
// Rule's Instagram profile (lib/contact.ts). An empty link hides the Community,
// Reviews and Instagram sections (they show posts and highlights from that account).
const instagramUrl: string = INSTAGRAM.href;
const showInstagram = instagramUrl !== "";
const instagramHandle = instagramUrl.replace(/\/$/, "").split("/").pop() ?? "";
// Story highlight shown as a card in the Community section. Instagram can't
// embed highlights, so the card opens it (the profile, while this is empty);
// change the link or cover photo here.
const instagramHighlightUrl: string = "";
const storyCover = "https://res.cloudinary.com/kuixtkzo/image/upload/v1796820848/rule/lrfmpudq4arj0evkip1j.jpg";
// Customer reviews highlight. The Customer reviews section below Community stays
// hidden until this is set, so it never promises reviews that aren't there.
const instagramReviewsUrl: string = "";
// Instagram's own profile widget for "A little more Rule.": it always shows
// the newest 6 posts, so nothing here needs updating when you post. (Instagram
// doesn't share which posts are pinned, so pinned posts can't be shown automatically.)
const instagramWidgetUrl = instagramUrl ? `${instagramUrl.replace(/\/$/, "")}/embed/` : "";

function SectionHeading({
  eyebrow,
  title,
  id,
  light = false,
}: {
  eyebrow: string;
  title: string;
  id?: string;
  light?: boolean;
}) {
  return (
    <Reveal>
      <p
        className={`flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.28em] ${
          light ? "text-white/60" : "text-[var(--aw-ink-muted)]"
        }`}
      >
        <span
          aria-hidden
          className={`reveal-line block h-px w-8 ${
            light ? "bg-white/60" : "bg-[var(--aw-highlight)]"
          }`}
        />
        {eyebrow}
      </p>
      <h2
        id={id}
        className={`mt-4 font-display text-4xl font-medium leading-[1.02] tracking-[-0.03em] sm:text-5xl lg:text-6xl ${
          light ? "text-white" : "text-[var(--aw-ink)]"
        }`}
      >
        {title}
      </h2>
    </Reveal>
  );
}

function SweepLink({
  href,
  children,
  external = false,
}: {
  href: string;
  children: React.ReactNode;
  external?: boolean;
}) {
  const className =
    "group inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--aw-ink)]";
  const inner = (
    <>
      <span className="link-sweep pb-1">{children}</span>
      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--aw-ink)]/20 transition-all duration-300 group-hover:border-[var(--aw-ink)] group-hover:bg-[var(--aw-ink)] group-hover:text-white">
        <ArrowRight
          size={12}
          className="transition-transform duration-300 group-hover:-rotate-45"
        />
      </span>
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={className}>
      {inner}
    </Link>
  );
}

/** A home page product section (New Arrivals, Bestsellers, Essentials, Sale). */
function ProductSection({
  eyebrow,
  title,
  blurb,
  href,
  items,
  curated,
  tinted = false,
}: {
  eyebrow: string;
  title: string;
  blurb: string;
  href: string;
  items: Product[];
  curated: boolean;
  tinted?: boolean;
}) {
  return (
    <section
      className={`px-5 py-20 sm:px-8 sm:py-24 lg:px-14 lg:py-32 ${tinted ? "bg-[var(--aw-secondary)]" : ""}`}
    >
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 sm:mb-14">
        <div>
          <SectionHeading eyebrow={eyebrow} title={title} />
          <Reveal delay={120}>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--aw-ink-muted)]">{blurb}</p>
          </Reveal>
        </div>
        <Reveal delay={200}>
          <SweepLink href={href}>Shop all</SweepLink>
        </Reveal>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-3 lg:gap-x-7">
        {items.map((product, i) => (
          <Reveal
            key={product.id}
            // A short stagger: at 120ms a card each, the fourth waited 360ms more
            // before it even started to fade in.
            delay={Math.min(i, 3) * 60}
            // Automatic mode shows 4 so 2-col rows fill; the 4th hides on the 3-col desktop grid.
            className={!curated && i === 3 ? "lg:hidden" : undefined}
          >
            <OriginalsShopCard product={product} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export default async function OriginalsHome() {
  const [{ getCategories, getProducts }, hero] = await Promise.all([
    getCatalog(),
    getHomeHero("originals"),
  ]);
  const categories = getCategories("originals");
  // Newest first, topped up with other pieces so the 2-col (mobile) and
  // 3-col (desktop) grids both fill complete rows; the 4th hides on desktop.
  const products = getProducts("originals");
  // Hand-picked order from the admin (Home page screen), else newest first.
  const { items: newArrivals, curated } = homePicks(products, () =>
    [...products.filter((p) => p.badge === "New"), ...products.filter((p) => p.badge !== "New")].slice(0, 4),
  );
  // Bestsellers / Essentials / Sale below the categories: picked in the admin,
  // else by badge (Sale: everything on sale). Empty ones are left out.
  const moreSections = (["bestseller", "essential", "sale"] as const)
    .map((key) => ({ key, ...collectionPicks(products, key) }))
    .filter((s) => s.items.length > 0);
  // Reviews card cover: a piece that isn't already on the hero card, preferring
  // its on-body (hover) photo; the built-in hero photo if the shop is empty.
  const reviewsPick = products.find((p) => !newArrivals.slice(0, 3).includes(p)) ?? products[0];
  const reviewsCover = reviewsPick?.hoverImage ?? reviewsPick?.image ?? "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=900&q=85";

  // The newest three take turns on the hero's "Just dropped" card.
  const heroFeatures = newArrivals.slice(0, 3).map((p) => ({
    name: p.name,
    href: `${basePath}/product/${p.slug}`,
    image: p.image,
    category: p.category,
  }));
  const marqueeText = freeDeliveryText((await getOffers("originals")).freeDeliveryMin);

  return (
    <div className="flex flex-col bg-[var(--aw-bg)]">
      {/* Without JS the reveal observer never runs — keep content visible. */}
      <noscript>
        <style>{`.reveal{opacity:1!important;transform:none!important;clip-path:none!important}.reveal-line{transform:none!important}`}</style>
      </noscript>

      <OriginalsHero
        image={hero.image}
        focus={hero.focus}
        features={heroFeatures}
      />

      {/* Free-delivery marquee, with the Rule mark between repeats */}
      <p className="sr-only">{marqueeText}</p>
      <div
        aria-hidden
        className="marquee-hover-pause overflow-hidden border-y border-white/10 bg-[var(--aw-accent)] py-2.5 text-white"
      >
        <div className="animate-marquee flex w-max ">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center">
              {Array.from({ length: 6 }, (_, i) => (
                <span
                  key={`${copy}-${i}`}
                  className="flex items-center gap-6 pr-6 text-[12px] font-semibold uppercase tracking-[0.25em] sm:text-[14px]"
                >
                  {marqueeText}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logos/rule-mark.svg" alt="" width={14} height={14} className="h-3.5 w-3.5 invert" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* New arrivals */}
      <ProductSection
        eyebrow={HOME_COLLECTIONS.new.eyebrow}
        title={HOME_COLLECTIONS.new.title}
        blurb={HOME_COLLECTIONS.new.blurb}
        href={`${basePath}/shop`}
        items={newArrivals}
        curated={curated}
      />

      {/* Categories */}
      <section
        id="categories"
        className="scroll-mt-16 bg-[var(--aw-secondary)] px-5 py-20 sm:px-8 sm:py-24 lg:px-14 lg:py-32"
      >
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6 sm:mb-14">
          <div>
            <SectionHeading eyebrow="Find your fit" title="Shop by Category" />
            <Reveal delay={120}>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--aw-ink-muted)]">
                Explore everyday pieces for every wardrobe and occasion.
              </p>
            </Reveal>
          </div>
          <Reveal delay={200}>
            <SweepLink href={`${basePath}/shop`}>View all</SweepLink>
          </Reveal>
        </div>
        <CategoryShowcase
          basePath={basePath}
          categories={categories.map((c) => ({
            slug: c.slug,
            name: c.name,
            tagline: c.tagline,
            image: c.image,
            focus: c.focus,
            count: products.filter((p) => p.categorySlug === c.slug || p.tags?.includes(c.slug)).length,
          }))}
        />
      </section>

      {/* Bestsellers / Essentials / Sale (admin → Home sections) */}
      {moreSections.map((s, i) => (
        <ProductSection
          key={s.key}
          eyebrow={HOME_COLLECTIONS[s.key].eyebrow}
          title={HOME_COLLECTIONS[s.key].title}
          blurb={HOME_COLLECTIONS[s.key].blurb}
          href={`${basePath}/shop?tag=${HOME_COLLECTIONS[s.key].shopTag}`}
          items={s.items}
          curated={s.curated}
          // Alternate with the tinted categories band above.
          tinted={i % 2 === 1}
        />
      ))}

      {showInstagram && (
      <>
      {/* Community */}
      <section className="px-5 py-20 sm:px-8 sm:py-24 lg:px-14 lg:py-32">
        <div className="grid items-center gap-10 md:grid-cols-2 lg:gap-20">
          <Reveal variant="clip" className="overflow-hidden rounded-2xl">
            <div className="relative flex min-h-[520px] items-center justify-center overflow-hidden bg-[var(--aw-accent)] px-6 py-12 sm:min-h-[600px] lg:min-h-[660px]">
              {/* Soft copy of the cover behind the story card: a tiny image is already
                  blurry when stretched, so a light blur finishes it cheaply. */}
              <div aria-hidden className="absolute inset-0 scale-110 opacity-45 blur-xl">
                <ProductImage preset="thumb" src={storyCover} alt="" fill sizes="64px" className="object-cover" />
              </div>
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(17,17,17,0.7)_100%)]" />
              <div className="relative">
                <InstagramStoryCard
                  href={instagramHighlightUrl || instagramUrl}
                  cover={storyCover}
                  coverPosition="50% 50%"
                  handle={instagramHandle}
                  title="Watch our story"
                />
              </div>
            </div>
          </Reveal>
          <div className="flex flex-col items-start">
            <SectionHeading eyebrow="The Rule community" title="Your style. Your everyday." />
            <Reveal delay={150}>
              <p className="mt-6 max-w-md text-[15px] leading-relaxed text-[var(--aw-ink-muted)]">
                Rule is made to be part of your life. Wear it your
                way, share your look, and find inspiration from the community.
              </p>
            </Reveal>
            <Reveal delay={250} className="mt-8">
              <SweepLink href={instagramUrl} external>
                Join us on Instagram
              </SweepLink>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Customer reviews: mirrors the Community layout (text left, story card
          right) and links to the reviews highlight on Instagram. */}
      {instagramReviewsUrl !== "" && (
      <section
        aria-labelledby="reviews-heading"
        className="px-5 pb-20 pt-2 sm:px-8 sm:pb-24 lg:px-14 lg:pb-32 lg:pt-6"
      >
        <div className="grid items-center gap-10 md:grid-cols-2 lg:gap-20">
          <div className="flex flex-col items-start">
            <SectionHeading id="reviews-heading" eyebrow="Customer reviews" title="Real people. Real reviews." />
            <Reveal delay={150}>
              <p className="mt-6 max-w-md text-[15px] leading-relaxed text-[var(--aw-ink-muted)]">
                See what our customers say about their Rule pieces, in the
                reviews they&apos;ve shared with us on Instagram.
              </p>
            </Reveal>
            <Reveal delay={200}>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--aw-ink-muted)]">
                Bought from us? Share your look and tag{" "}
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[var(--aw-ink)] underline decoration-[var(--aw-ink)]/25 underline-offset-4 transition-colors hover:decoration-[var(--aw-ink)]"
                >
                  @{instagramHandle}
                </a>
                .
              </p>
            </Reveal>
            <Reveal delay={250} className="mt-8">
              <SweepLink href={instagramReviewsUrl} external>
                Read the reviews
              </SweepLink>
            </Reveal>
          </div>
          <Reveal variant="clip" className="overflow-hidden rounded-2xl">
            <div className="relative flex min-h-[520px] items-center justify-center overflow-hidden bg-[var(--aw-highlight)] px-6 py-12 sm:min-h-[600px] lg:min-h-[660px]">
              <div aria-hidden className="absolute inset-0 scale-110 opacity-35 blur-xl">
                <ProductImage preset="thumb" src={reviewsCover} alt="" fill sizes="64px" className="object-cover" />
              </div>
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(31,31,31,0.8)_100%)]" />
              <div className="relative">
                <InstagramStoryCard
                  href={instagramReviewsUrl}
                  cover={reviewsCover}
                  coverPosition="50% 25%"
                  handle={instagramHandle}
                  title="Customer reviews"
                />
              </div>
            </div>
          </Reveal>
        </div>
      </section>
      )}
      </>
      )}

      {/* Instagram + newsletter share one dark backdrop with soft drifting glows
          (gold and olive, like the opening intro), so the two read as one block. */}
      <div className="relative isolate overflow-hidden bg-[var(--aw-accent)]">
        <div
          aria-hidden
          className="real-glow animate-light absolute -left-40 top-[4%] -z-10 h-[30rem] w-[30rem] [--glow:rgba(154,154,154,0.38)] sm:h-[40rem] sm:w-[40rem]"
        />
        <div
          aria-hidden
          className="real-glow animate-light-slow absolute -right-44 top-[38%] -z-10 h-[30rem] w-[30rem] [--glow:color-mix(in_srgb,var(--aw-highlight)_55%,transparent)] sm:h-[42rem] sm:w-[42rem]"
        />
        <div
          aria-hidden
          className="real-glow animate-light absolute -bottom-24 left-[12%] -z-10 h-96 w-96 [--glow:color-mix(in_srgb,var(--aw-highlight)_35%,transparent)] sm:h-[32rem] sm:w-[32rem]"
        />

      {showInstagram && (
      <section
        aria-labelledby="instagram-heading"
        className="px-5 pb-12 pt-20 sm:px-8 sm:pb-16 sm:pt-24 lg:px-14 lg:pb-20 lg:pt-32"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div>
            <SectionHeading
              id="instagram-heading"
              eyebrow="From our Instagram"
              title="A little more Rule."
              light
            />
            <Reveal delay={120}>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/70">
                Our newest posts, straight from Instagram. Follow along for new
                looks, drops and everyday moments.
              </p>
            </Reveal>
            <Reveal delay={200} className="mt-8">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-white px-8 text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--aw-ink)] transition-all duration-300 hover:bg-[var(--aw-highlight)] hover:text-white active:scale-[0.97]"
              >
                Follow Rule
                <ArrowRight
                  size={14}
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </a>
            </Reveal>
          </div>

          <Reveal variant="fade" delay={150} className="@container">
            {/* Instagram's widget is a header (147px, or 158px from 481px wide) over two
                rows of square tiles, so its height follows its width. The frame runs
                taller so it never needs to scroll; this box trims the blank strip
                Instagram leaves under the grid. */}
            <div className="h-[calc(147px+66.667cqw)] overflow-hidden rounded-2xl bg-white shadow-[0_30px_80px_-30px_rgba(0,0,0,0.7)] ring-1 ring-white/10 @min-[481px]:h-[calc(158px+66.667cqw)]">
              <LazyEmbed
                title={`Newest posts from @${instagramHandle} on Instagram`}
                src={instagramWidgetUrl}
                noScroll
                className="h-[calc(250px+66.667cqw)] w-full"
              />
            </div>
          </Reveal>
        </div>
      </section>
      )}

      {/* Newsletter */}
      <section className="px-5 pb-24 pt-12 sm:pb-32 sm:pt-16">
        <div className="mx-auto max-w-2xl text-center">
          <Reveal>
            <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-white/60">
              Stay in the loop
            </p>
            <h2 className="mt-5 font-display text-4xl font-medium leading-[1.02] tracking-[-0.03em] text-white sm:text-6xl">
              Notes from{" "}
              <em className="font-serif font-normal italic">Rule.</em>
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-white/75">
              Hear about new arrivals, collection updates and more.
            </p>
          </Reveal>
          <Reveal delay={220}>
            <NewsletterForm
              id="originals-home-email"
              variant="originals"
              className="mx-auto mt-8"
            />
          </Reveal>
        </div>
      </section>
      </div>
    </div>
  );
}
