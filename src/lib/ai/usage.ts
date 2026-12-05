import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";

/*
 * Keeps AI use inside what we can afford.
 *
 *  - Every model call is recorded (who, which feature, which model, tokens, estimated neurons).
 *  - Per person: a daily number of AI calls and a per-minute rate.
 *  - For the whole app: a daily neuron budget. Cloudflare's free allowance is 10,000 neurons a
 *    day, resetting at 00:00 UTC. When our estimate reaches the budget we stop calling the model
 *    and say so, instead of running into errors (or a bill).
 *
 * Stored in the ai_usage table when Supabase is configured; in memory otherwise.
 */

export interface UsageRow {
  subject: string;
  feature: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  neurons: number;
  ok: boolean;
  at: number;
}

const DAY = 24 * 3600 * 1000;
interface UsageState {
  rows: UsageRow[];
  minute: Map<string, number[]>;
  sum?: { at: number; day: string; neurons: number };
}
const mem = globalThis as unknown as { __skfUsage?: UsageState };
const state = (): UsageState => (mem.__skfUsage ??= { rows: [], minute: new Map<string, number[]>() });

/** Who is making the current request, so model calls deep in the code can be attributed. */
const scope = new AsyncLocalStorage<{ subject: string; feature: string }>();
export const withUsage = <T>(who: { subject: string; feature: string }, fn: () => Promise<T>) => scope.run(who, fn);

export function subjectFor(userId: string | null, req: Request): { subject: string; limit: number } {
  if (userId) return { subject: userId, limit: serverEnv.aiDailyLimitUser };
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  const hashed = createHash("sha256").update(ip + serverEnv.pinPepper).digest("hex").slice(0, 24);
  return { subject: `guest:${hashed}`, limit: serverEnv.aiDailyLimitGuest };
}

/** At most AI_PER_MINUTE requests a minute for one person. Per server instance. */
export function withinRate(subject: string): boolean {
  const now = Date.now();
  const list = (state().minute.get(subject) ?? []).filter((t) => now - t < 60_000);
  if (list.length >= serverEnv.aiPerMinute) return false;
  list.push(now);
  state().minute.set(subject, list);
  return true;
}

/** True while this person is under their daily number of AI calls. */
export async function underDailyLimit(subject: string, limit: number): Promise<boolean> {
  const admin = supabaseAdmin();
  if (admin) {
    const since = new Date(Date.now() - DAY).toISOString();
    const { count, error } = await admin.from("ai_usage").select("id", { count: "exact", head: true }).eq("subject", subject).gte("created_at", since);
    return error ? true : (count ?? 0) < limit;
  }
  const now = Date.now();
  return state().rows.filter((r) => r.subject === subject && now - r.at < DAY).length < limit;
}

const utcDay = () => new Date().toISOString().slice(0, 10);

/** Estimated neurons used by the whole app since 00:00 UTC. */
export async function neuronsToday(): Promise<number> {
  const s = state();
  const day = utcDay();
  const admin = supabaseAdmin();
  if (!admin) return s.rows.filter((r) => new Date(r.at).toISOString().slice(0, 10) === day).reduce((n, r) => n + r.neurons, 0);
  if (s.sum && s.sum.day === day && Date.now() - s.sum.at < 20_000) return s.sum.neurons;
  const { data, error } = await admin.rpc("ai_neurons_today");
  const neurons = error ? (s.sum?.day === day ? s.sum.neurons : 0) : Number(data) || 0;
  s.sum = { at: Date.now(), day, neurons };
  return neurons;
}

/** False once today's estimated use has reached the budget. */
export async function budgetLeft(): Promise<boolean> {
  return (await neuronsToday()) < serverEnv.aiDailyNeuronBudget;
}

/** Record one model call. Never throws: accounting must not break a request. */
export async function recordUsage(call: { model: string; promptTokens: number; completionTokens: number; neurons: number; ok: boolean }) {
  const who = scope.getStore() ?? { subject: "system", feature: "unknown" };
  const s = state();
  if (s.sum && s.sum.day === utcDay()) s.sum.neurons += call.neurons;
  const admin = supabaseAdmin();
  if (!admin) {
    s.rows.push({ ...who, ...call, at: Date.now() });
    if (s.rows.length > 5000) s.rows.splice(0, s.rows.length - 5000);
    return;
  }
  const { error } = await admin.from("ai_usage").insert({
    subject: who.subject, feature: who.feature, model: call.model,
    prompt_tokens: call.promptTokens, completion_tokens: call.completionTokens, neurons: call.neurons, ok: call.ok,
  });
  if (error) console.error("ai usage: could not record a call:", error.message);
}

export interface UsageSummary {
  day: string;
  calls: number;
  failed: number;
  neurons: number;
  budget: number;
  byFeature: { feature: string; calls: number; neurons: number }[];
}

/** Today's use, for Recipe Studio. */
export async function usageSummary(): Promise<UsageSummary> {
  const day = utcDay();
  let rows: { feature: string; neurons: number; ok: boolean }[];
  const admin = supabaseAdmin();
  if (admin) {
    const { data } = await admin.from("ai_usage").select("feature,neurons,ok").gte("created_at", `${day}T00:00:00Z`).limit(5000);
    rows = ((data as { feature: string; neurons: number; ok: boolean }[] | null) ?? []).map((r) => ({ ...r, neurons: Number(r.neurons) || 0 }));
  } else rows = state().rows.filter((r) => new Date(r.at).toISOString().slice(0, 10) === day);
  const by = new Map<string, { feature: string; calls: number; neurons: number }>();
  for (const r of rows) {
    const b = by.get(r.feature) ?? { feature: r.feature, calls: 0, neurons: 0 };
    b.calls++;
    b.neurons += r.neurons;
    by.set(r.feature, b);
  }
  return {
    day,
    calls: rows.length,
    failed: rows.filter((r) => !r.ok).length,
    neurons: Math.round(rows.reduce((n, r) => n + r.neurons, 0)),
    budget: serverEnv.aiDailyNeuronBudget,
    byFeature: [...by.values()].map((b) => ({ ...b, neurons: Math.round(b.neurons) })).sort((a, b) => b.neurons - a.neurons),
  };
}
