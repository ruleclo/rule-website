import type { ShippingArea } from "@/lib/shipping";

// Upaya's delivery areas, from the file scripts/build-delivery-areas.mjs saves at
// each build. One area per line: areaId, locationId, hub, title (tab separated).
// The browser searches it; the server only looks up the one area on an order.

export const DELIVERY_AREAS_PATH = "/data/delivery-areas.tsv";

export type DeliveryArea = ShippingArea & { locationId: number };
export type IndexedArea = DeliveryArea & { words: string[] };

const wordsIn = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 2);

function parseLine(line: string): DeliveryArea | null {
  const [areaId, locationId, hub, title] = line.split("\t");
  if (!areaId || !locationId || !title) return null;
  return { areaId: Number(areaId), locationId: Number(locationId), hub: hub || null, title };
}

/** Finds one area without reading the rest of the file (the server has little CPU time). */
export function findAreaLine(file: string, areaId: number): DeliveryArea | null {
  const start = file.startsWith(`${areaId}\t`) ? 0 : file.indexOf(`\n${areaId}\t`) + 1;
  if (start === 0 && !file.startsWith(`${areaId}\t`)) return null;
  const end = file.indexOf("\n", start);
  return parseLine(file.slice(start, end === -1 ? undefined : end));
}

export function indexAreas(file: string): IndexedArea[] {
  return file.split("\n").flatMap((line) => {
    const area = parseLine(line);
    return area ? [{ ...area, words: [...new Set(wordsIn(`${area.title} ${area.hub ?? ""}`))] }] : [];
  });
}

const toPublic = ({ areaId, title, hub }: IndexedArea): ShippingArea => ({ areaId, title, hub });

export function searchAreas(areas: IndexedArea[], query: string, limit = 12): ShippingArea[] {
  const typed = wordsIn(query);
  if (typed.length === 0) return [];
  return areas
    .filter((area) => typed.every((word) => area.words.some((own) => own.startsWith(word))))
    .sort((a, b) => a.title.length - b.title.length)
    .slice(0, limit)
    .map(toPublic);
}

/** Areas named in a typed address, with rarer place names counting for more. */
export function suggestAreas(areas: IndexedArea[], address: string, limit = 6): ShippingArea[] {
  const words = [...new Set(wordsIn(address).filter((word) => word.length >= 4))];
  if (words.length === 0) return [];
  const weight = new Map(words.map((word) => [word, 1 / Math.max(1, areas.filter((area) => area.words.includes(word)).length)]));
  return areas
    .map((area) => ({ area, score: words.reduce((sum, word) => sum + (area.words.includes(word) ? (weight.get(word) ?? 0) : 0), 0) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.area.title.length - b.area.title.length)
    .slice(0, limit)
    .map((entry) => toPublic(entry.area));
}
