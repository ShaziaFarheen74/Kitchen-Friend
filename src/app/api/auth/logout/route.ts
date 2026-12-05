import { json } from "@/lib/http";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST() {
  const sb = await supabaseServer();
  if (sb) await sb.auth.signOut();
  return json({ ok: true });
}
