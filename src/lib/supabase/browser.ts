"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, backendEnabled } from "@/lib/env";

let client: SupabaseClient | null = null;

/** Browser client. Uses the session cookies set by /api/auth/*; all access goes through RLS. */
export function supabaseBrowser(): SupabaseClient | null {
  if (!backendEnabled) return null;
  if (!client) client = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}
