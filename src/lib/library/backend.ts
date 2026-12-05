import "server-only";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, backendEnabled } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { libraryToRow, rowToLibrary, type LibraryRow } from "./convert";
import { matchOne, nameKeys } from "./match";
import { searchFields } from "./schema";
import seed from "./seed.json";
import { isVisible, type LibraryFilter, type LibraryRecipe } from "./types";

/*
 * Where library recipes live.
 *  - SupabaseBackend: the library_recipes table (the real thing).
 *  - LocalBackend: the bundled seed plus a small JSON file for changes, so the whole app,
 *    Recipe Studio and AI discovery included, also runs with no database (development, tests).
 */

export interface Generation {
  status: "running" | "done" | "failed";
  recipeId: string | null;
  error: string | null;
  startedAt: number;
}

export interface ListQuery extends LibraryFilter {
  /** true = only what the public may see (published, plus AI discoveries awaiting review when asked for). */
  publicOnly: boolean;
}

export interface LibraryBackend {
  kind: "supabase" | "local";
  /** Index-backed shortlist for a search; the caller applies the final ranking. Visible recipes only. */
  candidates(key: string, tokens: string[], limit: number): Promise<LibraryRecipe[]>;
  /** Recipes in any status that share an exact search key with one of these (duplicate detection). */
  sameKeys(keys: string[]): Promise<LibraryRecipe[]>;
  get(id: string): Promise<LibraryRecipe | null>;
  getMany(ids: string[]): Promise<LibraryRecipe[]>;
  list(q: ListQuery): Promise<{ items: LibraryRecipe[]; total: number }>;
  /** Every published recipe in full (browse counts and pantry matching). */
  published(): Promise<LibraryRecipe[]>;
  statusCounts(): Promise<Record<string, number>>;
  /** Adds a new recipe. "conflict" when the id is taken (nothing is overwritten). */
  insert(r: LibraryRecipe): Promise<"ok" | "conflict">;
  /** Replaces an existing recipe. */
  save(r: LibraryRecipe): Promise<void>;
  /** True for exactly one caller per dish until that caller finishes or the claim goes stale. */
  claim(key: string, query: string, staleSeconds: number): Promise<boolean>;
  generation(key: string): Promise<Generation | null>;
  finish(key: string, g: { status: "done" | "failed"; recipeId?: string | null; error?: string | null }): Promise<void>;
  storePhoto(name: string, bytes: Uint8Array, mime: string): Promise<{ url: string; path: string } | null>;
  removePhoto(path: string): Promise<void>;
}

const CARD_COLUMNS =
  "id,name,alt_names,region,state,cuisine,courses,tags,diet,description,prep_min,cook_min,servings,difficulty,photo_query,image_url,image_storage_path,image_source,image_source_url,image_creator,image_license,image_license_url,image_attribution,origin,status,requested_query,ai_model,review_note,reviewed_at,created_at,updated_at";

export const PHOTO_BUCKET = "recipe-photos";

/* ------------------------------------------------------------------ Supabase */

class SupabaseBackend implements LibraryBackend {
  kind = "supabase" as const;
  private anon: SupabaseClient | null = null;

  /** Service-role client when the secret key is set; otherwise the public client (read-only through RLS). */
  private db(): SupabaseClient {
    const admin = supabaseAdmin();
    if (admin) return admin;
    if (!this.anon) this.anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    return this.anon;
  }
  private writer(): SupabaseClient {
    const admin = supabaseAdmin();
    if (!admin) throw new Error("SUPABASE_SECRET_KEY is not set, so the recipe library is read-only.");
    return admin;
  }
  private seeded: Promise<void> | null = null;

  /**
   * The recipes bundled with the app are copied into the database the first time this server
   * touches the library: only ids that are not there yet are inserted, so nothing an editor
   * changed is ever overwritten, and it is safe on every start. LIBRARY_AUTO_SEED=false turns it off.
   */
  private ready(): Promise<void> {
    if (!this.seeded) {
      this.seeded = this.copyBundled().catch((e) => {
        console.error("library: could not copy the bundled recipes into the database:", (e as Error).message);
        this.seeded = null; // try again on the next request
      });
    }
    return this.seeded;
  }
  private async copyBundled() {
    const admin = supabaseAdmin();
    if (!admin || process.env.LIBRARY_AUTO_SEED === "false") return;
    const have = new Set<string>();
    for (let from = 0; from < 50000; from += 1000) {
      const { data, error } = await admin.from("library_recipes").select("id").order("id").range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const r of data ?? []) have.add((r as { id: string }).id);
      if ((data ?? []).length < 1000) break;
    }
    const missing = (seed as unknown as LibraryRecipe[]).filter((r) => !have.has(r.id));
    for (let i = 0; i < missing.length; i += 50) {
      const { error } = await admin.from("library_recipes").upsert(missing.slice(i, i + 50).map(libraryToRow), { onConflict: "id", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
    if (missing.length) console.log(`library: added ${missing.length} bundled recipe(s) to the database`);
  }

  private rows(data: unknown, error: { message: string } | null, what: string): LibraryRecipe[] {
    if (error) throw new Error(`library ${what}: ${error.message}`);
    return ((data as LibraryRow[] | null) ?? []).map(rowToLibrary);
  }

  async candidates(key: string, tokens: string[], limit: number) {
    await this.ready();
    const { data, error } = await this.db().rpc("library_candidates", { p_key: key, p_tokens: tokens, p_limit: limit });
    return this.rows(data, error, "search");
  }
  async sameKeys(keys: string[]) {
    if (!keys.length) return [];
    const { data, error } = await this.db().from("library_recipes").select("*").overlaps("search_keys", keys).limit(20);
    return this.rows(data, error, "duplicate check");
  }
  async get(id: string) {
    await this.ready();
    const { data, error } = await this.db().from("library_recipes").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`library get: ${error.message}`);
    return data ? rowToLibrary(data as LibraryRow) : null;
  }
  async getMany(ids: string[]) {
    await this.ready();
    if (!ids.length) return [];
    const { data, error } = await this.db().from("library_recipes").select("*").in("id", ids.slice(0, 200));
    return this.rows(data, error, "get");
  }
  async list(q: ListQuery) {
    await this.ready();
    let query = this.db().from("library_recipes").select(CARD_COLUMNS, { count: "exact" });
    if (q.publicOnly) query = q.status === "pending_review" ? query.eq("status", "pending_review").eq("origin", "ai") : query.eq("status", "published");
    else if (q.status && q.status !== "all") query = query.eq("status", q.status);
    if (q.region) query = query.eq("region", q.region);
    if (q.state) query = query.eq("state", q.state);
    if (q.diet) query = query.eq("diet", q.diet);
    if (q.origin) query = query.eq("origin", q.origin);
    if (q.course) query = query.contains("courses", [q.course]);
    if (q.tag) query = query.contains("tags", [q.tag]);
    if (q.text) query = query.ilike("name", `%${q.text.replace(/[%_\\]/g, " ")}%`);
    const offset = q.offset ?? 0;
    const limit = Math.min(q.limit ?? 60, 300);
    const { data, error, count } = await query.order(q.publicOnly ? "name" : "updated_at", { ascending: q.publicOnly }).range(offset, offset + limit - 1);
    return { items: this.rows(data, error, "list"), total: count ?? 0 };
  }
  async published() {
    await this.ready();
    const out: LibraryRecipe[] = [];
    for (let from = 0; from < 20000; from += 500) {
      const { data, error } = await this.db().from("library_recipes").select("*").eq("status", "published").order("id").range(from, from + 499);
      const page = this.rows(data, error, "scan");
      out.push(...page);
      if (page.length < 500) break;
    }
    return out;
  }
  async statusCounts() {
    await this.ready();
    const out: Record<string, number> = {};
    // Read in pages: the API returns at most 1000 rows per request.
    for (let from = 0; from < 50000; from += 1000) {
      const { data, error } = await this.db().from("library_recipes").select("status,origin").order("id").range(from, from + 999);
      if (error) throw new Error(`library counts: ${error.message}`);
      const page = (data as { status: string; origin: string }[]) ?? [];
      for (const r of page) {
        out[r.status] = (out[r.status] ?? 0) + 1;
        if (r.origin === "ai") out[`ai:${r.status}`] = (out[`ai:${r.status}`] ?? 0) + 1;
      }
      if (page.length < 1000) break;
    }
    return out;
  }
  async insert(r: LibraryRecipe) {
    const { error } = await this.writer().from("library_recipes").insert(libraryToRow(r));
    if (!error) return "ok" as const;
    if (error.code === "23505") return "conflict" as const;
    throw new Error(`library insert: ${error.message}`);
  }
  async save(r: LibraryRecipe) {
    const row = libraryToRow({ ...r, updatedAt: new Date().toISOString() });
    delete row.created_at;
    const { error } = await this.writer().from("library_recipes").update(row).eq("id", r.id);
    if (error) throw new Error(`library save: ${error.message}`);
  }
  async claim(key: string, query: string, staleSeconds: number) {
    const { data, error } = await this.writer().rpc("claim_generation", { p_key: key, p_query: query, p_stale_seconds: staleSeconds });
    if (error) throw new Error(`library claim: ${error.message}`);
    return data === true;
  }
  async generation(key: string) {
    const { data, error } = await this.writer().from("ai_generations").select("status,recipe_id,error,started_at").eq("key", key).maybeSingle();
    if (error) throw new Error(`library generation: ${error.message}`);
    if (!data) return null;
    return { status: data.status, recipeId: data.recipe_id, error: data.error, startedAt: Date.parse(data.started_at) } as Generation;
  }
  async finish(key: string, g: { status: "done" | "failed"; recipeId?: string | null; error?: string | null }) {
    await this.writer().from("ai_generations").update({ status: g.status, recipe_id: g.recipeId ?? null, error: g.error ?? null, finished_at: new Date().toISOString() }).eq("key", key);
  }
  async storePhoto(name: string, bytes: Uint8Array, mime: string) {
    const storage = this.writer().storage.from(PHOTO_BUCKET);
    const { error } = await storage.upload(name, bytes, { contentType: mime, upsert: true, cacheControl: "31536000" });
    if (error) {
      console.error(`library photo: could not store ${name}: ${error.message}`);
      return null;
    }
    return { url: storage.getPublicUrl(name).data.publicUrl, path: name };
  }
  async removePhoto(path: string) {
    await this.writer().storage.from(PHOTO_BUCKET).remove([path]);
  }
}

/* ------------------------------------------------------------------ local */

interface LocalState {
  recipes: Map<string, LibraryRecipe>;
  generations: Map<string, Generation>;
}

export const localDataDir = () => process.env.LIBRARY_LOCAL_DIR || join(process.cwd(), ".data");

class LocalBackend implements LibraryBackend {
  kind = "local" as const;
  private file = join(localDataDir(), "library.json");
  private state: LocalState;

  constructor() {
    const recipes = new Map<string, LibraryRecipe>((seed as unknown as LibraryRecipe[]).map((r) => [r.id, r]));
    try {
      if (existsSync(this.file)) for (const r of JSON.parse(readFileSync(this.file, "utf8")) as LibraryRecipe[]) recipes.set(r.id, r);
    } catch (e) {
      console.error("library: could not read local changes", (e as Error).message);
    }
    this.state = { recipes, generations: new Map() };
  }

  /** Only what differs from the bundled seed is written to disk. */
  private persist() {
    const base = new Map((seed as unknown as LibraryRecipe[]).map((r) => [r.id, r]));
    const changed = [...this.state.recipes.values()].filter((r) => JSON.stringify(base.get(r.id)) !== JSON.stringify(r));
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(`${this.file}.tmp`, JSON.stringify(changed));
      renameSync(`${this.file}.tmp`, this.file);
    } catch (e) {
      console.error("library: changes are kept in memory only (disk is not writable)", (e as Error).message);
    }
  }
  private all() {
    return [...this.state.recipes.values()];
  }

  async candidates(key: string, tokens: string[], limit: number) {
    // Same idea as the SQL shortlist: same key, a shared word, or anything the matcher accepts.
    const q = { norm: "", tokens, key };
    return this.all()
      .filter(isVisible)
      .filter((r) => {
        const s = searchFields(r.name, r.altNames);
        return s.searchKeys.includes(key) || s.searchTokens.some((t) => tokens.includes(t)) || matchOne(q, r) !== null;
      })
      .slice(0, Math.max(limit, 200));
  }
  async sameKeys(keys: string[]) {
    return this.all().filter((r) => searchFields(r.name, r.altNames).searchKeys.some((k) => keys.includes(k)));
  }
  async get(id: string) {
    return this.state.recipes.get(id) ?? null;
  }
  async getMany(ids: string[]) {
    return ids.map((id) => this.state.recipes.get(id)).filter((r): r is LibraryRecipe => !!r);
  }
  async list(q: ListQuery) {
    const text = q.text ? nameKeys(q.text).norm : "";
    const items = this.all()
      .filter((r) => {
        if (q.publicOnly) {
          if (q.status === "pending_review" ? !(r.status === "pending_review" && r.origin === "ai") : r.status !== "published") return false;
        } else if (q.status && q.status !== "all" && r.status !== q.status) return false;
        if (q.region && r.region !== q.region) return false;
        if (q.state && r.state !== q.state) return false;
        if (q.diet && r.diet !== q.diet) return false;
        if (q.origin && r.origin !== q.origin) return false;
        if (q.course && !r.courses.includes(q.course)) return false;
        if (q.tag && !r.tags.includes(q.tag)) return false;
        if (text && !nameKeys(r.name).norm.includes(text)) return false;
        return true;
      })
      .sort((a, b) => (q.publicOnly ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name)));
    const offset = q.offset ?? 0;
    return { items: items.slice(offset, offset + Math.min(q.limit ?? 60, 300)), total: items.length };
  }
  async published() {
    return this.all().filter((r) => r.status === "published");
  }
  async statusCounts() {
    const out: Record<string, number> = {};
    for (const r of this.all()) {
      out[r.status] = (out[r.status] ?? 0) + 1;
      if (r.origin === "ai") out[`ai:${r.status}`] = (out[`ai:${r.status}`] ?? 0) + 1;
    }
    return out;
  }
  async insert(r: LibraryRecipe) {
    if (this.state.recipes.has(r.id)) return "conflict" as const;
    this.state.recipes.set(r.id, r);
    this.persist();
    return "ok" as const;
  }
  async save(r: LibraryRecipe) {
    this.state.recipes.set(r.id, { ...r, updatedAt: new Date().toISOString() });
    this.persist();
  }
  async claim(key: string, _query: string, staleSeconds: number) {
    const g = this.state.generations.get(key);
    if (g && g.status === "running" && Date.now() - g.startedAt < staleSeconds * 1000) return false;
    this.state.generations.set(key, { status: "running", recipeId: null, error: null, startedAt: Date.now() });
    return true;
  }
  async generation(key: string) {
    return this.state.generations.get(key) ?? null;
  }
  async finish(key: string, g: { status: "done" | "failed"; recipeId?: string | null; error?: string | null }) {
    const cur = this.state.generations.get(key);
    this.state.generations.set(key, { status: g.status, recipeId: g.recipeId ?? null, error: g.error ?? null, startedAt: cur?.startedAt ?? Date.now() });
  }
  async storePhoto(path: string, bytes: Uint8Array) {
    try {
      // One flat folder on disk: "studio/abc.jpg" is kept as "studio-abc.jpg".
      const name = path.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+/, "");
      const dir = join(localDataDir(), "photos");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, name), bytes);
      return { url: `/api/recipes/photo/${encodeURIComponent(name)}`, path: name };
    } catch (e) {
      console.error("library photo: could not store locally", (e as Error).message);
      return null;
    }
  }
  async removePhoto(path: string) {
    try {
      unlinkSync(join(localDataDir(), "photos", path));
    } catch {}
  }
}

/* ------------------------------------------------------------------ */

const holder = globalThis as unknown as { __skfLibrary?: LibraryBackend };

/** The one library backend for this server process. */
export function library(): LibraryBackend {
  if (!holder.__skfLibrary) holder.__skfLibrary = backendEnabled ? new SupabaseBackend() : new LocalBackend();
  return holder.__skfLibrary;
}
