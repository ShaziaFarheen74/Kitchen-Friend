import { CATALOG_RECIPES } from "@/lib/data/recipes";
import { COOK_QUICK_QUESTIONS, FIX_PROBLEMS, LEFTOVERS, SWAP_LIBRARY } from "@/lib/data/content";
import { DEFAULT_PREFS, dietAllows, ingKey, matchStats, newPantryItem, totalMin } from "@/lib/kitchen";
import type { BadgeKey, ChatAction, FixPlan, Idea, IdeasMode, PantryItem, Prefs, Recipe, SnapItem, SwapOption } from "@/lib/types";

/*
 * Built-in answers: used when no AI provider is configured, so every journey still works.
 * A deterministic recommender over the kitchen-tested recipes, ported from the design prototype.
 */

type PantryLike = { name: string; qty?: number | null; unit?: string; soon?: boolean; cat?: string }[];

const toPantry = (list: PantryLike): Record<string, PantryItem> =>
  Object.fromEntries(list.map((i) => [i.name, { ...newPantryItem(i.name), ...i, qty: i.qty ?? null, unit: i.unit ?? "", soon: !!i.soon, cat: i.cat ?? "veg" }]));

export function demoIdeas(input: {
  mode: IdeasMode;
  pantry: PantryLike;
  prefs: Partial<Prefs>;
  timeMin: number | null;
  refine: string[];
  exclude: string[];
  leftover: string | null;
}): { ideas: Idea[] } {
  const prefs = { ...DEFAULT_PREFS, ...input.prefs };
  const pantry = toPantry(input.pantry);
  const soonKeys = input.pantry.filter((p) => p.soon).map((p) => ingKey(p.name));
  const excluded = new Set(input.exclude.map((e) => e.toLowerCase()));
  const veg = input.refine.includes("Vegetarian");
  const faster = input.refine.includes("Faster");

  let pool: Recipe[] = Object.values(CATALOG_RECIPES).filter(
    (r) => dietAllows(veg ? "Vegetarian" : prefs.diet, r.diet) && !excluded.has(r.name.toLowerCase()),
  );
  if (input.mode === "leftover" && input.leftover) {
    const lo = LEFTOVERS.find((l) => l.key === input.leftover || l.name === input.leftover);
    if (lo) pool = lo.recipes.map((id) => CATALOG_RECIPES[id]).filter(Boolean);
  }

  const scored = pool
    .map((r) => {
      const m = matchStats(r, pantry);
      const usesSoon = r.ingredients.some((i) => soonKeys.includes(ingKey(i.name)));
      const t = totalMin(r);
      let score = m.pct - m.missing.length * 12;
      if (input.timeMin && t > input.timeMin) score -= 60;
      if (input.mode === "quick" || faster) score -= t;
      if (input.mode === "expiring" && usesSoon) score += 60;
      if (input.mode === "surprise") score += ((r.name.length * 7919) % 37) - 18;
      return { r, m, usesSoon, t, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const ideas: Idea[] = scored.map((s, i) => {
    let badge: BadgeKey = i === 0 ? "best" : s.m.missing.length === 0 ? "noshop" : "new";
    if (input.mode === "expiring" && s.usesSoon) badge = "expiring";
    else if (input.mode === "quick" && i === 0) badge = "quick";
    else if (input.mode === "leftover") badge = "leftover";
    return { recipe: s.r, badge, why: s.r.why };
  });
  return { ideas };
}

export function demoSwaps(input: { dish: string; missing: string }): { intro: string; swaps: SwapOption[]; alternatives: string[] } {
  const m = input.missing.toLowerCase();
  const key = Object.keys(SWAP_LIBRARY).find((k) => m.includes(k)) ?? (/yog|dahi/.test(m) ? "curd" : null);
  const swaps = key ? SWAP_LIBRARY[key] : [];
  const paneer = /paneer/.test(input.dish.toLowerCase());
  return {
    intro: swaps.length
      ? `That's okay! Here are swaps for ${m} in ${input.dish || "your dish"}, depending on what you have.`
      : `I couldn't find a reliable swap for ${m}. These dishes skip it altogether.`,
    swaps,
    alternatives: paneer ? ["bhurji", "kadaiPaneer"] : ["alooRice", "curdRice"],
  };
}

export function demoFix(input: { problem: string; dishType: string | null; severity: string | null }): FixPlan {
  const f = FIX_PROBLEMS[input.problem];
  const tail = `${input.dishType ? "For your " + input.dishType.toLowerCase() + ", " : ""}${
    input.severity === "Quite a lot" ? "since it's quite a lot, work through every step in order." : "start with the first step and taste as you go."
  }`;
  return { message: `${f.message} ${tail}`, steps: f.steps, startOverWhen: f.startOverWhen };
}

export function demoSnap(): { items: SnapItem[]; note: string } {
  return {
    items: [
      { name: "Tomatoes", confidence: 98, cat: "veg" },
      { name: "Capsicum", confidence: 94, cat: "veg" },
      { name: "Carrots", confidence: 91, cat: "veg" },
      { name: "Spinach", confidence: 88, cat: "veg" },
      { name: "Curd", confidence: 76, cat: "dairy" },
      { name: "Lemon", confidence: 52, cat: "veg" },
    ],
    note: "Sample results: photo reading isn't switched on yet. Type or say your ingredients instead.",
  };
}

const KNOWN: [RegExp, string][] = [
  [/potato/, "Potatoes"], [/rice/, "Leftover rice"], [/tomato/, "Tomatoes"], [/onion/, "Onion"], [/curd|yogh?urt|dahi/, "Curd"],
  [/egg/, "Eggs"], [/paneer/, "Paneer"], [/spinach|palak/, "Spinach"], [/\bdal\b/, "Cooked dal"], [/bread/, "Bread"],
  [/chicken/, "Chicken"], [/carrot/, "Carrots"], [/peas/, "Peas"], [/capsicum/, "Capsicum"], [/lemon/, "Lemon"], [/milk/, "Milk"],
];
const WORD_NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, some: 0 };

export function demoParse(text: string): { items: { name: string; qty: number | null; unit: string }[] } {
  const x = text.toLowerCase();
  const items: { name: string; qty: number | null; unit: string }[] = [];
  for (const [re, name] of KNOWN) {
    const m = x.match(new RegExp(`(\\d+|a|an|one|two|three|four|five|six|some)?\\s*(cups?|kg|g)?\\s*(of\\s+)?\\w*\\s?${re.source}`));
    if (re.test(x) && !items.some((i) => i.name === name)) {
      const n = m?.[1] ? (WORD_NUM[m[1]] ?? Number(m[1])) : null;
      const unit = m?.[2] ? m[2].replace(/s$/, "") : "";
      items.push({ name, qty: n || null, unit });
    }
  }
  return { items };
}

export function demoChat(text: string, household: number) {
  const x = text.toLowerCase();
  const found = demoParse(text).items.map((i) => i.name.toLowerCase());
  const ideas = (ids: string[]): Idea[] => ids.map((id) => ({ recipe: CATALOG_RECIPES[id], badge: "best" as BadgeKey, why: CATALOG_RECIPES[id].why }));
  const none = { understood: [] as { label: string; value: string }[], ideas: [] as Idea[], action: null as ChatAction | null, remember: [] as string[] };

  if (found.length >= 3) {
    const noShop = /shop/.test(x);
    const time = (x.match(/(\d+)\s*min/) || [])[1];
    return {
      ...none,
      reply: `Got it. You have ${found.join(", ")}${noShop ? ", and you'd rather not go shopping" : ""}. Here's what you can make right now:`,
      understood: [
        { label: "Ingredients", value: found.join(", ") },
        { label: "Shopping", value: noShop ? "None. Use what you have" : "Okay if needed" },
        { label: "Time", value: time ? time + " min" : "Flexible" },
        { label: "Serves", value: String(household) },
      ],
      ideas: ideas(["alooRice", "curdRice", "cutlets"]),
      remember: [...found, noShop ? "no shopping" : "", time ? time + " min" : ""].filter(Boolean),
    };
  }
  if (/salt/.test(x))
    return { ...none, reply: "Don't worry, too much salt is very fixable. Drop in a peeled raw potato and simmer for 10 minutes, then take it out. A spoon of curd helps too.", action: { type: "fix", problem: "salty", label: "Open Fix My Dish" } as ChatAction };
  if (/burn|bland|watery|too thick|spicy|undercook|overcook/.test(x)) {
    const problem = /burn/.test(x) ? "burnt" : /bland/.test(x) ? "bland" : /watery/.test(x) ? "watery" : /spicy/.test(x) ? "spicy" : /undercook/.test(x) ? "undercooked" : /overcook/.test(x) ? "overcooked" : "thick";
    return { ...none, reply: "Let's rescue it together. I'll walk you through it step by step.", action: { type: "fix", problem, label: "Open Fix My Dish" } as ChatAction };
  }
  if (/cream/.test(x))
    return { ...none, reply: "That's okay! Cashew paste is the closest swap for cream: 2 tbsp soaked cashews, blended, for every ¼ cup.", action: { type: "swap", dish: "Paneer Butter Masala", missing: "Cream", label: "See All Swaps" } as ChatAction };
  if (/\boil\b/.test(x)) return { ...none, reply: "Yes. Make the Tawa Aloo Rice in a non-stick pan: dry-roast the cumin, and add 2–3 tbsp water instead of oil whenever it sticks.", ideas: ideas(["alooRice"]) };
  if (/health/.test(x)) return { ...none, reply: "Try Tadka Curd Rice with grated carrot and cucumber. It's light and cooling, and the curd adds protein.", ideas: ideas(["curdRice", "palak"]) };
  if (/onion/.test(x)) return { ...none, reply: "No problem, I'll skip the onions. Use an extra tomato and a pinch of hing for depth.", ideas: ideas(["alooRice"]), remember: ["no onions"] };
  if (/15|quick|fast|hurry/.test(x)) return { ...none, reply: "In 15 minutes you can make Tadka Curd Rice (10 min) or Lemon Rice (15 min).", ideas: ideas(["curdRice", "lemonRice"]), remember: ["15 min"] };
  if (/spic/.test(x)) return { ...none, reply: "Easy. Skip the green chilli and stir in a spoon of curd at the end.", remember: ["mild"] };
  if (/child|kid/.test(x)) return { ...none, reply: "Kids love Crispy Rice Cutlets: crunchy outside and soft inside. Serve them with ketchup.", ideas: ideas(["cutlets"]) };
  if (/another|else|different|other/.test(x)) return { ...none, reply: "How about Lemon Rice? Bright, tangy, and perfect for leftover rice.", ideas: ideas(["lemonRice", "friedRice"]) };
  if (/leftover|everything|\ball\b/.test(x)) return { ...none, reply: "Rice Cutlets use almost everything: rice, potatoes, and onion, with curd for dipping.", ideas: ideas(["cutlets"]) };
  if (found.length >= 1) return { ...none, reply: `Got it: ${found.join(", ")}. Add a couple more things and I'll suggest dishes.`, remember: found };
  return { ...none, reply: "Tell me what you have, what's missing, or what went wrong. For example: “I have eggs, bread, and onion.”" };
}

export function demoCookAnswer(question: string, step: number): string {
  const q = COOK_QUICK_QUESTIONS.find(([k]) => k.toLowerCase() === question.toLowerCase());
  return q
    ? `${q[1]} I've kept your place on step ${step}.`
    : `Take your time. Keep the heat at medium and look for the cue in this step. I've kept your place on step ${step}.`;
}
