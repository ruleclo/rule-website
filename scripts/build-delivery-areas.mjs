// Saves Upaya's delivery areas to public/data/delivery-areas.tsv before each build.
// Upaya's own list is about 2 MB, too heavy to read while a customer waits, so the
// checkout searches this small copy instead. If Upaya can't be reached, the copy
// already in the repo is kept and the build carries on.
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";

const FILE = new URL("../public/data/delivery-areas.tsv", import.meta.url);
const MIN_AREAS = 1000;

if (!process.env.UPAYA_API_KEY && existsSync(".env.local")) process.loadEnvFile(".env.local");
const key = process.env.UPAYA_API_KEY;
const base = process.env.UPAYA_BASE_URL || "https://portal-api.upaya.com.np/api/v1/client";
const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

try {
  if (!key) throw new Error("UPAYA_API_KEY is not set");
  const res = await fetch(`${base}/locations`, {
    headers: { "X-API-Key": key, Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Upaya returned ${res.status}`);
  const { data } = await res.json();
  const lines = data.flatMap((location) =>
    (location.areas ?? []).map((area) =>
      [area.id, location.id, clean(location.hubName ?? location.hub), clean(area.searchTitle || area.name)].join("\t"),
    ),
  );
  if (lines.length < MIN_AREAS) throw new Error(`only ${lines.length} areas came back`);
  await writeFile(FILE, `${lines.join("\n")}\n`);
  console.log(`[delivery areas] saved ${lines.length}`);
} catch (error) {
  console.warn(`[delivery areas] keeping the saved copy: ${error.message}`);
}
