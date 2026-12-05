// Validates recipe library files (data/library/*.json) before they are seeded or imported.
//   node scripts/validate-library.mjs                 → every file in data/library
//   node scripts/validate-library.mjs data/library/x.json
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const REGIONS = ["North", "South", "East", "West", "Central", "North-East"];
export const COURSES = ["breakfast", "lunch", "dinner", "snack", "starter", "side", "dessert", "beverage"];
export const TAGS = [
  "everyday", "festival", "street-food", "healthy", "millet", "sweet", "vegan", "quick", "one-pot", "tiffin",
  "chicken", "mutton", "fish", "seafood", "egg", "pork", "paneer", "rice", "bread", "lentils", "fermented", "steamed", "fried", "grilled",
];
const DIETS = ["veg", "egg", "nonveg"];
const LEVELS = ["Easy", "Medium", "Advanced"];
const MEAT = ["chicken", "mutton", "fish", "seafood", "pork"];
const DAIRY = /\b(milk|ghee|curd|yogh?urt|paneer|butter|cream|khoya|mawa|chhena|honey|buttermilk|cheese|malai|condensed)\b/i;
const NOT_DAIRY = /\b(coconut|almond|soy|peanut|cashew|oat)\s+(milk|cream|butter|curd)\b/i;

const isStr = (v, min = 1, max = 400) => typeof v === "string" && v.trim().length >= min && v.length <= max;
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

export function validateRecipe(r) {
  const e = [];
  const need = (ok, msg) => { if (!ok) e.push(msg); };
  need(isStr(r.slug, 2, 80) && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug), "slug: lowercase words joined by hyphens");
  need(isStr(r.name, 2, 80), "name");
  need(Array.isArray(r.altNames) && r.altNames.length <= 10 && r.altNames.every((a) => isStr(a, 2, 80)), "altNames: array of up to 10 strings");
  need(REGIONS.includes(r.region), `region: one of ${REGIONS.join(", ")}`);
  need(isStr(r.state, 2, 40), "state");
  need(isStr(r.cuisine, 2, 40), "cuisine");
  need(Array.isArray(r.courses) && r.courses.length >= 1 && r.courses.every((c) => COURSES.includes(c)), `courses: 1+ of ${COURSES.join(", ")}`);
  need(Array.isArray(r.tags) && r.tags.every((t) => TAGS.includes(t)), `tags: only ${TAGS.join(", ")}`);
  need(DIETS.includes(r.diet), "diet: veg | egg | nonveg");
  need(isStr(r.description, 30, 320), "description: 30-320 characters");
  need(isInt(r.prepMin, 0, 1440) && isInt(r.cookMin, 0, 720), "prepMin / cookMin: whole minutes");
  need(isInt(r.servings, 1, 12), "servings: 1-12");
  need(LEVELS.includes(r.difficulty), "difficulty: Easy | Medium | Advanced");
  need(Array.isArray(r.ingredients) && r.ingredients.length >= 3 && r.ingredients.length <= 30, "ingredients: 3-30 items");
  for (const [i, g] of (Array.isArray(r.ingredients) ? r.ingredients : []).entries()) {
    need(isStr(g?.name, 2, 60), `ingredients[${i}].name`);
    need(g?.qty === null || (typeof g?.qty === "number" && g.qty > 0 && g.qty <= 5000), `ingredients[${i}].qty: positive number or null`);
    need(typeof g?.unit === "string" && g.unit.length <= 12, `ingredients[${i}].unit: string ('' when counted)`);
    need(g?.note === undefined || isStr(g.note, 2, 80), `ingredients[${i}].note: optional string`);
  }
  need(Array.isArray(r.equipment) && r.equipment.length <= 8 && r.equipment.every((x) => isStr(x, 2, 40)), "equipment: array of strings");
  need(Array.isArray(r.steps) && r.steps.length >= 3 && r.steps.length <= 14, "steps: 3-14 items");
  for (const [i, s] of (Array.isArray(r.steps) ? r.steps : []).entries()) {
    need(isStr(s?.text, 15, 420), `steps[${i}].text: 15-420 characters`);
    need(isInt(s?.timerSec, 0, 43200), `steps[${i}].timerSec: seconds, 0 for none`);
    need(Array.isArray(s?.uses) && s.uses.length <= 10 && s.uses.every((u) => isStr(u, 2, 60)), `steps[${i}].uses: array of 'Name · qty' strings`);
  }
  need(Array.isArray(r.tips) && r.tips.length >= 1 && r.tips.length <= 5 && r.tips.every((t) => isStr(t, 10, 260)), "tips: 1-5 strings");
  const n = r.nutrition;
  need(n && isInt(n.kcal, 5, 1500) && isInt(n.protein, 0, 120) && isInt(n.carbs, 0, 250) && isInt(n.fat, 0, 150), "nutrition: {kcal, protein, carbs, fat} whole numbers per serving");
  need(isStr(r.photoQuery, 2, 80), "photoQuery");
  need(Array.isArray(r.sources) && r.sources.length <= 4 && r.sources.every((s) => isStr(s?.title, 2, 140) && /^https:\/\/[^\s]+$/.test(s?.url ?? "")), "sources: array of {title, url}");

  // Consistency between diet, tags and ingredients.
  const tags = Array.isArray(r.tags) ? r.tags : [];
  const names = (Array.isArray(r.ingredients) ? r.ingredients : []).map((g) => String(g?.name ?? "")).join(" | ");
  if (tags.some((t) => MEAT.includes(t))) need(r.diet === "nonveg", "diet must be nonveg when tagged chicken/mutton/fish/seafood/pork");
  if (r.diet === "veg") need(!tags.includes("egg") && !/\beggs?\b/i.test(names), "veg recipe lists egg");
  if (r.diet !== "nonveg") need(!/\b(chicken|mutton|lamb|fish|prawns?|pork|keema|crab|duck|beef)\b/i.test(names), "non-meat diet lists meat or fish");
  if (tags.includes("vegan")) {
    need(r.diet === "veg", "vegan recipes must have diet veg");
    for (const g of r.ingredients ?? []) need(!DAIRY.test(g?.name ?? "") || NOT_DAIRY.test(g?.name ?? ""), `vegan recipe lists dairy/honey: ${g?.name}`);
  }
  return e;
}

export function validateFile(path) {
  let list;
  try {
    list = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    return { count: 0, problems: [`${path}: not valid JSON (${err.message})`], recipes: [] };
  }
  if (!Array.isArray(list)) return { count: 0, problems: [`${path}: top level must be an array`], recipes: [] };
  const problems = [];
  const seen = new Set();
  for (const r of list) {
    const label = r?.slug || r?.name || "?";
    for (const m of validateRecipe(r ?? {})) problems.push(`${label}: ${m}`);
    if (seen.has(r?.slug)) problems.push(`${label}: duplicate slug in file`);
    seen.add(r?.slug);
  }
  return { count: list.length, problems, recipes: list };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = "data/library";
  const files = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => join(dir, f));
  let total = 0, bad = 0;
  const slugs = new Map();
  for (const f of files) {
    const { count, problems, recipes } = validateFile(f);
    total += count;
    for (const r of recipes) {
      if (slugs.has(r.slug)) problems.push(`${r.slug}: slug also used in ${slugs.get(r.slug)}`);
      else slugs.set(r.slug, f);
    }
    bad += problems.length;
    console.log(`${problems.length ? "✗" : "✓"} ${f}: ${count} recipes${problems.length ? `, ${problems.length} problems` : ""}`);
    for (const p of problems.slice(0, 40)) console.log(`    ${p}`);
  }
  console.log(`${total} recipes, ${bad} problems`);
  process.exit(bad ? 1 : 0);
}
