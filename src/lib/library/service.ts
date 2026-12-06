import "server-only";
import { library, type LibraryBackend } from "./backend";
import { toCard } from "./convert";
import { likelySameDish, nameKeys, normName, searchNames, type MatchKind } from "./match";
import { checkRecipe, inputToLibrary, searchFields, slugify, type RecipeInput } from "./schema";
import { COURSE_LABEL, REGIONS, TAG_LABEL, isVisible, type Facets, type LibraryCard, type LibraryFilter, type LibraryImage, type LibraryRecipe } from "./types";
import type { LibraryStatus } from "@/lib/types";

/*
 * Everything the app does with the recipe library. Nothing in this file calls an AI model or
 * an outside search service: it is the "database first" half of the app.
 */

/* ------------------------------------------------------------------ published snapshot */

// Browse counts and pantry matching read every published recipe. That list changes rarely,
// so it is kept for a short while. Search and recipe pages always read the database directly.
const SNAPSHOT_MS = 60_000;
const cache = globalThis as unknown as { __skfSnapshot?: { at: number; items: LibraryRecipe[]; backend: LibraryBackend } };

export async function publishedRecipes(): Promise<LibraryRecipe[]> {
  const db = library();
  const hit = cache.__skfSnapshot;
  if (hit && hit.backend === db && (db.kind === "local" || Date.now() - hit.at < SNAPSHOT_MS) && hit.at > 0) return hit.items;
  const items = await db.published();
  cache.__skfSnapshot = { at: Date.now(), items, backend: db };
  return items;
}
const changed = () => {
  cache.__skfSnapshot = undefined;
};

/* ------------------------------------------------------------------ search */

export interface SearchHit {
  recipe: LibraryCard;
  kind: MatchKind;
  score: number;
  /** The name or alternative name that matched. */
  matched: string;
}
export interface CollectionHit {
  type: "region" | "state" | "course" | "tag";
  value: string;
  label: string;
  count: number;
}
export interface SearchResponse {
  query: string;
  /** one = a single confident recipe; many = several recipes fit; none = not in the library. */
  outcome: "one" | "many" | "none";
  matches: SearchHit[];
  collections: CollectionHit[];
}

/** Dish-name search against the library. Reads the database only. */
export async function searchLibrary(query: string, limit = 12): Promise<SearchResponse> {
  const q = query.trim().slice(0, 80);
  const keys = nameKeys(q, true);
  if (keys.key.length < 2) return { query: q, outcome: "none", matches: [], collections: [] };
  const [candidates, collections] = await Promise.all([library().candidates(keys.key, keys.tokens, 80), collectionsFor(q)]);
  const found = searchNames(q, candidates.filter(isVisible), limit);
  // Among equal scores, a published recipe comes before one still waiting for review.
  const matches = found.matches
    .map((m, i) => ({ m, i }))
    .sort((a, b) => b.m.score - a.m.score || Number(b.m.item.status === "published") - Number(a.m.item.status === "published") || a.i - b.i)
    .map(({ m }) => ({ recipe: toCard(m.item), kind: m.kind, score: Math.round(m.score * 100) / 100, matched: m.matched }));
  return { query: q, outcome: found.outcome, matches, collections };
}

/**
 * The library recipe that IS this dish (same name once spelling and transliteration are
 * ignored), if there is one. This is the check that stops AI being called for a dish we have.
 */
export async function findSameDish(name: string): Promise<LibraryRecipe | null> {
  const keys = nameKeys(name, true);
  if (keys.key.length < 2) return null;
  const candidates = (await library().candidates(keys.key, keys.tokens, 60)).filter(isVisible);
  const found = searchNames(name, candidates, 5);
  const top = found.matches[0];
  if (!top || (top.kind !== "exact" && top.kind !== "variant")) return null;
  const full = found.matches.filter((m) => m.kind === "exact" || m.kind === "variant");
  return (full.find((m) => m.item.status === "published") ?? top).item;
}

/** A search for "Kerala" or "breakfast" is a request to browse, not a dish name. */
async function collectionsFor(query: string): Promise<CollectionHit[]> {
  const n = normName(query).replace(/\b(recipes?|dishes|food|indian|cuisine|items)\b/g, "").replace(/\s+/g, " ").trim();
  if (!n) return [];
  const f = await facets();
  const out: CollectionHit[] = [];
  for (const r of f.regions) {
    const names = [normName(r.region), `${normName(r.region)} india`, normName(r.region).replace(" ", "")];
    if (names.includes(n) || names.includes(n.replace(/ern$/, ""))) out.push({ type: "region", value: r.region, label: `${r.region} India`, count: r.count });
    for (const s of r.states) if (normName(s.state) === n) out.push({ type: "state", value: s.state, label: s.state, count: s.count });
  }
  for (const c of f.courses) if ([c.key, normName(COURSE_LABEL[c.key] ?? c.key), `${c.key}s`].includes(n)) out.push({ type: "course", value: c.key, label: COURSE_LABEL[c.key] ?? c.key, count: c.count });
  for (const t of f.tags) if ([normName(t.key), normName(TAG_LABEL[t.key] ?? t.key)].includes(n)) out.push({ type: "tag", value: t.key, label: TAG_LABEL[t.key] ?? t.key, count: t.count });
  return out;
}

/* ------------------------------------------------------------------ browse */

export async function facets(): Promise<Facets> {
  const [items, counts] = await Promise.all([publishedRecipes(), library().statusCounts()]);
  const tally = (keys: string[]) => {
    const m = new Map<string, number>();
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  };
  const regions = REGIONS.map((region) => {
    const inRegion = items.filter((r) => r.region === region);
    return { region: region as string, count: inRegion.length, states: tally(inRegion.map((r) => r.state).filter(Boolean)).map((s) => ({ state: s.key, count: s.count })) };
  }).filter((r) => r.count > 0);
  return {
    total: items.length,
    regions,
    courses: tally(items.flatMap((r) => r.courses)),
    tags: tally(items.flatMap((r) => r.tags)),
    diets: tally(items.map((r) => r.diet)),
    aiDiscovered: (counts["ai:published"] ?? 0) + (counts["ai:pending_review"] ?? 0),
    awaitingReview: counts["ai:pending_review"] ?? 0,
  };
}

/** Public browse list: published recipes, or AI discoveries awaiting review when asked for. */
/** Meals the home screen offers as tabs, and the library courses each one shows. */
export const MEALS = { breakfast: ["breakfast"], lunch: ["lunch"], dinner: ["dinner"], snacks: ["snack", "starter"], desserts: ["dessert"] } as const;
export type Meal = keyof typeof MEALS;

/**
 * Dishes for one meal (breakfast, lunch, dinner, snacks or desserts): everyday home dishes with a
 * photograph first, then quicker ones. Only that meal's dishes.
 */
export async function mealDishes(meal: Meal, opts: { vegOnly?: boolean; noMeat?: boolean; limit?: number } = {}): Promise<{ items: LibraryCard[]; total: number }> {
  const courses: readonly string[] = MEALS[meal];
  const all = (await publishedRecipes()).filter(
    (r) => r.status === "published" && r.courses.some((c) => courses.includes(c)) && (!opts.vegOnly || r.diet === "veg") && (!opts.noMeat || r.diet !== "nonveg"),
  );
  const rank = (r: LibraryRecipe) => (r.image ? 0 : 100) + (r.tags.includes("everyday") ? 0 : 30) + Math.max(0, r.courses.indexOf(courses[0])) * 45 + Math.min(r.prepMin + r.cookMin, 240) / 8;
  const sorted = all.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return { items: sorted.slice(0, opts.limit ?? 12).map(toCard), total: all.length };
}

export const PLAN_MEALS = ["breakfast", "lunch", "dinner", "snacks"] as const;
export type PlanMeal = (typeof PLAN_MEALS)[number];

/**
 * A week (or fewer days) of meals from the library, no AI. No dish twice in the plan, everyday
 * dishes with a photo first, quick breakfasts, and lunch and dinner from different parts of India
 * on the same day. `seed` gives a different plan each time it changes; `spares` are extra dishes
 * per meal so one slot can be swapped on the device.
 */
export async function mealPlan(opts: { days: number; meals: PlanMeal[]; vegOnly?: boolean; noMeat?: boolean; seed: number }) {
  const all = (await publishedRecipes()).filter(
    (r) => r.status === "published" && (!opts.vegOnly || r.diet === "veg") && (!opts.noMeat || r.diet !== "nonveg"),
  );
  // A small seeded random number generator, so the same seed gives the same plan.
  let x = (opts.seed >>> 0) || 1;
  const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
  const used = new Set<string>();
  const pools = new Map<PlanMeal, LibraryRecipe[]>();
  for (const meal of opts.meals) {
    const courses: readonly string[] = MEALS[meal];
    const fit = all.filter((r) => r.courses.some((c) => courses.includes(c)) && (meal !== "breakfast" || r.prepMin + r.cookMin <= 60));
    const score = (r: LibraryRecipe) => (r.image ? 0 : 1.2) + (r.tags.includes("everyday") ? 0 : 0.6) + rnd() * 1.5;
    const scored = fit.map((r) => [score(r), r] as const).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
    pools.set(meal, scored);
  }
  const days: { day: number; meals: Partial<Record<PlanMeal, LibraryCard>> }[] = [];
  for (let d = 0; d < opts.days; d++) {
    const today: Partial<Record<PlanMeal, LibraryCard>> = {};
    const regions = new Set<string>();
    for (const meal of opts.meals) {
      const pool = pools.get(meal) ?? [];
      const pick = pool.find((r) => !used.has(r.id) && (meal === "breakfast" || meal === "snacks" || !regions.has(r.region)))
        ?? pool.find((r) => !used.has(r.id));
      if (!pick) continue;
      used.add(pick.id);
      regions.add(pick.region);
      today[meal] = toCard(pick);
    }
    days.push({ day: d, meals: today });
  }
  const spares: Partial<Record<PlanMeal, LibraryCard[]>> = {};
  for (const meal of opts.meals) spares[meal] = (pools.get(meal) ?? []).filter((r) => !used.has(r.id)).slice(0, 8).map(toCard);
  return { days, spares };
}

export async function listPublic(filter: LibraryFilter): Promise<{ items: LibraryCard[]; total: number }> {
  const { items, total } = await library().list({ ...filter, text: undefined, publicOnly: true, status: filter.status === "pending_review" ? "pending_review" : undefined });
  return { items: items.map(toCard), total };
}

/** A recipe the public may open: published, or an AI discovery awaiting review. */
export async function getPublic(id: string): Promise<LibraryRecipe | null> {
  const r = await library().get(id);
  return r && isVisible(r) ? r : null;
}

export async function getManyPublic(ids: string[]): Promise<LibraryRecipe[]> {
  return (await library().getMany(ids)).filter(isVisible);
}

/* ------------------------------------------------------------------ Recipe Studio (admin) */

export class StudioError extends Error {
  constructor(message: string, public status = 400, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export async function listAll(filter: LibraryFilter): Promise<{ items: LibraryRecipe[]; total: number; counts: Record<string, number> }> {
  const [list, counts] = await Promise.all([library().list({ ...filter, publicOnly: false }), library().statusCounts()]);
  return { ...list, counts };
}

export const getAny = (id: string) => library().get(id);

/** Recipes that look like the same dish as this one, in any status. */
export async function duplicatesOf(r: { id?: string; name: string; altNames: string[] }): Promise<LibraryRecipe[]> {
  const fields = searchFields(r.name, r.altNames);
  const keys = nameKeys(r.name);
  const [same, near] = await Promise.all([library().sameKeys(fields.searchKeys), library().candidates(keys.key, keys.tokens, 60)]);
  const seen = new Map<string, LibraryRecipe>();
  for (const c of [...same, ...near]) {
    if (c.id === r.id || seen.has(c.id)) continue;
    if (same.includes(c) || likelySameDish({ id: r.id ?? "", name: r.name, altNames: r.altNames }, c)) seen.set(c.id, c);
  }
  return [...seen.values()];
}

/** A free id for a new recipe: the slug of its name, with a number added if that is taken. */
async function insertWithFreeId(r: LibraryRecipe): Promise<LibraryRecipe> {
  const base = r.id;
  for (let n = 1; n <= 30; n++) {
    const candidate = { ...r, id: n === 1 ? base : `${base}-${n}` };
    if ((await library().insert(candidate)) === "ok") {
      changed();
      return candidate;
    }
  }
  throw new StudioError("Could not find a free id for this recipe. Give it a different name.", 409);
}

export interface SaveOptions {
  by: string | null;
  status: LibraryStatus;
  /** Save even when a likely duplicate exists. */
  allowDuplicate?: boolean;
}

/** Add a recipe by hand (Recipe Studio). Searchable immediately when its status is published. */
export async function createRecipe(raw: unknown, opts: SaveOptions): Promise<LibraryRecipe> {
  const checked = checkRecipe(raw);
  if (!checked.ok) throw new StudioError("Please fix the highlighted problems.", 400, { problems: checked.problems });
  const record = inputToLibrary(checked.recipe, { origin: "curated", status: opts.status, createdBy: opts.by });
  if (!record.id) throw new StudioError("The name needs at least one letter or number.", 400);
  if (!opts.allowDuplicate) {
    const dups = await duplicatesOf(record);
    if (dups.length) throw new StudioError(`This looks like the same dish as “${dups[0].name}”.`, 409, { duplicates: dups.map(toCard) });
  }
  return insertWithFreeId(record);
}

/** Edit a recipe's content. Photo, provenance and review fields are kept as they are. */
export async function updateRecipe(id: string, raw: unknown, opts: { by: string | null; allowDuplicate?: boolean }): Promise<LibraryRecipe> {
  const current = await library().get(id);
  if (!current) throw new StudioError("That recipe no longer exists.", 404);
  const checked = checkRecipe(raw);
  if (!checked.ok) throw new StudioError("Please fix the highlighted problems.", 400, { problems: checked.problems });
  const edited = inputToLibrary(checked.recipe, { id, origin: current.origin, status: current.status });
  const next: LibraryRecipe = {
    ...current,
    ...edited,
    id,
    image: current.image,
    origin: current.origin,
    status: current.status,
    requestedQuery: current.requestedQuery,
    aiModel: current.aiModel,
    reviewNote: current.reviewNote,
    createdBy: current.createdBy,
    reviewedBy: current.reviewedBy,
    reviewedAt: current.reviewedAt,
    createdAt: current.createdAt,
  };
  if (!opts.allowDuplicate) {
    const dups = await duplicatesOf(next);
    if (dups.length) throw new StudioError(`This now looks like the same dish as “${dups[0].name}”.`, 409, { duplicates: dups.map(toCard) });
  }
  await library().save(next);
  changed();
  return (await library().get(id)) ?? next;
}

const TRANSITIONS: Record<string, LibraryStatus[]> = {
  approve: ["pending_review"],
  reject: ["pending_review"],
  publish: ["draft", "unpublished", "rejected"],
  unpublish: ["published"],
};
const RESULT: Record<string, LibraryStatus> = { approve: "published", reject: "rejected", publish: "published", unpublish: "unpublished" };

/** Approve or reject an AI discovery, or publish / unpublish any recipe. */
export async function reviewRecipe(id: string, action: "approve" | "reject" | "publish" | "unpublish", opts: { by: string | null; note?: string | null }): Promise<LibraryRecipe> {
  const current = await library().get(id);
  if (!current) throw new StudioError("That recipe no longer exists.", 404);
  if (!TRANSITIONS[action].includes(current.status)) throw new StudioError(`A recipe that is ${current.status.replace("_", " ")} cannot be ${action === "approve" ? "approved" : action === "reject" ? "rejected" : action + "ed"}.`, 409);
  if (RESULT[action] === "published") {
    const clash = (await duplicatesOf(current)).find((d) => d.status === "published");
    if (clash) throw new StudioError(`“${clash.name}” is already published and looks like the same dish. Edit or unpublish one of them first.`, 409, { duplicates: [toCard(clash)] });
  }
  const next: LibraryRecipe = { ...current, status: RESULT[action], reviewedBy: opts.by, reviewedAt: new Date().toISOString(), reviewNote: opts.note?.trim() ? opts.note.trim().slice(0, 500) : current.reviewNote };
  await library().save(next);
  changed();
  return next;
}

export interface ImportReport {
  total: number;
  imported: { id: string; name: string }[];
  duplicates: { name: string; existing: string }[];
  invalid: { name: string; problems: string[] }[];
}

/** Bulk import in the seed-file format. dryRun checks everything and writes nothing. */
export async function importRecipes(list: unknown[], opts: SaveOptions & { dryRun: boolean }): Promise<ImportReport> {
  const report: ImportReport = { total: list.length, imported: [], duplicates: [], invalid: [] };
  const batch: LibraryRecipe[] = [];
  for (const raw of list.slice(0, 500)) {
    const name = String((raw as { name?: unknown })?.name ?? "(no name)").slice(0, 80);
    const checked = checkRecipe(raw);
    if (!checked.ok) {
      report.invalid.push({ name, problems: checked.problems });
      continue;
    }
    const record = inputToLibrary(checked.recipe, { origin: "curated", status: opts.status, createdBy: opts.by });
    const inBatch = batch.find((b) => likelySameDish(b, record));
    const existing = inBatch ?? (await duplicatesOf(record))[0];
    if (existing) {
      report.duplicates.push({ name, existing: existing.name });
      continue;
    }
    batch.push(record);
    if (opts.dryRun) report.imported.push({ id: record.id, name: record.name });
    else {
      const saved = await insertWithFreeId(record);
      report.imported.push({ id: saved.id, name: saved.name });
    }
  }
  return report;
}

/** Attach, replace or remove a recipe's photograph (with its attribution). */
export async function setPhoto(id: string, image: LibraryImage | null): Promise<LibraryRecipe> {
  const current = await library().get(id);
  if (!current) throw new StudioError("That recipe no longer exists.", 404);
  const old = current.image?.storagePath;
  if (old && old !== image?.storagePath) await library().removePhoto(old).catch(() => {});
  const next = { ...current, image };
  await library().save(next);
  changed();
  return next;
}

/** Save an AI discovery for review. Used only by the discovery flow. */
export async function saveDiscovery(input: RecipeInput, meta: { requestedQuery: string; aiModel: string; createdBy: string | null; image: LibraryImage | null }): Promise<LibraryRecipe> {
  const record = inputToLibrary(input, { id: slugify(input.name), origin: "ai", status: "pending_review", requestedQuery: meta.requestedQuery, aiModel: meta.aiModel, createdBy: meta.createdBy });
  return insertWithFreeId({ ...record, image: meta.image });
}
