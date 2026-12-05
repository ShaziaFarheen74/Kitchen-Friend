import { slug } from "@/lib/kitchen";
import type { BadgeKey, Idea, Recipe } from "@/lib/types";
import type { z } from "zod";
import type { IdeasOut } from "./schemas";

type OutIdea = z.infer<typeof IdeasOut>["ideas"][number];

export const newRecipeId = (name: string) => `ai-${slug(name)}-${Math.random().toString(36).slice(2, 8)}`;

/** Turn the model's idea into an app Idea: a summary recipe the recipe screen expands later. */
export function toIdea(o: OutIdea, servings: number): Idea {
  const recipe: Recipe = {
    id: newRecipeId(o.name),
    name: o.name,
    // No stock picture of another dish: the library photo is added later if the dish is in the library.
    photoKey: "",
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
