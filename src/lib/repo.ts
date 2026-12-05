"use client";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { DEFAULT_PREFS } from "@/lib/kitchen";
import type { CookSession, CookedEntry, PantryItem, Prefs, Recipe, ShoppingItem } from "@/lib/types";

/** Everything we persist for one person. */
export interface UserData {
  name: string;
  phone: string;
  prefs: Prefs;
  theme: "light" | "dark";
  onboarded: boolean;
  pantry: Record<string, PantryItem>;
  saved: string[];
  cooked: CookedEntry[];
  cook: CookSession | null;
  shopping: ShoppingItem[];
  /** AI-generated recipes this person has opened, saved or cooked. */
  recipes: Record<string, Recipe>;
}

export const emptyData = (): UserData => ({
  name: "",
  phone: "",
  prefs: { ...DEFAULT_PREFS },
  theme: "light",
  onboarded: false,
  pantry: {},
  saved: [],
  cooked: [],
  cook: null,
  shopping: [],
  recipes: {},
});

/** A single change. The local repo just snapshots; the Supabase repo maps each op to a row write. */
export type Op =
  | { t: "profile"; patch: Partial<Pick<UserData, "name" | "prefs" | "theme" | "onboarded">> }
  | { t: "pantry.upsert"; item: PantryItem }
  | { t: "pantry.delete"; name: string }
  | { t: "pantry.clear" }
  | { t: "saved"; id: string; on: boolean }
  | { t: "recipe"; recipe: Recipe }
  | { t: "cooked"; entry: CookedEntry }
  | { t: "rate"; recipeId: string; rating: number }
  | { t: "cook"; session: CookSession | null }
  | { t: "shopping.upsert"; item: ShoppingItem }
  | { t: "shopping.delete"; name: string };

export interface Repo {
  kind: "local" | "supabase";
  load(): Promise<UserData>;
  apply(op: Op, snapshot: UserData): Promise<void>;
}

/* ------------------------------------------------------------------ local */

const KEY = (owner: string) => `skf:data:${owner}`;

export class LocalRepo implements Repo {
  kind = "local" as const;
  constructor(private owner: string) {}
  async load(): Promise<UserData> {
    try {
      const raw = localStorage.getItem(KEY(this.owner));
      if (raw) return { ...emptyData(), ...JSON.parse(raw) };
    } catch {
      /* corrupted or blocked storage: start fresh */
    }
    return emptyData();
  }
  async apply(_op: Op, snapshot: UserData): Promise<void> {
    try {
      localStorage.setItem(KEY(this.owner), JSON.stringify(snapshot));
    } catch {
      /* storage full / private mode */
    }
  }
}

/* ------------------------------------------------------------------ supabase */

export class SupabaseRepo implements Repo {
  kind = "supabase" as const;
  constructor(private userId: string) {}

  private get sb() {
    const sb = supabaseBrowser();
    if (!sb) throw new Error("Supabase is not configured");
    return sb;
  }

  async load(): Promise<UserData> {
    const sb = this.sb;
    const uid = this.userId;
    const [profile, pantry, saved, history, session, shopping, recipes] = await Promise.all([
      sb.from("profiles").select("phone, name, prefs, theme, onboarded").eq("id", uid).maybeSingle(),
      sb.from("pantry_items").select("name, qty, unit, soon, cat").order("updated_at"),
      sb.from("saved_recipes").select("recipe_id").order("created_at", { ascending: false }),
      sb.from("cook_history").select("recipe_id, rating, cooked_at").order("cooked_at", { ascending: false }).limit(50),
      sb.from("cook_sessions").select("recipe_id, step, updated_at").maybeSingle(),
      sb.from("shopping_items").select("name, qty, unit, recipe_id, done").order("created_at"),
      sb.from("recipes").select("id, data"),
    ]);
    const err = [profile, pantry, saved, history, session, shopping, recipes].find((r) => r.error)?.error;
    if (err) throw err;

    const d = emptyData();
    const p = profile.data;
    if (p) {
      d.phone = p.phone;
      d.name = p.name;
      d.prefs = { ...DEFAULT_PREFS, ...(p.prefs as Partial<Prefs>) };
      d.theme = p.theme === "dark" ? "dark" : "light";
      d.onboarded = p.onboarded;
    }
    for (const r of pantry.data ?? [])
      d.pantry[r.name] = { name: r.name, qty: r.qty == null ? null : Number(r.qty), unit: r.unit, soon: r.soon, cat: r.cat };
    d.saved = (saved.data ?? []).map((r) => r.recipe_id);
    d.cooked = (history.data ?? []).map((r) => ({ recipeId: r.recipe_id, rating: r.rating, at: Date.parse(r.cooked_at) }));
    if (session.data)
      d.cook = { recipeId: session.data.recipe_id, step: session.data.step, updatedAt: Date.parse(session.data.updated_at) };
    d.shopping = (shopping.data ?? []).map((r) => ({
      name: r.name, qty: r.qty == null ? null : Number(r.qty), unit: r.unit, recipeId: r.recipe_id, done: r.done,
    }));
    for (const r of recipes.data ?? []) d.recipes[r.id] = r.data as Recipe;
    return d;
  }

  async apply(op: Op): Promise<void> {
    const sb = this.sb;
    const user_id = this.userId;
    const res = await (async () => {
      switch (op.t) {
        case "profile":
          return sb.from("profiles").update(op.patch).eq("id", user_id);
        case "pantry.upsert":
          return sb.from("pantry_items").upsert({ user_id, ...op.item });
        case "pantry.delete":
          return sb.from("pantry_items").delete().eq("user_id", user_id).eq("name", op.name);
        case "pantry.clear":
          return sb.from("pantry_items").delete().eq("user_id", user_id);
        case "saved":
          return op.on
            ? sb.from("saved_recipes").upsert({ user_id, recipe_id: op.id })
            : sb.from("saved_recipes").delete().eq("user_id", user_id).eq("recipe_id", op.id);
        case "recipe":
          return sb.from("recipes").upsert({ id: op.recipe.id, owner_id: user_id, name: op.recipe.name, data: op.recipe });
        case "cooked":
          return sb.from("cook_history").insert({ user_id, recipe_id: op.entry.recipeId, rating: op.entry.rating });
        case "rate": {
          const { data } = await sb.from("cook_history").select("id").eq("recipe_id", op.recipeId)
            .order("cooked_at", { ascending: false }).limit(1).maybeSingle();
          if (!data) return { error: null };
          return sb.from("cook_history").update({ rating: op.rating }).eq("id", data.id);
        }
        case "cook":
          return op.session
            ? sb.from("cook_sessions").upsert({ user_id, recipe_id: op.session.recipeId, step: op.session.step, updated_at: new Date().toISOString() })
            : sb.from("cook_sessions").delete().eq("user_id", user_id);
        case "shopping.upsert":
          return sb.from("shopping_items").upsert({
            user_id, name: op.item.name, qty: op.item.qty, unit: op.item.unit, recipe_id: op.item.recipeId, done: op.item.done,
          });
        case "shopping.delete":
          return sb.from("shopping_items").delete().eq("user_id", user_id).eq("name", op.name);
      }
    })();
    if (res && "error" in res && res.error) throw res.error;
  }
}

/* ------------------------------------------------------------------ device-only accounts
   Used only when no Supabase backend is configured, so the app still works end to end
   on one device (handy for demos and local development). PINs are stored as a salted
   PBKDF2 hash, never in plain text. */

const ACCOUNTS = "skf:accounts";

async function hashPin(phone: string, pin: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(`${phone}:${pin}`), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 120_000, hash: "SHA-256" }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

type LocalAccounts = Record<string, { salt: string; hash: string; failures: number; lockedUntil: number }>;
const readAccounts = (): LocalAccounts => {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS) || "{}");
  } catch {
    return {};
  }
};

export const deviceAuth = {
  async register(phone: string, pin: string): Promise<{ error?: string }> {
    const all = readAccounts();
    if (all[phone]) return { error: "This number already has an account on this device. Please sign in." };
    const salt = crypto.randomUUID();
    all[phone] = { salt, hash: await hashPin(phone, pin, salt), failures: 0, lockedUntil: 0 };
    localStorage.setItem(ACCOUNTS, JSON.stringify(all));
    return {};
  },
  async login(phone: string, pin: string): Promise<{ error?: string }> {
    const all = readAccounts();
    const acc = all[phone];
    if (acc && acc.lockedUntil > Date.now())
      return { error: `Too many tries. Please wait ${Math.ceil((acc.lockedUntil - Date.now()) / 60000)} min.` };
    if (acc && (await hashPin(phone, pin, acc.salt)) === acc.hash) {
      acc.failures = 0;
      localStorage.setItem(ACCOUNTS, JSON.stringify(all));
      return {};
    }
    if (acc) {
      acc.failures += 1;
      if (acc.failures >= 5) acc.lockedUntil = Date.now() + 15 * 60000;
      localStorage.setItem(ACCOUNTS, JSON.stringify(all));
    }
    const left = acc ? Math.max(0, 5 - acc.failures) : 4;
    return { error: `That number and PIN don't match. ${left} ${left === 1 ? "try" : "tries"} left.` };
  },
  /** Device-only mode has no server to verify you, so "forgot PIN" means starting fresh on this device. */
  reset(phone: string) {
    const all = readAccounts();
    delete all[phone];
    localStorage.setItem(ACCOUNTS, JSON.stringify(all));
    localStorage.removeItem(KEY(`user:${phone}`));
  },
  exists(phone: string) {
    return !!readAccounts()[phone];
  },
};
