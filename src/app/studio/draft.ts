import type { LibraryRecipe } from "@/lib/library/types";

/* The editor works on text fields; these convert to and from the recipe format the server checks. */

export interface Draft {
  name: string;
  altNames: string;
  region: string;
  state: string;
  cuisine: string;
  courses: string[];
  tags: string[];
  diet: string;
  description: string;
  prepMin: string;
  cookMin: string;
  servings: string;
  difficulty: string;
  ingredients: { name: string; qty: string; unit: string; note: string }[];
  equipment: string;
  steps: { text: string; timerMin: string; uses: string }[];
  tips: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  photoQuery: string;
  sources: string;
}

const row = () => ({ name: "", qty: "", unit: "", note: "" });
const step = () => ({ text: "", timerMin: "", uses: "" });

export const emptyDraft = (): Draft => ({
  name: "", altNames: "", region: "North", state: "", cuisine: "", courses: ["lunch", "dinner"], tags: [], diet: "veg", description: "",
  prepMin: "15", cookMin: "30", servings: "4", difficulty: "Easy",
  ingredients: [row(), row(), row()], equipment: "", steps: [step(), step(), step()], tips: "",
  kcal: "", protein: "", carbs: "", fat: "", photoQuery: "", sources: "",
});
export const newRow = row;
export const newStep = step;

const num = (n: number | null | undefined) => (n == null ? "" : String(n));

export function fromRecipe(r: LibraryRecipe): Draft {
  return {
    name: r.name, altNames: r.altNames.join(", "), region: r.region, state: r.state, cuisine: r.cuisine, courses: r.courses, tags: r.tags, diet: r.diet, description: r.description,
    prepMin: String(r.prepMin), cookMin: String(r.cookMin), servings: String(r.servings), difficulty: r.difficulty,
    ingredients: r.ingredients.map((i) => ({ name: i.name, qty: num(i.qty), unit: i.unit, note: i.note ?? "" })),
    equipment: r.equipment.join(", "),
    steps: r.steps.map((s) => ({ text: s.text, timerMin: s.timerSec ? String(Math.round((s.timerSec / 60) * 10) / 10) : "", uses: (s.uses ?? []).join(", ") })),
    tips: r.tips.join("\n"),
    kcal: num(r.nutrition?.kcal), protein: num(r.nutrition?.protein), carbs: num(r.nutrition?.carbs), fat: num(r.nutrition?.fat),
    photoQuery: r.photoQuery, sources: r.sources.map((s) => `${s.title} | ${s.url}`).join("\n"),
  };
}

const list = (text: string, sep: RegExp) => text.split(sep).map((s) => s.trim()).filter(Boolean);
const int = (text: string) => (text.trim() === "" ? NaN : Math.round(Number(text)));

/** The draft as the JSON the server validates. Blank rows are dropped; the server reports anything missing. */
export function toInput(d: Draft): Record<string, unknown> {
  const nutrition = [d.kcal, d.protein, d.carbs, d.fat].some((v) => v.trim()) ? { kcal: int(d.kcal) || 0, protein: int(d.protein) || 0, carbs: int(d.carbs) || 0, fat: int(d.fat) || 0 } : null;
  return {
    name: d.name.trim(),
    altNames: list(d.altNames, /[,\n]/),
    region: d.region,
    state: d.state.trim(),
    cuisine: d.cuisine.trim(),
    courses: d.courses,
    tags: d.tags,
    diet: d.diet,
    description: d.description.trim(),
    prepMin: int(d.prepMin),
    cookMin: int(d.cookMin),
    servings: int(d.servings),
    difficulty: d.difficulty,
    ingredients: d.ingredients.filter((i) => i.name.trim()).map((i) => ({ name: i.name.trim(), qty: i.qty.trim() === "" ? null : Number(i.qty), unit: i.unit.trim(), ...(i.note.trim() ? { note: i.note.trim() } : {}) })),
    equipment: list(d.equipment, /[,\n]/),
    steps: d.steps.filter((s) => s.text.trim()).map((s) => ({ text: s.text.trim(), timerSec: Math.max(0, Math.round((Number(s.timerMin) || 0) * 60)), uses: list(s.uses, /,/) })),
    tips: list(d.tips, /\n/),
    nutrition,
    photoQuery: d.photoQuery.trim(),
    sources: list(d.sources, /\n/).map((line) => {
      const at = line.lastIndexOf("|");
      const url = (at >= 0 ? line.slice(at + 1) : line).trim();
      return { title: (at >= 0 ? line.slice(0, at).trim() : "") || url.replace(/^https:\/\/(www\.)?/, "").split("/")[0], url };
    }),
  };
}
