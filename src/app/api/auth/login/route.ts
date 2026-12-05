import { backendEnabled } from "@/lib/env";
import { fail, json, readJson } from "@/lib/http";
import { normalizePhone } from "@/lib/pin-rules";
import { clearFailures, derivePassword, lockStatus, pepperConfigured, recordFailure, syntheticEmail } from "@/lib/auth/pin";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!backendEnabled) return fail("Accounts are not set up on this server.", 503, { local: true });
  if (!pepperConfigured()) return fail("Server is missing PIN_PEPPER.", 500);

  const body = await readJson<{ phone?: string; pin?: string }>(req);
  const phone = normalizePhone(body?.phone ?? "");
  const pin = body?.pin ?? "";
  if (!phone || !/^\d{4}$/.test(pin)) return fail("Please enter your mobile number and 4-digit PIN.");

  const lock = await lockStatus(phone);
  if (lock.locked) return fail(`Too many tries. Please wait ${lock.minutes} min and try again.`, 429, { code: "locked" });

  const sb = await supabaseServer();
  const { data, error } = await sb!.auth.signInWithPassword({ email: syntheticEmail(phone), password: derivePassword(phone, pin) });
  if (error || !data.user) {
    const left = await recordFailure(phone);
    // Same message whether the number is unknown or the PIN is wrong.
    const msg = left > 0 ? `That number and PIN don't match. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many tries. Please wait 15 min.";
    return fail(msg, 401, { code: left > 0 ? "mismatch" : "locked" });
  }
  await clearFailures(phone);

  const { data: profile } = await sb!.from("profiles").select("name").eq("id", data.user.id).maybeSingle();
  return json({ user: { id: data.user.id, phone, name: profile?.name ?? "" } });
}
