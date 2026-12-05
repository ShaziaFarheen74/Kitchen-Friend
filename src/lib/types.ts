// Core domain types shared by the UI, the data layer and the AI routes.

export type Diet = "veg" | "nonveg" | "egg";
export type Difficulty = "Easy" | "Medium" | "Advanced";

export interface Ingredient {
  name: string;
  /** Quantity for `servings` people. null = "to taste" / no quantity. */
  qty: number | null;
  unit: string;
  /** Preparation note, e.g. "soaked overnight", "finely chopped". */
  note?: string;
}

export interface Step {
  text: string;
  /** 0 = no timer for this step. */
  timerSec: number;
  /** Short chips such as "Onion · 1" shown in cook mode. */
  uses: string[];
}

export interface Nutrition {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/**
 * A photograph of the dish that we are allowed to show: openly licensed (Wikimedia Commons,
 * Openverse) or uploaded in Recipe Studio. Always shown with its credit.
 */
export interface RecipeImage {
  src: string;
  /** Second address to try if the first won't load (the original file when `src` is our stored copy). */
  thumb?: string;
  /** Short credit shown on the photo, e.g. "Photo: A. Kumar · CC BY-SA 4.0". */
  credit: string;
  /** Page the credit links to (the photo's own page at its source). */
  href: string;
  creator?: string;
  /** Licence short name, e.g. "CC BY-SA 4.0", "CC0", "Public domain", "Own work". */
  license?: string;
  licenseUrl?: string;
  /** Where the photo came from: "Wikimedia Commons", "Openverse" or "Recipe Studio". */
  source?: string;
  /** Full attribution line for the recipe page. */
  attribution?: string;
}

/** A reference: a page the AI read while writing the recipe, or a source an editor recorded. */
export interface RecipeSource {
  title: string;
  url: string;
}

export interface Recipe {
  id: string;
  name: string;
  /** Key into the built-in photo library (see lib/data/photos.ts). Fallback when `image` is missing. */
  photoKey: string;
  image?: RecipeImage | null;
  sources?: RecipeSource[];
  cuisine: string;
  diet: Diet;
  prepMin: number;
  cookMin: number;
  difficulty: Difficulty;
  /** Servings the ingredient quantities are written for. */
  servings: number;
  ingredients: Ingredient[];
  equipment: string[];
  tips: string[];
  why: string;
  steps: Step[];
  nutrition: Nutrition | null;
  /**
   * catalog = bundled with the app; library = from the shared recipe database;
   * ai = a personal AI suggestion that has not been looked up in the library yet.
   */
  source: "catalog" | "ai" | "library";
  /** AI ideas start as a summary (no steps); the recipe screen expands them. */
  complete: boolean;

  /* ---- shared recipe library (present when source is "library") ---- */
  altNames?: string[];
  region?: string;
  state?: string;
  courses?: string[];
  tags?: string[];
  description?: string;
  /** curated = written or approved for the library by a person; ai = discovered by AI. */
  origin?: "curated" | "ai";
  /** published, or pending_review for an AI discovery nobody has checked yet. */
  status?: LibraryStatus;
}

export type LibraryStatus = "draft" | "pending_review" | "published" | "unpublished" | "rejected";

export type BadgeKey = "best" | "noshop" | "expiring" | "quick" | "leftover" | "new";

export interface Idea {
  recipe: Recipe;
  badge: BadgeKey;
  why: string;
}

export type IdeasMode = "pantry" | "quick" | "expiring" | "surprise" | "leftover";

export interface PantryItem {
  name: string;
  qty: number | null;
  unit: string;
  soon: boolean;
  /** Category key from the catalog ("veg", "dairy", "left", …). */
  cat: string;
}

export interface Prefs {
  diet: string;
  cuisines: string[];
  allergies: string[];
  /** 0..4 → Mild … Fiery */
  spice: number;
  skill: string;
  household: number;
  ptime: string;
  equipment: string[];
}

export interface CookSession {
  recipeId: string;
  step: number;
  updatedAt: number;
}

export interface CookedEntry {
  recipeId: string;
  rating: number | null;
  at: number;
}

export interface ShoppingItem {
  name: string;
  qty: number | null;
  unit: string;
  recipeId: string | null;
  done: boolean;
}

/** A swap applied to a recipe ("cashew paste instead of cream"). */
export interface AppliedSwap {
  recipeId: string;
  from: string;
  to: string;
  use: string;
}

export interface Profile {
  id: string;
  phone: string;
  name: string;
}

export interface SwapOption {
  name: string;
  use: string;
  effect: string;
  warning: string;
  closest: boolean;
}

export interface FixPlan {
  message: string;
  steps: { title: string; detail: string }[];
  startOverWhen: string | null;
}

export interface SnapItem {
  name: string;
  confidence: number;
  cat: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  /** data: URL of a photo the user attached (kept only in memory). */
  photo?: string;
  understood?: { label: string; value: string }[];
  ideas?: Idea[];
  action?: ChatAction | null;
}

export type ChatAction =
  | { type: "fix"; problem: string; label: string }
  | { type: "swap"; dish: string; missing: string; label: string }
  | { type: "ideas"; mode: IdeasMode; label: string }
  | { type: "add_pantry"; items: string[]; label: string };
