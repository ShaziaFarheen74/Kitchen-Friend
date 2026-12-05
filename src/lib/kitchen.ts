import { PANTRY_CATALOG, SPICE_LEVELS, type CatalogItem } from "@/lib/data/content";
import type { AppliedSwap, Ingredient, PantryItem, Prefs, Recipe } from "@/lib/types";

/* ---------------- quantities ---------------- */

/** Port of the prototype's fmtQ: halves as ½, grams rounded, kg conversion. */
export function fmtQ(q: number | null | undefined, u: string): string {
  if (q == null) return u || "";
  if (u === "g" && q >= 1000) return Math.round(q / 100) / 10 + " kg";
  if (u === "g") return Math.round(q / 5) * 5 + " g";
  if (u === "kg") return Math.round(q * 10) / 10 + " kg";
  if (u === "ml" && q >= 1000) return Math.round(q / 100) / 10 + " L";
  const v = Math.round(q * 2) / 2;
  if (v === 0) return "a little" + (u ? " " + u : "");
  const s = v % 1 ? (Math.floor(v) || "") + "½" : String(v);
  return s + (u ? " " + u : "");
}

export function scaleQty(ing: Ingredient, from: number, to: number): string {
  if (ing.qty == null) return ing.unit || "to taste";
  return fmtQ((ing.qty * to) / (from || 4), ing.unit);
}

/* ---------------- ingredient matching ---------------- */

/** Things nearly every Indian kitchen has; never counted as "missing". */
const STAPLES = ["salt", "water", "oil", "sugar", "black pepper", "pepper"];

const SYNONYMS: [RegExp, string][] = [
  [/\b(dahi|yogh?urt|curds?)\b/, "curd"],
  [/\b(aloo|potato(es)?)\b/, "potato"],
  [/\b(pyaz|onions?)\b/, "onion"],
  [/\btomato(es)?\b/, "tomato"],
  [/\b(palak|spinach)\b/, "spinach"],
  [/\b(dhania|coriander|cilantro)\b/, "coriander"],
  [/\b(jeera|cumin)\b/, "cumin"],
  [/\b(haldi|turmeric)\b/, "turmeric"],
  [/\b(rai|mustard)\b/, "mustard"],
  [/\b(green )?chill(i|y|ies|is)\b/, "chilli"],
  [/\b(capsicum|bell peppers?)\b/, "capsicum"],
  [/\b(gram flour|besan)\b/, "besan"],
  [/\b(wheat flour|atta)\b/, "atta"],
  [/\b(lemons?|limes?|nimbu)\b/, "lemon"],
  [/\beggs?\b/, "egg"],
  [/\bcarrots?\b/, "carrot"],
  [/\bchapatis?|rotis?\b/, "chapati"],
  [/\b(dal|daal|lentils?)\b/, "dal"],
  [/\bchicken\b/, "chicken"],
  [/\bpaneer\b/, "paneer"],
  [/\bghee\b/, "ghee"],
  [/\bbutter\b/, "butter"],
  [/\b(cream|malai)\b/, "cream"],
  [/\bmilk\b/, "milk"],
  [/\bpeas\b/, "peas"],
  [/\bgarlic\b/, "garlic"],
  [/\bginger\b/, "ginger"],
  [/\bcurry leaves\b/, "curry leaves"],
  [/\brice\b/, "rice"],
  [/\bfish\b/, "fish"],
];

/** Reduce an ingredient name to a comparable key ("Leftover rice" → "rice"). */
export function ingKey(name: string): string {
  const n = name.toLowerCase().replace(/[(),.]/g, " ").replace(/\s+/g, " ").trim();
  for (const [re, key] of SYNONYMS) if (re.test(n)) return key;
  return n
    .replace(/\b(leftover|cooked|boiled|fresh|chopped|grated|bone-in|basmati|whole|dried|seeds?)\b/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(es|s)$/, "");
}

export function isStaple(name: string): boolean {
  const n = name.toLowerCase();
  return STAPLES.some((s) => n === s || n.startsWith(s + " ") || n.endsWith(" " + s));
}

/** Words that turn one ingredient into a different one: coconut milk is not milk. */
const OTHER_THING = /\b(coconut|almond|soy|soya|oat|peanut|cashew|ice|flour|atta|vinegar|essence|sauce|powder)\b/;

export function pantryHas(pantry: Record<string, PantryItem>, ingredientName: string): boolean {
  if (isStaple(ingredientName)) return true;
  const k = ingKey(ingredientName);
  return Object.keys(pantry).some((p) => {
    const pk = ingKey(p);
    if (pk === k) return true;
    // "Milk" covers "full-fat milk" but not "coconut milk"; "rice" is not "rice flour".
    if (pk.length > 3 && k.includes(pk)) return !OTHER_THING.test(k.replace(pk, ""));
    if (k.length > 3 && pk.includes(k)) return !OTHER_THING.test(pk.replace(k, ""));
    return false;
  });
}

export interface IngView extends Ingredient {
  have: boolean;
  swapped: boolean;
  original: string;
}

/** Ingredient list annotated with have/missing, with any applied swap folded in. */
export function ingredientView(recipe: Recipe, pantry: Record<string, PantryItem>, swap?: AppliedSwap | null): IngView[] {
  return recipe.ingredients.map((i) => {
    const swapped = !!(swap && swap.recipeId === recipe.id && i.name.toLowerCase().includes(swap.from.toLowerCase()));
    return {
      ...i,
      name: swapped ? swap!.to : i.name,
      original: i.name,
      have: swapped ? true : pantryHas(pantry, i.name),
      swapped,
    };
  });
}

/** Spices, nuts for garnish and other basics an Indian kitchen keeps; not counted when matching. */
export const BASICS = /\b(turmeric|haldi|cumin|jeera|mustard seeds?|rai|chilli powder|red chill(i|y|ies)|coriander powder|garam masala|hing|asafoetida|bay lea(f|ves)|cloves?|cardamom|cinnamon|peppercorns?|fenugreek|methi seeds|fennel|saunf|ajwain|carom|curry leaves|kasuri methi|amchur|chaat masala|ginger|garlic|green chill(i|y|ies)|ghee|coriander leaves|ginger-garlic paste|sesame seeds|nutmeg|mace|star anise|saffron|baking soda|vinegar|jaggery|tamarind|lemon juice|cashews?|cashew nuts|almonds?|raisins|kishmish|pistachios?|chironji)\b/i;

/**
 * How much of a dish's main ingredients the person has. Salt, oil, spices and garnish are not
 * counted, so "you have 2 of 3 main ingredients" means what it says.
 */
export function matchStats(recipe: Recipe, pantry: Record<string, PantryItem>, swap?: AppliedSwap | null) {
  const view = ingredientView(recipe, pantry, swap).filter((i) => !isStaple(i.name) && !BASICS.test(i.name));
  const have = view.filter((i) => i.have).length;
  const missing = view.filter((i) => !i.have).map((i) => i.name.toLowerCase());
  return { have, total: view.length, missing, pct: view.length ? Math.round((have / view.length) * 100) : 100 };
}

/* ---------------- pantry ---------------- */

export function catalogItem(name: string): CatalogItem | undefined {
  return PANTRY_CATALOG.find((c) => c.name.toLowerCase() === name.toLowerCase());
}

export function newPantryItem(name: string, overrides?: Partial<PantryItem>): PantryItem {
  const c = catalogItem(name);
  return {
    name: c?.name ?? titleCase(name),
    qty: c ? c.qty : 1,
    unit: c?.unit ?? "",
    soon: false,
    cat: c?.cat ?? "veg",
    ...overrides,
  };
}

export function pantryTag(item: PantryItem): { label: string; tone: "plum" | "plain" | "heat" | "fresh" } {
  if (item.cat === "left") return { label: "Cooked · leftover", tone: "plum" };
  if (item.qty == null) return { label: "In stock", tone: "plain" };
  return item.soon ? { label: "Use soon", tone: "heat" } : { label: "Fresh", tone: "fresh" };
}

export function titleCase(s: string): string {
  const t = s.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/* ---------------- prefs ---------------- */

export const DEFAULT_PREFS: Prefs = {
  diet: "Non-veg",
  cuisines: ["North Indian"],
  allergies: [],
  spice: 2,
  skill: "Home cook",
  household: 4,
  ptime: "30 min",
  equipment: ["Pressure cooker", "Mixer grinder", "Tawa", "Kadai"],
};

export function prefsSummary(p: Prefs): string {
  return `${p.diet} · ${SPICE_LEVELS[p.spice] ?? "Medium"} spice · Serves ${p.household}`;
}

export function dietAllows(prefsDiet: string, recipeDiet: Recipe["diet"]): boolean {
  if (prefsDiet === "Vegetarian" || prefsDiet === "Vegan") return recipeDiet === "veg";
  if (prefsDiet === "Eggetarian") return recipeDiet !== "nonveg";
  return true;
}

/* ---------------- leftovers: food-safety rules ----------------
   Deliberately rule-based, NOT AI: safety advice must be predictable and
   reviewable. Port of the prototype's lvSafety(). */

export type Safety = { level: "safe" | "caution" | "unsafe"; reason: string };

export function leftoverSafety(item: string, when: string | null, kept: string | null): Safety | null {
  if (!when || !kept) return null;
  if (when === "unsure") return { level: "unsafe", reason: "If you're not sure how old it is, it's safest to let it go." };
  if (kept === "room")
    return when === "today"
      ? { level: "caution", reason: "Only use it if it has been out for less than 2 hours. Otherwise, please throw it away." }
      : { level: "unsafe", reason: "Cooked food left out overnight can grow bacteria that reheating does not destroy." };
  if (item === "rice")
    return when === "old"
      ? { level: "unsafe", reason: "Cooked rice is best eaten within a day of cooking, even in the fridge." }
      : { level: "safe", reason: "" };
  return when === "old"
    ? { level: "caution", reason: "Use it today, and check that it looks and smells normal first." }
    : { level: "safe", reason: "" };
}

/* ---------------- misc ---------------- */

export function greeting(name?: string | null): string {
  const h = new Date().getHours();
  const part = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return name ? `${part}, ${name}` : part;
}

export function totalMin(r: Recipe): number {
  return r.prepMin + r.cookMin;
}

export function timeLabel(ptime: string): string {
  return ptime === "any" ? "any time" : `${ptime} min`;
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}

/** A reasonable photo for a raw ingredient tile. */
export function ingredientPhoto(item: PantryItem): string {
  const n = item.name.toLowerCase();
  if (/spinach|palak|methi/.test(n)) return "spinach";
  if (/coriander|mint|herb|curry leaves|greens/.test(n)) return "greens";
  return "market";
}

/** "Use today" / "Use soon" style status for the "Use these first" row. */
export function soonLabel(item: PantryItem): string {
  return item.cat === "left" ? "Cooked · use today" : "Use soon";
}
