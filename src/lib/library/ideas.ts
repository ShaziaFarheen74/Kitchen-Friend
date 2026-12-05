import "server-only";
import { LEFTOVERS } from "@/lib/data/content";
import { DEFAULT_PREFS, dietAllows, ingKey, isStaple, pantryHas, newPantryItem } from "@/lib/kitchen";
import type { BadgeKey, Idea, IdeasMode, PantryItem, Prefs, Recipe } from "@/lib/types";
import { toRecipe } from "./convert";
import { findSameDish, publishedRecipes } from "./service";
import type { LibraryRecipe } from "./types";

/*
 * "What can I cook?" answered from the recipe library, with no AI: every published recipe is
 * scored against what the person has. The AI is asked only when the library has nothing close.
 */

type PantryLike = { name: string; qty?: number | null; unit?: string; soon?: boolean; cat?: string }[];

export interface IdeasInput {
  mode: IdeasMode;
  pantry: PantryLike;
  prefs: Partial<Prefs>;
  timeMin: number | null;
  refine: string[];
  exclude: string[];
  leftover: string | null;
}

/** Spices and basics an Indian kitchen keeps; not counted against a recipe when ranking. */
const BASICS = /\b(turmeric|haldi|cumin|jeera|mustard seeds?|rai|chilli powder|red chill(i|y|ies)|coriander powder|garam masala|hing|asafoetida|bay lea(f|ves)|cloves?|cardamom|cinnamon|peppercorns?|fenugreek|methi seeds|fennel|saunf|ajwain|carom|curry leaves|kasuri methi|amchur|chaat masala|ginger|garlic|green chill(i|y|ies)|ghee|coriander leaves|ginger-garlic paste|sesame seeds|nutmeg|mace|star anise|saffron|baking soda|vinegar|jaggery|tamarind|lemon juice)\b/i;

const toPantry = (list: PantryLike): Record<string, PantryItem> =>
  Object.fromEntries(list.map((i) => [i.name, { ...newPantryItem(i.name), ...i, qty: i.qty ?? null, unit: i.unit ?? "", soon: !!i.soon, cat: i.cat ?? "veg" }]));

/** In almost every Indian dish, so having them says little about whether a dish suits the kitchen. */
const AROMATICS = /\b(onions?|pyaa?z|shallots?|tomato(es)?|tamatar|spring onions?)\b/i;

interface Scored {
  r: LibraryRecipe;
  missing: string[];
  have: number;
  mains: number;
  /** How many of the person's main items (not onion, tomato or spices) the dish uses. */
  uses: number;
  usesSoon: boolean;
  minutes: number;
  score: number;
}

/**
 * How well a recipe fits the kitchen. What matters most, in order:
 *   1. it uses the person's main items (potatoes, paneer, chicken...), not just onion and tomato;
 *   2. they have the dish's own main ingredient (the first one listed) — an omelette without eggs
 *      is not "something you can cook";
 *   3. little else to buy, and it fits the time they have.
 */
function score(r: LibraryRecipe, pantry: Record<string, PantryItem>, heroes: PantryItem[], soonKeys: string[], input: IdeasInput, faster: boolean): Scored {
  const mains = r.ingredients.filter((i) => !isStaple(i.name) && !BASICS.test(i.name));
  const missing = mains.filter((i) => !pantryHas(pantry, i.name)).map((i) => i.name.toLowerCase());
  const have = mains.length - missing.length;
  const heroPantry = Object.fromEntries(heroes.map((h) => [h.name, h]));
  const uses = mains.filter((i) => pantryHas(heroPantry, i.name)).length;
  const star = mains.find((i) => !AROMATICS.test(i.name));
  const starMissing = !!star && !pantryHas(pantry, star.name);
  const usesSoon = r.ingredients.some((i) => soonKeys.includes(ingKey(i.name)));
  const minutes = r.prepMin + r.cookMin;

  let s = (mains.length ? have / mains.length : 0) * 100 - missing.length * 14 + Math.min(have, 5) * 6;
  s += Math.min(uses, 3) * 45;
  if (starMissing) s -= 60;
  if (heroes.length && uses === 0) s -= 40;
  if (input.timeMin && minutes > input.timeMin) s -= minutes <= input.timeMin * 1.5 ? 25 : 80;
  if (input.mode === "quick" || faster) s -= minutes * 0.8;
  if (input.mode === "expiring" && usesSoon) s += 50;
  if (r.tags.includes("everyday")) s += 6;
  if (input.refine.includes("Healthier") && r.tags.includes("healthy")) s += 25;
  return { r, missing, have, mains: mains.length, uses, usesSoon, minutes, score: s };
}

const kind = (r: LibraryRecipe) => r.name.toLowerCase().split(" ").pop() ?? "";

/**
 * The three library recipes that best fit the pantry.
 * `close` is true when they are good matches (little or nothing to buy), which is when the
 * caller should skip AI altogether.
 */
export async function libraryIdeas(input: IdeasInput): Promise<{ ideas: Idea[]; close: boolean }> {
  const prefs = { ...DEFAULT_PREFS, ...input.prefs };
  const pantry = toPantry(input.pantry);
  const soonKeys = input.pantry.filter((p) => p.soon).map((p) => ingKey(p.name));
  const excluded = new Set(input.exclude.map((e) => e.toLowerCase()));
  const vegOnly = input.refine.includes("Vegetarian");
  const faster = input.refine.includes("Faster");
  const avoid = prefs.allergies.map((a) => a.toLowerCase().trim()).filter((a) => a.length > 2);
  const leftover = input.mode === "leftover" && input.leftover ? LEFTOVERS.find((l) => l.key === input.leftover || l.name === input.leftover) : null;

  const pool = (await publishedRecipes()).filter((r) => {
    if (excluded.has(r.name.toLowerCase())) return false;
    if (!dietAllows(vegOnly ? "Vegetarian" : prefs.diet, r.diet)) return false;
    if (prefs.diet === "Vegan" && !r.tags.includes("vegan")) return false;
    if (avoid.some((a) => r.ingredients.some((i) => i.name.toLowerCase().includes(a.replace(/s$/, ""))))) return false;
    if (leftover) return leftover.recipes.includes(r.id);
    // Meal ideas, not drinks or sweets, unless that is all the recipe is tagged as.
    return r.courses.some((c) => c === "breakfast" || c === "lunch" || c === "dinner" || c === "snack");
  });

  // The person's main items: everything except onion, tomato, spices and staples.
  const heroes = Object.values(pantry).filter((p) => !AROMATICS.test(p.name) && !BASICS.test(p.name) && !isStaple(p.name));
  const ranked = pool
    .map((r) => score(r, pantry, heroes, soonKeys, input, faster))
    .map((s) => (input.mode === "surprise" ? { ...s, score: s.score + ((s.r.name.length * 7919 + new Date().getUTCDate() * 31) % 41) - 20 } : s))
    .sort((a, b) => b.score - a.score || a.r.name.localeCompare(b.r.name));

  // Three different kinds of dish where possible ("... Rice" three times is not three ideas).
  const picked: Scored[] = [];
  for (const s of ranked) {
    if (picked.length === 3) break;
    if (picked.some((p) => kind(p.r) === kind(s.r)) && ranked.length > 6) continue;
    picked.push(s);
  }
  for (const s of ranked) if (picked.length < 3 && !picked.includes(s)) picked.push(s);

  const ideas: Idea[] = picked.map((s, i) => {
    let badge: BadgeKey = i === 0 ? "best" : s.missing.length === 0 ? "noshop" : "new";
    if (input.mode === "expiring" && s.usesSoon) badge = "expiring";
    else if (input.mode === "quick" && i === 0) badge = "quick";
    else if (input.mode === "leftover") badge = "leftover";
    const recipe: Recipe = toRecipe(s.r);
    const why = s.missing.length === 0 ? `You have everything for this. ${s.r.description}` : s.missing.length <= 2 ? `You only need ${s.missing.join(" and ")}. ${s.r.description}` : s.r.description;
    return { recipe: { ...recipe, why }, badge, why };
  });

  // Good enough to answer without AI: at least two ideas use the person's main items (or, with
  // nothing but onion and tomato in the kitchen, at least two need little shopping), and all fit the time.
  const fits = (x: Scored) => x.mains >= 2 && x.missing.length <= 2 && x.have >= 2 && (!heroes.length || x.uses > 0);
  const close = picked.length === 3 && picked.filter(fits).length >= 2 && (!input.timeMin || picked.every((x) => x.minutes <= input.timeMin! * 1.5));
  return { ideas, close };
}

/**
 * Swap any AI-suggested dish that the library already has for the library's own recipe, so it
 * opens instantly and is never written a second time.
 */
export async function preferLibrary(ideas: Idea[]): Promise<Idea[]> {
  return Promise.all(
    ideas.map(async (idea) => {
      const known = await findSameDish(idea.recipe.name).catch(() => null);
      return known && known.status === "published" ? { ...idea, recipe: { ...toRecipe(known), why: idea.why } } : idea;
    }),
  );
}
