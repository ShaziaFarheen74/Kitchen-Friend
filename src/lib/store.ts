"use client";
import { create } from "zustand";
import { get as apiGet, post, ApiError } from "@/lib/api";
import { CATALOG_RECIPES } from "@/lib/data/recipes";
import { newPantryItem } from "@/lib/kitchen";
import { LocalRepo, SupabaseRepo, emptyData, type Op, type Repo, type UserData } from "@/lib/repo";
import type { AppliedSwap, ChatTurn, CookedEntry, Idea, IdeasMode, PantryItem, Prefs, Recipe, ShoppingItem } from "@/lib/types";

/* ------------------------------------------------------------------ types */

export type Account =
  | { kind: "guest" }
  | { kind: "user"; id: string; phone: string; device: boolean };

export interface IdeasRequest {
  mode: IdeasMode;
  timeMin: number | null;
  leftover?: string | null;
  /** Extra pantry items for this request only (e.g. leftover rescue extras). */
  extra?: string[];
}

export interface IdeasState {
  req: IdeasRequest | null;
  status: "idle" | "loading" | "done" | "error";
  ideas: Idea[];
  refine: string[];
  shown: string[];
  error: string | null;
  demo: boolean;
  /** Where the ideas came from: the recipe library (no AI used) or the AI helper. */
  from: "library" | "ai" | null;
  /** Why the AI helper was not used, when it was wanted (busy, daily allowance used up). */
  notice: string | null;
  startedAt: number;
}

interface State {
  status: "booting" | "welcome" | "ready";
  backend: boolean;
  account: Account | null;
  data: UserData;
  /** Recipes opened this session: library recipes (shared, never copied into the account) and AI ideas. */
  sessionRecipes: Record<string, Recipe>;
  swap: AppliedSwap | null;
  ideas: IdeasState;
  chat: { turns: ChatTurn[]; remember: string[]; typing: boolean; demo: boolean };
  toast: { msg: string; err?: boolean; id: number } | null;
}

interface Actions {
  boot(): Promise<void>;
  startGuest(): Promise<void>;
  signedIn(user: { id: string; phone: string; name: string }, opts: { device: boolean; isNew: boolean }): Promise<void>;
  signOut(): Promise<void>;
  say(msg: string, err?: boolean): void;

  setTheme(t: "light" | "dark"): void;
  savePrefs(prefs: Prefs, extra?: { onboarded?: boolean; name?: string }): void;

  addPantry(names: (string | Partial<PantryItem> & { name: string })[]): void;
  togglePantry(name: string): void;
  setPantryQty(name: string, qty: number): void;
  toggleSoon(name: string): void;
  removePantry(name: string): void;
  clearPantry(): void;

  recipe(id: string): Recipe | null;
  rememberRecipe(r: Recipe): void;
  /** Fetch a library recipe by id (fresh from the database; the device's copy when offline). */
  loadRecipe(id: string): Promise<Recipe | null>;
  toggleSaved(id: string): void;

  startCook(id: string): void;
  setCookStep(step: number): void;
  finishCook(id: string): void;
  rate(id: string, rating: number): void;
  clearCook(): void;

  addShopping(items: { name: string; qty: number | null; unit: string }[], recipeId: string | null): number;
  toggleShopping(name: string): void;
  removeShopping(name: string): void;

  applySwap(s: AppliedSwap | null): void;

  runIdeas(req: IdeasRequest, opts?: { refine?: string[]; fresh?: boolean }): Promise<void>;

  sendChat(text: string, image?: string | null): Promise<void>;
  resetChat(): void;
}

/* ------------------------------------------------------------------ helpers */

let repo: Repo = new LocalRepo("guest");
const GUEST_FLAG = "skf:guest";
const DEVICE_USER = "skf:device-user";
const THEME = "skf:theme";


// Library recipes this device has opened, kept so favourites and "pick up where you left off"
// still open without a connection. The database stays the source of truth.
const LIB_CACHE = "skf:library";
const LIB_ID = /^[A-Za-z0-9-]{1,90}$/;
const readLibCache = (): Record<string, Recipe> => {
  try {
    return JSON.parse(localStorage.getItem(LIB_CACHE) ?? "{}") as Record<string, Recipe>;
  } catch {
    return {};
  }
};
const writeLibCache = (recipes: Recipe[]) => {
  try {
    const all = readLibCache();
    for (const r of recipes) {
      delete all[r.id];
      all[r.id] = r;
    }
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete all[k];
    localStorage.setItem(LIB_CACHE, JSON.stringify(all));
  } catch {}
};

const ideas0: IdeasState = { req: null, status: "idle", ideas: [], refine: [], shown: [], error: null, demo: false, from: null, notice: null, startedAt: 0 };

let ideasAbort: AbortController | null = null;

export const useApp = create<State & Actions>((set, get) => {
  /** Apply a change locally, then persist it through the active repo. */
  const commit = (op: Op, mutate: (d: UserData) => UserData) => {
    const next = mutate(get().data);
    set({ data: next });
    repo.apply(op, next).catch((e) => {
      console.error("save failed", e);
      get().say("Couldn't save that change. Check your connection.", true);
    });
  };

  const loadInto = async (r: Repo, account: Account) => {
    repo = r;
    const data = await r.load();
    try {
      localStorage.setItem(THEME, data.theme);
    } catch {}
    document.documentElement.dataset.mode = data.theme;
    set({ data, account, status: "ready", ideas: ideas0, chat: { turns: [], remember: [], typing: false, demo: false }, swap: null });
    void hydrate(data);
  };

  /** Favourites, cook history and the open cook session point at library recipes by id: fetch those. */
  const hydrate = async (d: UserData) => {
    const ids = Array.from(new Set([...d.saved, ...d.cooked.map((c) => c.recipeId), ...(d.cook ? [d.cook.recipeId] : [])]));
    const need = ids.filter((id) => LIB_ID.test(id) && !d.recipes[id] && get().sessionRecipes[id]?.source !== "library");
    if (!need.length) return;
    const cached = readLibCache();
    const local = Object.fromEntries(need.filter((id) => cached[id]).map((id) => [id, cached[id]]));
    if (Object.keys(local).length) set((s) => ({ sessionRecipes: { ...local, ...s.sessionRecipes } }));
    try {
      const res = await post<{ recipes: Recipe[] }>("/api/recipes/batch", { ids: need.slice(0, 100) });
      set((s) => ({ sessionRecipes: { ...s.sessionRecipes, ...Object.fromEntries(res.recipes.map((r) => [r.id, r])) } }));
      writeLibCache(res.recipes);
    } catch {
      // Offline or the library is unreachable: the device's copies above are what we have.
    }
  };

  return {
    status: "booting",
    backend: false,
    account: null,
    data: emptyData(),
    sessionRecipes: {},
    swap: null,
    ideas: ideas0,
    chat: { turns: [], remember: [], typing: false, demo: false },
    toast: null,

    async boot() {
      type U = { id: string; phone: string; name: string };
      const s = await apiGet<{ backend: boolean; user: U | null }>("/api/auth/session").catch(() => null); // offline: use local data
      const backend = s?.backend ?? false;
      const user: U | null = s?.user ?? null;
      set({ backend });
      try {
        if (backend && user) return await loadInto(new SupabaseRepo(user.id), { kind: "user", id: user.id, phone: user.phone, device: false });
        const devicePhone = localStorage.getItem(DEVICE_USER);
        if (!backend && devicePhone)
          return await loadInto(new LocalRepo(`user:${devicePhone}`), { kind: "user", id: devicePhone, phone: devicePhone, device: true });
        if (localStorage.getItem(GUEST_FLAG)) return await loadInto(new LocalRepo("guest"), { kind: "guest" });
      } catch (e) {
        console.error("boot failed", e);
        get().say("Couldn't load your kitchen. Please try again.", true);
      }
      set({ status: "welcome" });
    },

    async startGuest() {
      localStorage.setItem(GUEST_FLAG, "1");
      await loadInto(new LocalRepo("guest"), { kind: "guest" });
    },

    async signedIn(user, { device, isNew }) {
      const guest = get().account?.kind === "guest" ? get().data : null;
      localStorage.removeItem(GUEST_FLAG);
      if (device) localStorage.setItem(DEVICE_USER, user.phone);
      const r = device ? new LocalRepo(`user:${user.phone}`) : new SupabaseRepo(user.id);
      await loadInto(r, { kind: "user", id: user.id, phone: user.phone, device });
      // A new account inherits what they did as a guest (pantry, favourites, theme).
      if (isNew) {
        const name = user.name || get().data.name;
        commit({ t: "profile", patch: { name, theme: guest?.theme ?? get().data.theme } }, (d) => ({ ...d, name, phone: user.phone, theme: guest?.theme ?? d.theme }));
        if (guest) {
          for (const item of Object.values(guest.pantry)) commit({ t: "pantry.upsert", item }, (d) => ({ ...d, pantry: { ...d.pantry, [item.name]: item } }));
          for (const id of guest.saved) {
            const r2 = guest.recipes[id];
            if (r2) get().rememberRecipe(r2);
            commit({ t: "saved", id, on: true }, (d) => ({ ...d, saved: [...d.saved.filter((x) => x !== id), id] }));
          }
        }
      }
    },

    async signOut() {
      const acc = get().account;
      if (acc?.kind === "user" && !acc.device) await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
      localStorage.removeItem(DEVICE_USER);
      localStorage.removeItem(GUEST_FLAG);
      repo = new LocalRepo("guest");
      set({ account: null, status: "welcome", data: emptyData(), ideas: ideas0, chat: { turns: [], remember: [], typing: false, demo: false } });
    },

    say(msg, err) {
      const id = Date.now();
      set({ toast: { msg, err, id } });
      setTimeout(() => get().toast?.id === id && set({ toast: null }), 2600);
    },

    setTheme(t) {
      document.documentElement.dataset.mode = t;
      try {
        localStorage.setItem(THEME, t);
      } catch {}
      commit({ t: "profile", patch: { theme: t } }, (d) => ({ ...d, theme: t }));
    },

    savePrefs(prefs, extra) {
      commit({ t: "profile", patch: { prefs, ...extra } }, (d) => ({ ...d, prefs, ...extra }));
    },

    /* ---------------- pantry ---------------- */
    addPantry(list) {
      for (const entry of list) {
        const name = typeof entry === "string" ? entry : entry.name;
        if (!name.trim()) continue;
        const existing = Object.keys(get().data.pantry).find((k) => k.toLowerCase() === name.trim().toLowerCase());
        if (existing) continue;
        const item = newPantryItem(name, typeof entry === "string" ? {} : { ...entry, qty: entry.qty ?? newPantryItem(name).qty });
        commit({ t: "pantry.upsert", item }, (d) => ({ ...d, pantry: { ...d.pantry, [item.name]: item } }));
      }
    },
    togglePantry(name) {
      if (get().data.pantry[name]) get().removePantry(name);
      else get().addPantry([name]);
    },
    setPantryQty(name, qty) {
      const it = get().data.pantry[name];
      if (!it) return;
      const item = { ...it, qty };
      commit({ t: "pantry.upsert", item }, (d) => ({ ...d, pantry: { ...d.pantry, [name]: item } }));
    },
    toggleSoon(name) {
      const it = get().data.pantry[name];
      if (!it || it.cat === "left" || it.qty == null) return;
      const item = { ...it, soon: !it.soon };
      commit({ t: "pantry.upsert", item }, (d) => ({ ...d, pantry: { ...d.pantry, [name]: item } }));
    },
    removePantry(name) {
      commit({ t: "pantry.delete", name }, (d) => {
        const pantry = { ...d.pantry };
        delete pantry[name];
        return { ...d, pantry };
      });
    },
    clearPantry() {
      commit({ t: "pantry.clear" }, (d) => ({ ...d, pantry: {} }));
    },

    /* ---------------- recipes ---------------- */
    recipe(id) {
      return get().sessionRecipes[id] ?? get().data.recipes[id] ?? CATALOG_RECIPES[id] ?? null;
    },
    rememberRecipe(r) {
      if (r.source === "catalog") return;
      set((s) => ({ sessionRecipes: { ...s.sessionRecipes, [r.id]: r } }));
      // Library recipes are shared by everyone and live in the library: never copied into an account.
      if (r.source === "library") return writeLibCache([r]);
      const known = get().data.recipes[r.id];
      if (known && known.complete === r.complete) return;
      commit({ t: "recipe", recipe: r }, (d) => ({ ...d, recipes: { ...d.recipes, [r.id]: r } }));
    },
    async loadRecipe(id) {
      if (!LIB_ID.test(id)) return get().recipe(id);
      try {
        const res = await apiGet<{ recipe: Recipe }>(`/api/recipes/${encodeURIComponent(id)}`);
        get().rememberRecipe(res.recipe);
        return res.recipe;
      } catch (e) {
        const known = get().recipe(id);
        if (known) return known;
        const cached = readLibCache()[id];
        if (cached && !(e instanceof ApiError && e.status === 404)) {
          set((s) => ({ sessionRecipes: { ...s.sessionRecipes, [id]: cached } }));
          return cached;
        }
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }
    },
    toggleSaved(id) {
      const on = !get().data.saved.includes(id);
      const r = get().recipe(id);
      if (on && r) get().rememberRecipe(r);
      commit({ t: "saved", id, on }, (d) => ({ ...d, saved: on ? [id, ...d.saved] : d.saved.filter((x) => x !== id) }));
      get().say(on ? "Saved to Favourites" : "Removed from Favourites");
    },

    /* ---------------- cooking ---------------- */
    startCook(id) {
      const r = get().recipe(id);
      if (r) get().rememberRecipe(r);
      const session = { recipeId: id, step: 0, updatedAt: Date.now() };
      commit({ t: "cook", session }, (d) => ({ ...d, cook: session }));
    },
    setCookStep(step) {
      const cur = get().data.cook;
      if (!cur || cur.step === step) return;
      const session = { ...cur, step, updatedAt: Date.now() };
      commit({ t: "cook", session }, (d) => ({ ...d, cook: session }));
    },
    finishCook(id) {
      const entry: CookedEntry = { recipeId: id, rating: null, at: Date.now() };
      commit({ t: "cooked", entry }, (d) => ({ ...d, cooked: [entry, ...d.cooked].slice(0, 50) }));
      get().clearCook();
    },
    rate(id, rating) {
      commit({ t: "rate", recipeId: id, rating }, (d) => {
        const i = d.cooked.findIndex((c) => c.recipeId === id);
        if (i < 0) return d;
        const cooked = [...d.cooked];
        cooked[i] = { ...cooked[i], rating };
        return { ...d, cooked };
      });
    },
    clearCook() {
      if (!get().data.cook) return;
      commit({ t: "cook", session: null }, (d) => ({ ...d, cook: null }));
    },

    /* ---------------- shopping ---------------- */
    addShopping(items, recipeId) {
      let added = 0;
      for (const i of items) {
        if (get().data.shopping.some((s) => s.name.toLowerCase() === i.name.toLowerCase())) continue;
        const item: ShoppingItem = { ...i, recipeId, done: false };
        commit({ t: "shopping.upsert", item }, (d) => ({ ...d, shopping: [...d.shopping, item] }));
        added++;
      }
      return added;
    },
    toggleShopping(name) {
      const it = get().data.shopping.find((s) => s.name === name);
      if (!it) return;
      const item = { ...it, done: !it.done };
      commit({ t: "shopping.upsert", item }, (d) => ({ ...d, shopping: d.shopping.map((s) => (s.name === name ? item : s)) }));
    },
    removeShopping(name) {
      commit({ t: "shopping.delete", name }, (d) => ({ ...d, shopping: d.shopping.filter((s) => s.name !== name) }));
    },

    applySwap(s) {
      set({ swap: s });
    },

    /* ---------------- AI: ideas ---------------- */
    async runIdeas(req, opts) {
      const prev = get().ideas;
      const sameReq = !opts?.fresh && prev.req && JSON.stringify(prev.req) === JSON.stringify(req);
      const refine = opts?.refine ?? (sameReq ? prev.refine : []);
      const shown = sameReq ? prev.shown : [];
      ideasAbort?.abort();
      const ctrl = (ideasAbort = new AbortController());
      set({ ideas: { ...prev, req, refine, shown, status: "loading", error: null, ideas: sameReq ? prev.ideas : [], startedAt: Date.now() } });
      const d = get().data;
      const pantry = [
        ...Object.values(d.pantry),
        ...(req.extra ?? []).filter((n) => !d.pantry[n]).map((n) => newPantryItem(n)),
      ].map(({ name, qty, unit, soon, cat }) => ({ name, qty, unit, soon, cat }));
      try {
        const res = await post<{ ideas: Idea[]; demo?: boolean; notice?: string; from?: "library" | "ai" }>(
          "/api/ai/ideas",
          { mode: req.mode, pantry, prefs: d.prefs, timeMin: req.timeMin, refine, exclude: shown, leftover: req.leftover ?? null },
          ctrl.signal,
        );
        const recipes = Object.fromEntries(res.ideas.filter((i) => i.recipe.source !== "catalog").map((i) => [i.recipe.id, i.recipe]));
        set((s) => ({
          sessionRecipes: { ...s.sessionRecipes, ...recipes },
          ideas: {
            ...s.ideas, status: "done", ideas: res.ideas, demo: !!res.demo && res.from !== "library", from: res.from ?? null, notice: res.notice ?? null,
            shown: [...shown, ...res.ideas.map((i) => i.recipe.name)].slice(-30),
          },
        }));
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        set((s) => ({ ideas: { ...s.ideas, status: "error", error: e instanceof ApiError ? e.message : "Something went wrong." } }));
      }
    },

    /* ---------------- AI: chat ---------------- */
    async sendChat(text, image) {
      const t = text.trim();
      if (!t && !image) return;
      const userTurn: ChatTurn = { role: "user", text: t || "Here's my fridge", photo: image ?? undefined };
      const turns = [...get().chat.turns, userTurn];
      set((s) => ({ chat: { ...s.chat, turns, typing: true } }));
      const d = get().data;
      try {
        const res = await post<{
          reply: string; understood: ChatTurn["understood"]; ideas: Idea[]; action: ChatTurn["action"]; remember: string[]; demo?: boolean;
        }>("/api/ai/chat", {
          messages: turns.slice(-20).map((m) => ({ role: m.role, text: m.text || "(photo)" })),
          image: image ?? null,
          pantry: Object.values(d.pantry).map(({ name, qty, unit, soon }) => ({ name, qty, unit, soon })),
          prefs: d.prefs,
          remember: get().chat.remember,
        });
        const recipes = Object.fromEntries(res.ideas.filter((i) => i.recipe.source !== "catalog").map((i) => [i.recipe.id, i.recipe]));
        set((s) => ({
          sessionRecipes: { ...s.sessionRecipes, ...recipes },
          chat: {
            typing: false,
            demo: !!res.demo,
            turns: [...s.chat.turns, { role: "assistant", text: res.reply, understood: res.understood, ideas: res.ideas, action: res.action }],
            remember: Array.from(new Set([...s.chat.remember, ...res.remember])).slice(-10),
          },
        }));
      } catch (e) {
        set((s) => ({
          chat: { ...s.chat, typing: false, turns: [...s.chat.turns, { role: "assistant", text: e instanceof ApiError ? e.message : "Sorry, something went wrong. Please try again." }] },
        }));
      }
    },
    resetChat() {
      set({ chat: { turns: [], remember: [], typing: false, demo: false } });
    },
  };
});

/** Convenience selectors */
export const useData = () => useApp((s) => s.data);
