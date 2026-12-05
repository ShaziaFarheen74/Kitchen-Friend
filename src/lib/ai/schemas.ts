import { z } from "zod";
import { CATALOG_RECIPES } from "@/lib/data/recipes";
import { FIX_PROBLEMS } from "@/lib/data/content";
import { COURSES, REGIONS, TAGS } from "@/lib/library/types";

/*
 * Two kinds of schema live here:
 *  1. OUTPUT schemas, sent to the model as the JSON schema it must answer in. Kept simple
 *     (no min/max/length rules; enums for closed sets) so small local models cope.
 *  2. INPUT schemas, which validate what the browser sends to /api/ai/* before we build a
 *     prompt. These do use limits, to keep prompts small and stop abuse.
 */

const catalogIds = Object.keys(CATALOG_RECIPES) as [string, ...string[]];
const fixKeys = Object.keys(FIX_PROBLEMS) as [string, ...string[]];

/* ============================== OUTPUT ============================== */

const OutIngredient = z.object({
  name: z.string().describe("Ingredient name in plain Indian-English, e.g. 'Onion', 'Curd', 'Cumin seeds'"),
  qty: z.number().nullable().describe("Amount for the given number of servings; null for 'to taste'"),
  unit: z.string().describe("'', 'g', 'kg', 'cup', 'cups', 'tbsp', 'tsp', 'bowl', 'bunch', 'cloves', 'L'"),
});

export const IdeasOut = z.object({
  ideas: z
    .array(
      z.object({
        name: z.string().describe("The dish's usual name, e.g. 'Aloo Jeera', 'Egg Bhurji', 'Lemon Rice'"),
        badge: z.enum(["best", "noshop", "expiring", "quick", "leftover", "new"]),
        why: z.string().describe("One or two short sentences: why this fits what they have right now"),
        cuisine: z.string(),
        diet: z.enum(["veg", "nonveg", "egg"]),
        difficulty: z.enum(["Easy", "Medium", "Advanced"]),
        prepMin: z.number().int(),
        cookMin: z.number().int(),
        ingredients: z.array(OutIngredient).describe("Main ingredients (4 to 8), excluding salt, oil and water"),
      }),
    )
    .describe("Exactly three ideas, best first"),
});

const OutStep = z.object({
  text: z.string().describe("One clear action, max ~20 words"),
  timerSec: z.number().int().describe("Seconds to wait/cook in this step, or 0 if no timer"),
  uses: z.array(z.string()).describe("Ingredients used in this step as 'Name · qty', e.g. 'Onion · 1'"),
});
const OutNutrition = z.object({ kcal: z.number().int(), protein: z.number().int(), carbs: z.number().int(), fat: z.number().int() });

/** A whole recipe for a dish that is not in the library yet, written from researched references. */
export const DiscoverOut = z.object({
  isDish: z.boolean().describe("true only if this is a real, established food dish AND the references describe it. Otherwise false, and leave the other fields empty or zero"),
  name: z.string().describe("The dish's usual name in Title Case, spelling corrected"),
  altNames: z.array(z.string()).describe("Up to 5 other names or common spellings of this same dish. Empty if none"),
  region: z.enum(REGIONS).describe("Region of India the dish comes from; 'Other' for dishes from outside India or with no single region"),
  state: z.string().describe("Indian state the dish is from; for a dish from outside India, the country; '' if no single place"),
  cuisine: z.string().describe("e.g. 'Burmese', 'Punjabi', 'Indo-Chinese'"),
  courses: z.array(z.enum(COURSES)).describe("When it is eaten; at least one"),
  tags: z.array(z.enum(TAGS)).describe("Only tags that clearly apply. Use chicken/mutton/fish/seafood/pork/egg when the dish contains them; vegan only with no dairy, ghee or honey"),
  diet: z.enum(["veg", "nonveg", "egg"]),
  description: z.string().describe("One or two sentences: what the dish is and where it comes from"),
  difficulty: z.enum(["Easy", "Medium", "Advanced"]),
  prepMin: z.number().int(),
  cookMin: z.number().int(),
  servings: z.number().int().describe("Servings the quantities are for; use 4"),
  ingredients: z.array(
    z.object({
      name: z.string().describe("Ingredient name only, e.g. 'Onion', 'Coconut milk'"),
      qty: z.number().nullable().describe("Amount for the servings given; null for 'to taste'"),
      unit: z.string().describe("'', 'g', 'kg', 'ml', 'L', 'cup', 'cups', 'tbsp', 'tsp', 'pinch', 'bunch', 'cloves', 'inch', 'sprigs'"),
      note: z.string().describe("Preparation, e.g. 'finely chopped'; '' if none"),
    }),
  ),
  equipment: z.array(z.string()),
  steps: z.array(OutStep).describe("4 to 10 steps"),
  tips: z.array(z.string()).describe("Two or three practical tips"),
  nutrition: OutNutrition.describe("Per serving, estimated"),
  photoQuery: z.string().describe("The name most likely to find a photo of this exact dish, usually its common name"),
});

export const SwapsOut = z.object({
  intro: z.string(),
  swaps: z.array(
    z.object({
      name: z.string(),
      use: z.string().describe("Exact amount to use, e.g. '2 tbsp soaked cashews, blended, for every ¼ cup cream'"),
      effect: z.string().describe("How it changes taste or texture"),
      warning: z.string().describe("A caution or tip; 'None. It's a great swap.' if none"),
      closest: z.boolean().describe("true for exactly one: the closest match"),
    }),
  ),
  alternatives: z.array(z.enum(catalogIds)).describe("Up to two kitchen-tested dishes that skip the missing ingredient"),
});

export const FixOut = z.object({
  message: z.string(),
  steps: z.array(z.object({ title: z.string(), detail: z.string() })),
  startOverWhen: z.string().describe("When the dish can't or shouldn't be saved; empty string if not relevant"),
});

export const SnapOut = z.object({
  items: z.array(
    z.object({
      name: z.string().describe("Ingredient name, e.g. 'Tomatoes', 'Curd', 'Green chillies'"),
      confidence: z.number().int().describe("0-100: how sure you are"),
      cat: z.enum(["veg", "grains", "dairy", "spices", "meat", "left"]),
    }),
  ),
  note: z.string().describe("One short line about the photo, e.g. a freshness warning; empty if none"),
});

export const ParseOut = z.object({
  items: z.array(z.object({ name: z.string(), qty: z.number().nullable(), unit: z.string() })),
});

export const ChatOut = z.object({
  reply: z.string().describe("Shazia's reply, 1-4 short sentences"),
  understood: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .describe("Only when the user described their kitchen: Ingredients, Shopping, Time, Serves. Otherwise empty"),
  ideas: z.array(IdeasOut.shape.ideas.element).describe("0-3 dish suggestions when suggesting dishes, else empty"),
  action: z.object({
    type: z.enum(["none", "fix", "swap", "ideas", "add_pantry"]),
    label: z.string().describe("Button text in Title Case, e.g. 'Open Fix My Dish'"),
    fixProblem: z.enum([...fixKeys, "none"]),
    dish: z.string(),
    missing: z.string(),
    items: z.array(z.string()).describe("For add_pantry: ingredient names to add"),
  }),
  remember: z.array(z.string()).describe("Short context chips to remember, e.g. 'no onions', '15 min', 'potatoes'"),
});

/* ============================== INPUT ============================== */

const str = (max: number) => z.string().trim().max(max);

export const PantryIn = z
  .array(z.object({ name: str(60), qty: z.number().nullable().optional(), unit: str(20).optional(), soon: z.boolean().optional(), cat: str(20).optional() }))
  .max(80);

export const PrefsIn = z
  .object({
    diet: str(30), cuisines: z.array(str(30)).max(12), allergies: z.array(str(30)).max(12), spice: z.number().int().min(0).max(4),
    skill: str(30), household: z.number().int().min(1).max(20), ptime: str(20), equipment: z.array(str(30)).max(12),
  })
  .partial();

export const IdeasIn = z.object({
  mode: z.enum(["pantry", "quick", "expiring", "surprise", "leftover"]),
  pantry: PantryIn,
  prefs: PrefsIn,
  timeMin: z.number().int().min(5).max(240).nullable(),
  refine: z.array(str(40)).max(8).default([]),
  exclude: z.array(str(80)).max(30).default([]),
  leftover: str(40).nullable().default(null),
});

export const RecipeIn = z.object({
  recipe: z.object({
    id: str(80), name: str(80), cuisine: str(40), diet: z.enum(["veg", "nonveg", "egg"]), difficulty: z.enum(["Easy", "Medium", "Advanced"]),
    prepMin: z.number(), cookMin: z.number(), servings: z.number().int().min(1).max(20), photoKey: str(30), why: str(400),
    ingredients: z.array(z.object({ name: str(60), qty: z.number().nullable(), unit: str(20) })).max(25),
  }),
  pantry: PantryIn,
  prefs: PrefsIn,
});

export const DiscoverIn = z.object({ q: str(80).min(2) });

export const SwapsIn = z.object({ dish: str(80), missing: str(60), pantry: PantryIn, prefs: PrefsIn });

export const FixIn = z.object({
  problem: z.enum(fixKeys),
  dishType: str(40).nullable(),
  severity: str(20).nullable(),
  dishName: str(80).nullable().default(null),
  stepText: str(300).nullable().default(null),
});

export const SnapIn = z.object({
  image: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp|gif);base64,/),
});

export const ParseIn = z.object({ text: str(500) });

export const ChatIn = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: str(2000) }))
    .min(1)
    .max(30),
  image: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp|gif);base64,/).nullable().default(null),
  pantry: PantryIn,
  prefs: PrefsIn,
  remember: z.array(str(40)).max(12).default([]),
});

export const CookAskIn = z.object({
  question: str(300),
  recipeName: str(80),
  stepText: str(300),
  stepNumber: z.number().int(),
  totalSteps: z.number().int(),
});
