"use client";

/* Calls to the Recipe Studio routes. Without Supabase accounts, Studio opens with a key (STUDIO_LOCAL_KEY). */

const KEY = "skf:studio-key";
export const studioKey = {
  get: () => {
    try {
      return sessionStorage.getItem(KEY) ?? "";
    } catch {
      return "";
    }
  },
  set: (v: string) => {
    try {
      sessionStorage.setItem(KEY, v);
    } catch {}
  },
};

export interface StudioReply<T> {
  ok: boolean;
  status: number;
  data: T;
  /** Message to show when ok is false. */
  error: string;
}

export async function studio<T = Record<string, unknown>>(url: string, init: { method?: string; json?: unknown; form?: FormData } = {}): Promise<StudioReply<T>> {
  const headers: Record<string, string> = {};
  const key = studioKey.get();
  if (key) headers["x-studio-key"] = key;
  if (init.json !== undefined) headers["Content-Type"] = "application/json";
  try {
    const res = await fetch(url, { method: init.method ?? (init.json !== undefined || init.form ? "POST" : "GET"), headers, body: init.form ?? (init.json !== undefined ? JSON.stringify(init.json) : undefined), cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, status: res.status, data, error: res.ok ? "" : data.error ?? "That didn't work. Please try again." };
  } catch {
    return { ok: false, status: 0, data: {} as T, error: "You seem to be offline. Check your connection and try again." };
  }
}
