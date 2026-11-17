import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. Server only. Bypasses row level security, so it is used
 * just for things visitors do: reading a published page, redirecting a short
 * link, and writing click / view events.
 */
export function createAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase service role is not configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const hasAdmin = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
