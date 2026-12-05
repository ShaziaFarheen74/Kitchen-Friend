import { PHOTOS } from "@/lib/data/photos";
import { slug } from "@/lib/kitchen";
import type { BadgeKey, Idea, Recipe } from "@/lib/types";
import type { z } from "zod";
import type { IdeasOut } from "./schemas";

type OutIdea = z.infer<typeof IdeasOut>["ideas"][number];

/** Dish-name patterns → built-in photo, most specific first. */
const PHOTO_RULES: [RegExp, string][] = [
  [/biryani/, "biryani"],
  [/dosa|idli|uttapam|appam/, "dosa"],
  [/pulao|pilaf|fried rice/, "pulao"],
  [/khichdi|porridge|upma|poha|daliya/, "steelbowl"],
  [/rice/, "platesrice"],
  [/\bdal\b|sambar|rasam|soup|kadhi|raita/, "dals"],
  [/palak|saag|spinach|methi/, "vegbowl"],
  [/noodle|manchurian|chow ?mein|hakka|schezwan/, "spread"],
  [/paratha|roti|naan|chaat|thepla|kulcha|puri/, "southmeal"],
  [/roll|wrap|frankie|sandwich|toast/, "chickenplate"],
  [/kebab|kabab|patty|patties|grill|tandoori/, "grill"],
  [/samosa|pakora|pakoda|cutlet|tikki|vada|bhaji|fritter|bonda|fry|fried|65/, "samosa"],
  [/tikka|makhani|butter/, "tikka"],
  [/chicken|mutton|lamb|keema|karahi|kadai|fish|prawn|gosht/, "karahi"],
  [/paneer|korma|kurma|gravy|curry|masala|sabzi|sabji|aloo|bhurji|egg|bharta/, "curry"],
];

/** Closest built-in photo for a dish name. The default picture when a recipe has no photograph of its own. */
export function guessPhotoKey(name: string): string {
  const n = name.toLowerCase();
  const hit = PHOTO_RULES.find(([re]) => re.test(n))?.[1];
  return hit && hit in PHOTOS ? hit : "stove";
}

export const newRecipeId = (name: string) => `ai-${slug(name)}-${Math.random().toString(36).slice(2, 8)}`;

/** Turn the model's idea into an app Idea: a summary recipe the recipe screen expands later. */
export function toIdea(o: OutIdea, servings: number): Idea {
  const recipe: Recipe = {
    id: newRecipeId(o.name),
    name: o.name,
    photoKey: guessPhotoKey(o.name),
    image: null,
    cuisine: o.cuisine,
    diet: o.diet,
    prepMin: Math.max(0, Math.round(o.prepMin)),
    cookMin: Math.max(0, Math.round(o.cookMin)),
    difficulty: o.difficulty,
    servings,
    ingredients: o.ingredients.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit })),
    equipment: [],
    tips: [],
    why: o.why,
    steps: [],
    nutrition: null,
    source: "ai",
    complete: false,
  };
  return { recipe, badge: o.badge as BadgeKey, why: o.why };
}
