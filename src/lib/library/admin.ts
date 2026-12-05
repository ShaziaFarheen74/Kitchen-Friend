import "server-only";
import { timingSafeEqual } from "node:crypto";
import { backendEnabled, serverEnv } from "@/lib/env";
import { fail } from "@/lib/http";
import { currentUser, supabaseAdmin } from "@/lib/supabase/server";
import { StudioError } from "./service";

/*
 * Who may use Recipe Studio.
 *  - With Supabase: a signed-in person whose profile has is_admin = true, or whose phone number
 *    is listed in ADMIN_PHONES (how the first admin gets in).
 *  - Without Supabase there are no accounts, so Studio opens only with STUDIO_LOCAL_KEY, sent
 *    as the x-studio-key header. With no key set, Studio is closed.
 * Checked on the server for every Studio request; the screens are only a convenience.
 */
export interface Admin {
  /** User id, or null for the local key. */
  id: string | null;
}

export async function adminFor(req: Request): Promise<Admin | null> {
  if (!backendEnabled) {
    const want = serverEnv.studioLocalKey;
    const got = req.headers.get("x-studio-key") ?? "";
    if (!want || got.length !== want.length) return null;
    return timingSafeEqual(Buffer.from(got), Buffer.from(want)) ? { id: null } : null;
  }
  const user = await currentUser();
  const db = supabaseAdmin();
  if (!user || !db) return null;
  const { data } = await db.from("profiles").select("phone,is_admin").eq("id", user.id).maybeSingle();
  if (!data) return null;
  return data.is_admin === true || serverEnv.adminPhones.includes(String(data.phone)) ? { id: user.id } : null;
}

/** Runs a Studio handler for an admin; everyone else gets 403. Turns StudioError into a clean response. */
export async function studio(req: Request, run: (admin: Admin) => Promise<Response>): Promise<Response> {
  let admin: Admin | null;
  try {
    admin = await adminFor(req);
  } catch (e) {
    console.error("studio: could not check admin access:", (e as Error).message);
    return fail("Couldn't check your access just now. Please try again.", 503);
  }
  if (!admin) return fail("Recipe Studio is for admins only.", 403, { code: "forbidden" });
  try {
    return await run(admin);
  } catch (e) {
    if (e instanceof StudioError) return fail(e.message, e.status, e.extra);
    console.error("studio: request failed:", (e as Error).message);
    return fail("That didn't work. Please try again.", 500);
  }
}
