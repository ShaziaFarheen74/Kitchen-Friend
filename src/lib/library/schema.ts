import { z } from "zod";
import { COURSES, REGIONS, TAGS, type LibraryRecipe } from "./types";
import { nameKeys } from "./match";

/*
 * The recipe format accepted by Recipe Studio (manual entry and bulk import) and used by the
 * seed files in data/library. scripts/validate-library.mjs applies the same rules on the command line.
 */

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const IngredientIn = z.object({
  name: text(2, 60),
  qty: z.number().positive().max(5000).nullable(),
  unit: z.string().trim().max(12),
  note: text(2, 80).optional(),
});

export const StepIn = z.object({
  text: text(15, 420),
  timerSec: z.number().int().min(0).max(43200).default(0),
  uses: z.array(text(2, 60)).max(10).default([]),
});

export const RecipeInput = z.object({
  slug: z.string().trim().regex(SLUG).min(2).max(80).optional(),
  name: text(2, 80),
  altNames: z.array(text(2, 80)).max(10).default([]),
  region: z.enum(REGIONS),
  state: z.string().trim().max(40).default(""),
  cuisine: z.string().trim().max(40).default(""),
  courses: z.array(z.enum(COURSES)).min(1).max(5),
  tags: z.array(z.enum(TAGS)).max(12).default([]),
  diet: z.enum(["veg", "egg", "nonveg"]),
  description: z.string().trim().max(320).default(""),
  prepMin: z.number().int().min(0).max(1440),
  cookMin: z.number().int().min(0).max(720),
  servings: z.number().int().min(1).max(12),
  difficulty: z.enum(["Easy", "Medium", "Advanced"]),
  ingredients: z.array(IngredientIn).min(3).max(30),
  equipment: z.array(text(2, 40)).max(8).default([]),
  steps: z.array(StepIn).min(3).max(14),
  tips: z.array(text(5, 260)).max(5).default([]),
  nutrition: z.object({ kcal: z.number().int().min(0).max(1500), protein: z.number().int().min(0).max(120), carbs: z.number().int().min(0).max(250), fat: z.number().int().min(0).max(150) }).nullable().default(null),
  photoQuery: z.string().trim().max(80).default(""),
  sources: z.array(z.object({ title: text(2, 140), url: z.url().max(500).regex(/^https:\/\//) })).max(6).default([]),
});
export type RecipeInput = z.infer<typeof RecipeInput>;

const MEAT_TAGS = ["chicken", "mutton", "fish", "seafood", "pork"];
const MEAT_WORDS = /\b(chicken|mutton|lamb|fish|prawns?|pork|keema|crab|duck|beef)\b/i;
const DAIRY = /\b(milk|ghee|curd|yogh?urt|paneer|butter|cream|khoya|mawa|chhena|honey|buttermilk|cheese|malai|condensed)\b/i;
const NOT_DAIRY = /\b(coconut|almond|soy|peanut|cashew|oat)\s+(milk|cream|butter|curd)\b/i;

/** Rules that span fields: the diet, the tags and the ingredient list must agree. */
export function consistencyProblems(r: RecipeInput): string[] {
  const out: string[] = [];
  const names = r.ingredients.map((i) => i.name).join(" | ");
  if (r.tags.some((t) => MEAT_TAGS.includes(t)) && r.diet !== "nonveg") out.push("Diet must be non-veg when the recipe is tagged chicken, mutton, fish, seafood or pork.");
  if (r.diet === "veg" && (r.tags.includes("egg") || /\beggs?\b/i.test(names))) out.push("A vegetarian recipe cannot list egg.");
  if (r.diet !== "nonveg" && MEAT_WORDS.test(names)) out.push("A vegetarian or egg recipe cannot list meat or fish.");
  if (r.tags.includes("vegan")) {
    if (r.diet !== "veg") out.push("Vegan recipes must be vegetarian.");
    const dairy = r.ingredients.find((i) => DAIRY.test(i.name) && !NOT_DAIRY.test(i.name));
    if (dairy) out.push(`A vegan recipe cannot list ${dairy.name.toLowerCase()}.`);
  }
  return out;
}

export const slugify = (name: string) =>
  name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/g, "");

/** The search columns stored with every recipe, derived from its name and alternative names. */
export function searchFields(name: string, altNames: string[]) {
  const all = [name, ...altNames].map((n) => nameKeys(n));
  const keys = Array.from(new Set(all.map((k) => k.key).filter(Boolean)));
  const tokens = Array.from(new Set(all.flatMap((k) => k.tokens)));
  return { nameKey: all[0].key, searchKeys: keys, searchTokens: tokens, keysText: keys.join(" ") };
}

/** A validated input becomes a library record (no photo, not yet saved). */
export function inputToLibrary(
  input: RecipeInput,
  meta: { id?: string; origin: "curated" | "ai"; status: LibraryRecipe["status"]; createdBy?: string | null; requestedQuery?: string | null; aiModel?: string | null },
): LibraryRecipe {
  const now = new Date().toISOString();
  const altNames = Array.from(new Map(input.altNames.filter((a) => nameKeys(a).key !== nameKeys(input.name).key).map((a) => [nameKeys(a).key, a])).values());
  return {
    id: meta.id ?? input.slug ?? slugify(input.name),
    name: input.name,
    altNames,
    region: input.region,
    state: input.state,
    cuisine: input.cuisine || input.state || input.region,
    courses: Array.from(new Set(input.courses)),
    tags: Array.from(new Set(input.tags)),
    diet: input.diet,
    description: input.description,
    prepMin: input.prepMin,
    cookMin: input.cookMin,
    servings: input.servings,
    difficulty: input.difficulty,
    ingredients: input.ingredients.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit, ...(i.note ? { note: i.note } : {}) })),
    equipment: input.equipment,
    steps: input.steps.map((s) => ({ text: s.text, timerSec: s.timerSec, uses: s.uses })),
    tips: input.tips,
    nutrition: input.nutrition,
    sources: input.sources,
    photoQuery: input.photoQuery || input.name,
    image: null,
    origin: meta.origin,
    status: meta.status,
    requestedQuery: meta.requestedQuery ?? null,
    aiModel: meta.aiModel ?? null,
    reviewNote: null,
    createdBy: meta.createdBy ?? null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** Human-readable problems for one recipe: schema errors first, then cross-field rules. */
export function checkRecipe(raw: unknown): { ok: true; recipe: RecipeInput } | { ok: false; problems: string[] } {
  const parsed = RecipeInput.safeParse(raw);
  if (!parsed.success) return { ok: false, problems: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".") || "recipe"}: ${i.message}`) };
  const problems = consistencyProblems(parsed.data);
  return problems.length ? { ok: false, problems } : { ok: true, recipe: parsed.data };
}
