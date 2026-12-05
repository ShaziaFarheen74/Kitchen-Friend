import "server-only";
import { createHmac } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { LOCK_MINUTES, MAX_PIN_FAILURES } from "@/lib/pin-rules";

/*
 * Phone + 4-digit PIN on top of Supabase Auth
 * -------------------------------------------
 * Supabase stores a password, not a PIN. We derive that password on the server:
 *     password = HMAC-SHA256(PIN_PEPPER, "<phone>:<pin>")
 * Because PIN_PEPPER lives only on the server, nobody can try PINs against
 * Supabase directly; every attempt has to come through /api/auth/login, which
 * enforces the lockout below. Each account gets a synthetic, never-emailed
 * address (<phone>@AUTH_EMAIL_DOMAIN) because Supabase password login needs an
 * email or an SMS-enabled phone provider, and this app deliberately uses no SMS.
 */

export function pepperConfigured(): boolean {
  return serverEnv.pinPepper.length >= 32;
}

export function derivePassword(phone: string, pin: string): string {
  return createHmac("sha256", serverEnv.pinPepper).update(`${phone}:${pin}`).digest("base64url");
}

export function syntheticEmail(phone: string): string {
  return `91${phone}@${serverEnv.authEmailDomain}`;
}

export async function lockStatus(phone: string): Promise<{ locked: boolean; minutes: number }> {
  const admin = supabaseAdmin();
  if (!admin) return { locked: false, minutes: 0 };
  const { data } = await admin.from("pin_attempts").select("locked_until").eq("phone", phone).maybeSingle();
  const until = data?.locked_until ? new Date(data.locked_until).getTime() : 0;
  const ms = until - Date.now();
  return ms > 0 ? { locked: true, minutes: Math.ceil(ms / 60000) } : { locked: false, minutes: 0 };
}

/** Records a failed attempt; returns attempts left before lockout. */
export async function recordFailure(phone: string): Promise<number> {
  const admin = supabaseAdmin();
  if (!admin) return MAX_PIN_FAILURES;
  const { data } = await admin.from("pin_attempts").select("failures, locked_until").eq("phone", phone).maybeSingle();
  // A lock that has expired starts a fresh count.
  const expired = data?.locked_until && new Date(data.locked_until).getTime() < Date.now();
  const failures = (expired ? 0 : data?.failures ?? 0) + 1;
  const locked_until = failures >= MAX_PIN_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null;
  await admin.from("pin_attempts").upsert({ phone, failures, locked_until, updated_at: new Date().toISOString() });
  return Math.max(0, MAX_PIN_FAILURES - failures);
}

export async function clearFailures(phone: string): Promise<void> {
  const admin = supabaseAdmin();
  if (!admin) return;
  await admin.from("pin_attempts").delete().eq("phone", phone);
}
