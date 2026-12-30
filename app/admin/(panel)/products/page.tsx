import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { rowToProduct, type CategoryRow, type ProductRow } from "@/lib/catalog-server";
import { applyEventPrices } from "@/lib/events";
import { loadEvents } from "@/lib/admin-data";
import ProductsTable from "@/components/admin/ProductsTable";
import ImportCatalogButton from "@/components/admin/ImportCatalogButton";
import { buttonPrimary } from "@/lib/admin-ui";
import { formatNpr } from "@/lib/currency";
import { fetchRulifyProducts, nameKey } from "@/lib/rulify";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  const { supabase } = await requireAdmin();
  const [products, categories, rulify, events] = await Promise.all([
    supabase.from("catalog_products").select("*").order("brand").order("position").order("created_at"),
    supabase.from("catalog_categories").select("*").order("position"),
    fetchRulifyProducts(),
    loadEvents(supabase),
  ]);
  const rulifyProducts = rulify.products;

  const error = products.error ?? categories.error;
  const rows = (products.data ?? []) as ProductRow[];

  // Events change what shoppers pay without changing the saved price, so show it.
  const eventPrices: Record<string, number> = {};
  for (const p of applyEventPrices(rows.map((r) => rowToProduct(r)), events.live)) {
    const row = rows.find((r) => r.id === p.id)!;
    if (p.price < Number(row.price)) eventPrices[p.id] = p.price;
  }

  // Products added in Rulify that the website doesn't have yet: not linked,
  // no website URL name equal to their SKU, and no website product of the same name.
  const linked = new Set(rows.map((r) => r.rulify_product_id).filter(Boolean));
  const slugs = new Set(rows.map((r) => r.slug));
  const names = new Set(rows.map((r) => nameKey(r.name)));
  const suggestions = (rulifyProducts ?? []).filter(
    (p) => !linked.has(p.id) && !slugs.has(p.sku) && !names.has(nameKey(p.name)),
  );

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.02em]">Products</h1>
          <p className="mt-1 text-sm text-black/55">
            Add, edit and publish products for both shops. Changes show on the site within seconds.
          </p>
        </div>
        <Link href="/admin/products/new" className={buttonPrimary}>
          + Add product
        </Link>
      </div>

      {error ? (
        <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <p className="font-medium">Couldn&apos;t load products from the database.</p>
          <p className="mt-1">{error.message}</p>
          <p className="mt-2 text-red-700/80">
            If this is a new setup, run <code>supabase/catalog.sql</code> in the Supabase SQL editor first.
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-black/15 bg-white p-8 text-center">
          <p className="font-medium">No products in the database yet.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-black/55">
            The shop is currently showing the products built into the code. Import them once to start
            editing them here.
          </p>
          <div className="mt-5 flex justify-center">
            <ImportCatalogButton />
          </div>
        </div>
      ) : (
        <ProductsTable products={rows} categories={(categories.data ?? []) as CategoryRow[]} eventPrices={eventPrices} />
      )}

      {suggestions.length > 0 && (
        <section aria-labelledby="rulify-suggestions" className="mt-10 rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
          <h2 id="rulify-suggestions" className="font-semibold text-emerald-900">
            In Rulify, not on the website yet{" "}
            <span className="font-normal text-emerald-800/60">({suggestions.length})</span>
          </h2>
          <p className="mt-0.5 text-xs text-emerald-900/70">
            These products were added in Rulify&apos;s inventory. Add one to the shop and it stays linked, so stock
            and names line up.
          </p>
          <ul className="mt-4 divide-y divide-emerald-100 rounded-2xl bg-white ring-1 ring-emerald-100">
            {suggestions.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-black/55">
                    {p.category} · {formatNpr(p.price)} · SKU {p.sku}
                  </p>
                </div>
                <Link href={`/admin/products/new?rulify=${p.id}`} className="inline-flex items-center justify-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-800">
                  Add to website
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {rulifyProducts === null && (
        <p className="mt-6 text-xs text-black/55">
          Couldn&apos;t reach Rulify, so products added there can&apos;t be suggested right now.
          {rulify.problem && <span className="block mt-1">Reason: {rulify.problem}.</span>}
        </p>
      )}
    </div>
  );
}
