import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL, backendEnabled, serverEnv } from "@/lib/env";

/** Server client bound to the request cookies (acts as the signed-in user). */
export async function supabaseServer(): Promise<SupabaseClient | null> {
  if (!backendEnabled) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* called from a Server Component: cookies are read-only there; proxy.ts refreshes them */
        }
      },
    },
  });
}

let admin: SupabaseClient | null = null;

/** Service-role client. Bypasses RLS: use only for account creation, lockouts and usage counters. */
export function supabaseAdmin(): SupabaseClient | null {
  if (!backendEnabled || !serverEnv.serviceRoleKey) return null;
  if (!admin)
    admin = createClient(SUPABASE_URL, serverEnv.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  return admin;
}

/** The signed-in user (verified with Supabase Auth), or null. */
export async function currentUser() {
  const sb = await supabaseServer();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}
