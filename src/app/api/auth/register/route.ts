import { backendEnabled } from "@/lib/env";
import { fail, json, readJson } from "@/lib/http";
import { normalizePhone, pinProblem } from "@/lib/pin-rules";
import { derivePassword, pepperConfigured, syntheticEmail } from "@/lib/auth/pin";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!backendEnabled) return fail("Accounts are not set up on this server.", 503, { local: true });
  const admin = supabaseAdmin();
  if (!admin || !pepperConfigured()) return fail("Server is missing SUPABASE_SECRET_KEY or PIN_PEPPER.", 500);

  const body = await readJson<{ phone?: string; pin?: string; name?: string }>(req);
  const phone = normalizePhone(body?.phone ?? "");
  const pin = body?.pin ?? "";
  const name = (body?.name ?? "").trim().slice(0, 60);
  if (!phone) return fail("Please enter a valid 10-digit mobile number.");
  const problem = pinProblem(pin);
  if (problem) return fail(problem);

  const { data: created, error } = await admin.auth.admin.createUser({
    email: syntheticEmail(phone),
    password: derivePassword(phone, pin),
    email_confirm: true, // never emailed: the address is synthetic
    user_metadata: { phone, name },
  });
  if (error || !created.user) {
    const exists = error?.code === "email_exists" || /already/i.test(error?.message ?? "");
    if (exists) return fail("This number already has an account. Please sign in.", 409, { code: "exists" });
    console.error("register: createUser failed", error);
    return fail("We couldn't create your account. Please try again.", 500);
  }

  const { error: profileError } = await admin.from("profiles").insert({ id: created.user.id, phone, name });
  if (profileError) {
    // Roll back so the number can register again.
    await admin.auth.admin.deleteUser(created.user.id);
    if (profileError.code === "23505") return fail("This number already has an account. Please sign in.", 409, { code: "exists" });
    console.error("register: profile insert failed", profileError);
    return fail("We couldn't create your account. Please try again.", 500);
  }

  // Sign in right away: sets the session cookies on this response.
  const sb = await supabaseServer();
  const { error: signInError } = await sb!.auth.signInWithPassword({ email: syntheticEmail(phone), password: derivePassword(phone, pin) });
  if (signInError) return fail("Account created. Please sign in.", 500);

  return json({ user: { id: created.user.id, phone, name } });
}
