// Support tool: set a new PIN for a phone number after you've verified the caller.
// The app has no OTP, so PIN resets are done by support, never self-serve.
//
//   node --env-file=.env.local scripts/reset-pin.mjs 9876543210 4826
//
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const [phone, pin] = process.argv.slice(2);
if (!/^[6-9]\d{9}$/.test(phone ?? "") || !/^\d{4}$/.test(pin ?? "")) {
  console.error("Usage: node --env-file=.env.local scripts/reset-pin.mjs <10-digit phone> <4-digit pin>");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const pepper = process.env.PIN_PEPPER;
if (!url || !key || !pepper) throw new Error("Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and PIN_PEPPER");

const admin = createClient(url, key, { auth: { persistSession: false } });
const { data: profile, error } = await admin.from("profiles").select("id").eq("phone", phone).maybeSingle();
if (error || !profile) throw new Error("No account for that number");
const password = createHmac("sha256", pepper).update(`${phone}:${pin}`).digest("base64url");
const { error: upd } = await admin.auth.admin.updateUserById(profile.id, { password });
if (upd) throw upd;
await admin.from("pin_attempts").delete().eq("phone", phone);
console.log(`PIN updated for +91 ${phone}. Any lockout has been cleared.`);
