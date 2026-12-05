import { aiRoute } from "@/lib/ai/route";
import { structured } from "@/lib/ai/llm";
import { SwapsIn, SwapsOut } from "@/lib/ai/schemas";
import { SYSTEM, kitchenContext, userInput } from "@/lib/ai/prompts";
import { demoSwaps } from "@/lib/ai/demo";

// "Missing an ingredient": substitutes with exact amounts, plus dishes that skip it.
// Local models can be slow; allow long requests where the host supports it.
export const maxDuration = 300;

export const POST = aiRoute({
  feature: "swaps",
  input: SwapsIn,
  demo: (i) => demoSwaps(i),
  run: async (i) => {
    const user = `${kitchenContext(i.pantry, i.prefs)}\nI'm making: ${userInput(i.dish || "a home-style dish")}\nI don't have: ${userInput(i.missing)}`;
    const out = await structured({ schema: SwapsOut, system: SYSTEM.swaps, user, maxTokens: 4000 });
    return { intro: out.intro, swaps: out.swaps.slice(0, 4), alternatives: out.alternatives.slice(0, 2) };
  },
});
