import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

/**
 * Server-only Supabase client using the project's secret key. Orders are saved
 * through it, because supabase/security_lockdown.sql stops the public key (which
 * every visitor's browser can see) from calling create_order directly.
 * Null until SUPABASE_SECRET_KEY is set; checkout then falls back to the
 * public key, which only works until that SQL has been run.
 */
export function serviceClient(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  client = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return client;
}
