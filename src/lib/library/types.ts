import type { Diet, Difficulty, Ingredient, LibraryStatus, Nutrition, RecipeSource, Step } from "@/lib/types";

/*
 * The shared recipe library: one record per dish, the same for everyone.
 * Stored in Supabase (table library_recipes); bundled as JSON for running without a database.
 */

export type { LibraryStatus };

export const REGIONS = ["North", "South", "East", "West", "Central", "North-East", "Other"] as const;
export type Region = (typeof REGIONS)[number];

export const COURSES = ["breakfast", "lunch", "dinner", "snack", "starter", "side", "dessert", "beverage"] as const;
export type Course = (typeof COURSES)[number];

export const TAGS = [
  "everyday", "festival", "street-food", "healthy", "millet", "sweet", "vegan", "quick", "one-pot", "tiffin",
  "chicken", "mutton", "fish", "seafood", "egg", "pork", "paneer", "rice", "bread", "lentils", "fermented", "steamed", "fried", "grilled",
] as const;

export const STATUSES: LibraryStatus[] = ["draft", "pending_review", "published", "unpublished", "rejected"];

/** Labels for the browse screens. */
export const COURSE_LABEL: Record<string, string> = {
  breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snacks", starter: "Starters", side: "Sides", dessert: "Sweets & desserts", beverage: "Drinks",
};
export const TAG_LABEL: Record<string, string> = {
  everyday: "Everyday", festival: "Festival", "street-food": "Street food", healthy: "Healthy", millet: "Millets", sweet: "Sweets", vegan: "Vegan",
  quick: "Quick", "one-pot": "One-pot", tiffin: "Tiffin", chicken: "Chicken", mutton: "Mutton", fish: "Fish", seafood: "Seafood", egg: "Egg",
  pork: "Pork", paneer: "Paneer", rice: "Rice", bread: "Breads", lentils: "Dal & lentils", fermented: "Fermented", steamed: "Steamed", fried: "Fried", grilled: "Grilled",
};

/** Photograph and everything needed to credit it properly. */
export interface LibraryImage {
  /** Address we show: our stored copy when there is one, otherwise the source's own file. */
  url: string;
  /** Path inside the recipe-photos storage bucket, when we hold a copy. */
  storagePath: string | null;
  /** "Wikimedia Commons", "Openverse" or "Recipe Studio". */
  source: string;
  /** The photo's page at its source (what the credit links to). */
  sourceUrl: string;
  creator: string;
  /** Licence short name, e.g. "CC BY-SA 4.0". */
  license: string;
  licenseUrl: string;
  /** Full attribution line. */
  attribution: string;
}

export interface LibraryRecipe {
  id: string;
  name: string;
  altNames: string[];
  region: Region;
  state: string;
  cuisine: string;
  courses: string[];
  tags: string[];
  diet: Diet;
  description: string;
  prepMin: number;
  cookMin: number;
  servings: number;
  difficulty: Difficulty;
  ingredients: Ingredient[];
  equipment: string[];
  steps: Step[];
  tips: string[];
  nutrition: Nutrition | null;
  sources: RecipeSource[];
  /** What to search for when looking for a photograph of this dish. */
  photoQuery: string;
  image: LibraryImage | null;
  origin: "curated" | "ai";
  status: LibraryStatus;
  /** For AI discoveries: what the person typed. */
  requestedQuery: string | null;
  aiModel: string | null;
  reviewNote: string | null;
  createdBy: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** What list and search screens need: everything except the method. */
export interface LibraryCard {
  id: string;
  name: string;
  altNames: string[];
  region: string;
  state: string;
  cuisine: string;
  courses: string[];
  tags: string[];
  diet: Diet;
  description: string;
  totalMin: number;
  difficulty: Difficulty;
  photoKey: string;
  image: { src: string; thumb?: string; credit: string; href: string } | null;
  origin: "curated" | "ai";
  status: LibraryStatus;
}

export interface LibraryFilter {
  region?: string;
  state?: string;
  course?: string;
  tag?: string;
  diet?: string;
  origin?: string;
  /** Admin lists only. Public lists always show published recipes. */
  status?: LibraryStatus | "all";
  /** Plain text filter on the name (admin lists). */
  text?: string;
  limit?: number;
  offset?: number;
}

export interface Facets {
  total: number;
  regions: { region: string; count: number; states: { state: string; count: number }[] }[];
  courses: { key: string; count: number }[];
  tags: { key: string; count: number }[];
  diets: { key: string; count: number }[];
  aiDiscovered: number;
  awaitingReview: number;
}

/** Statuses the public may see. Pending AI discoveries are visible but clearly labelled. */
export const isVisible = (r: Pick<LibraryRecipe, "status" | "origin">) => r.status === "published" || (r.status === "pending_review" && r.origin === "ai");
