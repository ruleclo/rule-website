import type { Brand, Product } from "@/types";
import type { CatalogData } from "@/data/catalog";
import { BrandProvider } from "@/store/BrandProvider";
import { CatalogProvider } from "@/store/CatalogProvider";
import { OffersProvider } from "@/store/OffersProvider";
import { getCatalogDataWithStock, getOffers } from "@/lib/catalog-server";
import BrandNavbar from "@/components/BrandNavbar";
import BrandFooter from "@/components/BrandFooter";
import CartDrawer from "@/components/CartDrawer";
import ProductTransition from "@/components/ProductTransition";
import CartSync from "@/components/CartSync";
import EventScreens from "@/components/EventScreens";

export default async function BrandShell({
  brand,
  themeClass,
  children,
}: {
  brand: Brand;
  themeClass: string;
  children: React.ReactNode;
}) {
  const [data, offers] = await Promise.all([getCatalogDataWithStock(), getOffers(brand)]);
  const catalog = clientCatalog(data, brand);

  return (
    <CatalogProvider data={catalog}>
    <BrandProvider brand={brand}>
    <OffersProvider offers={offers}>
      <div className={`${themeClass} min-h-screen flex flex-col bg-[var(--page-bg)]`}>
        <BrandNavbar />
        <main className="flex-1">{children}</main>
        <BrandFooter />
        <CartDrawer />
        <ProductTransition />
        <CartSync />
        <EventScreens />
      </div>
    </OffersProvider>
    </BrandProvider>
    </CatalogProvider>
  );
}

/**
 * The catalogue copy that's sent to the browser with every page. Client
 * components (menu, footer, shop grids, cart price sync) only need this shop's
 * categories and card-level product fields, so descriptions, details, size
 * charts, galleries and try-on settings stay on the server (product pages load
 * the full product there), and the other shop's products aren't sent at all.
 */
function clientCatalog(data: CatalogData, brand: Brand): CatalogData {
  const card = (p: Product): Product => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    categorySlug: p.categorySlug,
    category: p.category,
    tags: p.tags,
    price: p.price,
    oldPrice: p.oldPrice,
    image: p.image,
    hoverImage: p.hoverImage,
    badge: p.badge,
    // For the shop's Bestsellers / Essentials filters (picked in the admin).
    bestsellerRank: p.bestsellerRank,
    essentialRank: p.essentialRank,
    rating: p.rating,
    reviews: p.reviews,
    sizes: p.sizes,
    colors: p.colors,
    stock: p.stock,
    gallery: [],
    description: "",
    details: [],
  });
  return {
    [brand]: { categories: data[brand].categories, products: data[brand].products.map(card) },
  } as CatalogData;
}
