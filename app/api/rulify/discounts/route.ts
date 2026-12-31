import { createHash, timingSafeEqual } from "node:crypto";
import { getTillDiscounts } from "@/lib/catalog-server";

export const dynamic = "force-dynamic";

const digest = (value: string) => createHash("sha256").update(value).digest();
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Rulify's till asks this for the website's discounts, with the secret both apps share. */
export async function GET(req: Request) {
  const secret = process.env.RULIFY_WEBSITE_SECRET;
  const header = req.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) return reply({ error: "Unauthorized." }, 401);
  try {
    return reply({ discounts: await getTillDiscounts() });
  } catch (error) {
    console.error("[rulify] discounts unavailable:", error);
    return reply({ error: "Prices can't be read right now." }, 503);
  }
}
