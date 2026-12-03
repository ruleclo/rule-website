import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import HomeHeroManager, { type SavedHeroes } from "@/components/admin/HomeHeroManager";
import { CENTER_FOCUS, homeSettingsNeedsUpdate, toFocus, type HomeSettingsRow } from "@/lib/home-hero";

export const metadata: Metadata = { title: "Home hero" };

export default async function AdminHomeHeroPage() {
  const { supabase } = await requireAdmin();
  // Naming the focus columns makes an older table (before photo positions) report itself.
  const { data, error } = await supabase.from("home_settings").select("brand, hero_image, hero_focus_x, hero_focus_y");

  const saved: SavedHeroes = {
    originals: { image: null, focus: CENTER_FOCUS },
    decor: { image: null, focus: CENTER_FOCUS },
  };
  for (const row of (data ?? []) as HomeSettingsRow[]) {
    if (!(row.brand in saved)) continue;
    saved[row.brand] = { image: row.hero_image, focus: { x: toFocus(row.hero_focus_x), y: toFocus(row.hero_focus_y) } };
  }

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-display text-3xl font-semibold tracking-[-0.02em]">Home hero</h1>
      <p className="mt-1 text-sm text-black/55">
        The large photo at the top of each shop&apos;s home page. Pick a photo, then drag it until the part you want shows on
        computers and phones.
      </p>

      {homeSettingsNeedsUpdate(error) ? (
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-medium">One quick database update is needed.</p>
          <p className="mt-1">
            In Supabase, open <strong>SQL Editor → New query</strong>, paste the contents of{" "}
            <code>supabase/home_settings.sql</code>, click <strong>Run</strong>, then refresh this page. If you ran it
            before, run it again. It only adds what&apos;s missing.
          </p>
        </div>
      ) : error ? (
        <p className="mt-8 rounded-2xl bg-red-50 p-5 text-sm text-red-800">{error.message}</p>
      ) : (
        <HomeHeroManager saved={saved} />
      )}
    </div>
  );
}
