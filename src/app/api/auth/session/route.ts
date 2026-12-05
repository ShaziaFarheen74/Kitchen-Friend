import { backendEnabled } from "@/lib/env";
import { json } from "@/lib/http";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  if (!backendEnabled) return json({ backend: false, user: null });
  const user = await currentUser();
  if (!user) return json({ backend: true, user: null });
  const sb = await supabaseServer();
  const { data } = await sb!.from("profiles").select("phone, name").eq("id", user.id).maybeSingle();
  return json({ backend: true, user: { id: user.id, phone: data?.phone ?? "", name: data?.name ?? "" } });
}
