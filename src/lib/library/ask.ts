import "server-only";
import { PANTRY_CATALOG } from "@/lib/data/content";
import { DEFAULT_PREFS, dietAllows, ingKey, titleCase } from "@/lib/kitchen";
import type { Idea, Prefs } from "@/lib/types";
import { toRecipe } from "./convert";
import { libraryIdeas } from "./ideas";
import { getPublic, publishedRecipes, searchLibrary } from "./service";
import type { LibraryRecipe } from "./types";

/*
 * "Ask Shazia", answered from the recipe library when it can be, with no AI:
 *   - "I have carrots, milk and ghee"           → dishes made from those
 *   - "how do I make dal makhani" / "poha"      → that recipe
 *   - "quick dinner in 20 minutes", "healthy breakfast" → dishes for that meal
 * Anything else (a salty dal, a swap, a follow-up question) goes to the AI.
 */

export interface LibraryAnswer {
  reply: string;
  understood: { label: string; value: string }[];
  ideas: Idea[];
  action: null;
  remember: string[];
  from: "library";
}

/* ------------------------------------------------------------------ ingredients in a sentence */

let vocab: { at: number; terms: { term: string; name: string }[] } | null = null;

/** Ingredient words the library knows, longest first ("green peas" before "peas"). */
async function ingredientTerms() {
  if (vocab && Date.now() - vocab.at < 10 * 60_000) return vocab.terms;
  const names = new Map<string, string>();
  const add = (raw: string) => {
    const clean = raw.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ").trim();
    if (clean.length < 3 || clean.split(" ").length > 3) return;
    if (!names.has(clean)) names.set(clean, titleCase(clean));
  };
  for (const c of PANTRY_CATALOG) add(c.name);
  for (const r of await publishedRecipes()) for (const i of r.ingredients) add(i.name);
  const terms = [...names].map(([term, name]) => ({ term, name })).sort((a, b) => b.term.length - a.term.length);
  vocab = { at: Date.now(), terms };
  return terms;
}

/** Words that look like food but are not what someone "has": meals, cooking words. */
const NOT_INGREDIENT = /^(breakfast|lunch|dinner|snack|snacks|dessert|curry|masala|gravy|recipe|dish|food|water|salt|oil)$/;

export async function ingredientsIn(text: string): Promise<string[]> {
  let t = ` ${text.toLowerCase().replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ")} `;
  const found: string[] = [];
  for (const { term, name } of await ingredientTerms()) {
    if (NOT_INGREDIENT.test(term)) continue;
    const plural = term.endsWith("s") ? term : `${term}(?:s|es)?`;
    const re = new RegExp(` ${plural.replace(/-/g, "\\-")} `);
    if (re.test(t)) {
      found.push(name);
      t = t.replace(re, " ");
    }
    if (found.length >= 12) break;
  }
  // "Potato" and "Potatoes" are one thing.
  const seen = new Set<string>();
  return found.filter((n) => {
    const k = ingKey(n);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/* ------------------------------------------------------------------ the three kinds of question */

const HAVE = /\b(i have|i've got|i got|have got|got some|there is|there's|left ?over|leftover|left in|in my (fridge|kitchen|pantry)|with|using|use up|only have|what can i (make|cook))\b/i;
const MAKE = /\b(?:recipe (?:for|of)|how (?:do i|to|can i|should i) (?:make|cook|prepare)|teach me|make|cook|prepare)\s+(?:a |an |some |the )?([a-z][a-z\s'-]{2,40}?)(?:\s+(?:at home|today|tonight|for \w+|please|recipe))?[?.!]*$/i;
const MEAL_WORDS: [RegExp, string, string][] = [
  [/\b(breakfast|morning)\b/i, "breakfast", "breakfast"],
  [/\blunch\b/i, "lunch", "lunch"],
  [/\b(dinner|supper|tonight)\b/i, "dinner", "dinner"],
  [/\b(snacks?|tea ?time|evening)\b/i, "snack", "a snack"],
  [/\b(desserts?|sweets?|mithai)\b/i, "dessert", "something sweet"],
];
/** A complaint or a question that needs a person-like answer, not a list of dishes. */
const NEEDS_AI = /\b(too (salty|spicy|sour|sweet|watery|thick|thin|oily)|burnt|burned|instead of|don'?t have|no \w+ for|substitute|swap|replace|why|is it safe|how long|calories|store|reheat|without)\b/i;

const idea = (r: LibraryRecipe, why: string, i: number): Idea => {
  const recipe = toRecipe(r);
  return { recipe: { ...recipe, why }, badge: i === 0 ? "best" : "new", why };
};

const list = (names: string[]) => (names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

export async function libraryAnswer(text: string, rawPrefs: Partial<Prefs>): Promise<LibraryAnswer | null> {
  const t = text.trim();
  if (!t || NEEDS_AI.test(t)) return null;
  const prefs = { ...DEFAULT_PREFS, ...rawPrefs };

  // 1. "I have …": dishes made from what they have.
  const items = await ingredientsIn(t);
  if (items.length >= 2 || (items.length === 1 && HAVE.test(t))) {
    const { ideas, close } = await libraryIdeas({
      mode: "pantry", pantry: items.map((name) => ({ name, qty: null, unit: "" })), prefs, timeMin: minutesIn(t), refine: [], exclude: [], leftover: null,
    });
    // Good enough when the library says so, or when every dish really uses what they have.
    const usesThem = ideas.length === 3 && ideas.every((x) => x.recipe.ingredients.some((g) => items.some((n) => ingKey(g.name) === ingKey(n))));
    if (!ideas.length || !(close || usesThem)) return null;
    return {
      reply: `With ${list(items.map((n) => n.toLowerCase()))}, here's what you can make. Tap a dish for the full recipe.`,
      understood: [{ label: "You have", value: items.join(", ") }],
      ideas, action: null, remember: items.slice(0, 10), from: "library",
    };
  }

  // 2. A dish by name: "how do I make poha", or just "poha".
  const asked = MAKE.exec(t)?.[1]?.trim() ?? (t.split(/\s+/).length <= 4 && !/[?]/.test(t) ? t : null);
  if (asked) {
    const found = await searchLibrary(asked, 3);
    const top = found.matches[0];
    if (top && (top.kind === "exact" || top.kind === "variant" || found.outcome === "one")) {
      const r = await getPublic(top.recipe.id);
      if (r) {
        return {
          reply: `Here's ${r.name}${r.state ? ` from ${r.state}` : ""}. Tap it for the ingredients and steps.`,
          understood: [], ideas: [idea(r, r.description, 0)], action: null, remember: [], from: "library",
        };
      }
    }
  }

  // 3. A meal: "quick dinner in 20 minutes", "healthy breakfast", "something sweet".
  const meal = MEAL_WORDS.find(([re]) => re.test(t));
  if (meal) {
    const [, course, label] = meal;
    const limit = minutesIn(t);
    const healthy = /\b(healthy|light|diet)\b/i.test(t);
    const vegOnly = /\bveg(etarian)?\b|\bno meat\b/i.test(t) && !/non[- ]?veg/i.test(t);
    const mins = (r: LibraryRecipe) => r.prepMin + r.cookMin;
    const all = (await publishedRecipes()).filter((r) => r.status === "published" && r.courses.includes(course) && dietAllows(vegOnly ? "Vegetarian" : prefs.diet, r.diet));
    // Within the time asked; if fewer than three are that quick, the quickest ones there are.
    let pool = limit ? all.filter((r) => mins(r) <= limit) : all;
    if (pool.length < 3) pool = [...all].sort((a, b) => mins(a) - mins(b)).slice(0, 6);
    if (pool.length < 3) return null;
    // Healthy ones first when asked; then everyday dishes with a photo; a different three each day.
    const day = Math.floor(Date.now() / 86_400_000);
    const rank = (r: LibraryRecipe) => (healthy && !r.tags.includes("healthy") ? 100 : 0) + (r.image ? 0 : 50) + (r.tags.includes("everyday") ? 0 : 20) + ((r.name.length * 31 + day * 17) % 40);
    const picks = pool.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
    const slowest = Math.max(...picks.map(mins));
    const timeNote = !limit ? "" : slowest <= limit ? `ready in ${limit} minutes or less` : `the quickest I have, about ${slowest} minutes`;
    const bits = [healthy && picks.every((r) => r.tags.includes("healthy")) ? "healthy" : "", timeNote].filter(Boolean).join(", ");
    return {
      reply: `Here are three ideas for ${label}${bits ? ` (${bits})` : ""}. Tap one for the full recipe, or tell me what you have and I'll match it.`,
      understood: [], ideas: picks.map((r, i) => idea(r, r.description, i)), action: null, remember: [], from: "library",
    };
  }
  return null;
}

function minutesIn(t: string): number | null {
  const m = /(\d{1,3})\s*(?:min|mins|minutes)\b/i.exec(t);
  if (m) return Math.max(5, Math.min(240, Number(m[1])));
  if (/\bhalf an hour\b/i.test(t)) return 30;
  if (/\b(an|one) hour\b/i.test(t)) return 60;
  if (/\b(quick|fast|hurry)\b/i.test(t)) return 30;
  return null;
}
