import { aiRoute } from "@/lib/ai/route";
import { structured } from "@/lib/ai/llm";
import { IdeasIn, IdeasOut } from "@/lib/ai/schemas";
import { SYSTEM, kitchenContext } from "@/lib/ai/prompts";
import { toIdea } from "@/lib/ai/map";
import { demoIdeas } from "@/lib/ai/demo";
import { DEFAULT_PREFS } from "@/lib/kitchen";
import { LEFTOVERS } from "@/lib/data/content";
import { libraryIdeas, preferLibrary } from "@/lib/library/ideas";

export const maxDuration = 120;

/*
 * "What can I cook?": three ideas for what is in the kitchen.
 * The recipe library answers first. The model is asked only when the library has nothing close
 * to what the person has, and any dish it names that the library holds is served from the library.
 */
const MODE_TEXT = {
  pantry: "Suggest what I can cook with what I have.",
  quick: "I'm short on time. Suggest quick dishes.",
  expiring: "Help me use the items marked [use soon] before they spoil.",
  surprise: "Surprise me with something new I can make from what I have.",
  leftover: "Help me turn my leftover into new meals.",
};

/** Library ideas; if the library cannot be read, the recipes built into the app. */
const fromLibrary = async (i: Parameters<typeof libraryIdeas>[0]) => {
  try {
    const found = await libraryIdeas(i);
    if (found.ideas.length) return found;
  } catch (e) {
    console.error("ideas: the recipe library could not be read:", (e as Error).message);
  }
  return { ideas: demoIdeas(i).ideas, close: false };
};

export const POST = aiRoute({
  feature: "ideas",
  input: IdeasIn,
  local: async (i) => {
    const found = await fromLibrary(i);
    return found.close ? { ideas: found.ideas, from: "library" } : null;
  },
  demo: async (i) => ({ ideas: (await fromLibrary(i)).ideas, from: "library" }),
  fallback: true,
  run: async (i) => {
    const household = i.prefs.household ?? DEFAULT_PREFS.household;
    const leftover = i.leftover ? LEFTOVERS.find((l) => l.key === i.leftover)?.name ?? i.leftover : null;
    const lines = [
      kitchenContext(i.pantry, i.prefs),
      MODE_TEXT[i.mode],
      leftover ? `The leftover to use: ${leftover} (already cooked and safe to use today).` : "",
      i.timeMin ? `Time limit (prep + cook): ${i.timeMin} minutes.` : "Time: flexible.",
      i.refine.length ? `Also: ${i.refine.join(", ")}.` : "",
      i.exclude.length ? `Already suggested (do not repeat): ${i.exclude.join(", ")}.` : "",
      `Quantities for ${household} people.`,
    ];
    const out = await structured({ schema: IdeasOut, system: SYSTEM.ideas, user: lines.filter(Boolean).join("\n"), maxTokens: 1800, temperature: i.mode === "surprise" ? 0.9 : 0.5 });
    const ideas = await preferLibrary(out.ideas.filter((o) => o.name.trim() && o.ingredients.length).slice(0, 3).map((o) => toIdea(o, household)));
    if (ideas.length >= 3) return { ideas, from: "ai" };
    // The model gave fewer than three usable dishes: make up the rest from the library, never an empty answer.
    const seen = new Set(ideas.map((x) => x.recipe.name.toLowerCase()));
    const extra = (await fromLibrary(i)).ideas.filter((x) => !seen.has(x.recipe.name.toLowerCase()));
    return { ideas: [...ideas, ...extra].slice(0, 3), from: ideas.length ? "ai" : "library" };
  },
});
