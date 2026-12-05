import { aiRoute } from "@/lib/ai/route";
import { structured } from "@/lib/ai/llm";
import { FixIn, FixOut } from "@/lib/ai/schemas";
import { SYSTEM, userInput } from "@/lib/ai/prompts";
import { demoFix } from "@/lib/ai/demo";
import { FIX_PROBLEMS } from "@/lib/data/content";

// "Fix my dish": a rescue plan tailored to the dish and how bad it is.
// Local models can be slow; allow long requests where the host supports it.
export const maxDuration = 300;

export const POST = aiRoute({
  feature: "fix",
  input: FixIn,
  demo: (i) => demoFix(i),
  run: async (i) => {
    const p = FIX_PROBLEMS[i.problem];
    const user = [
      `Problem: ${p.title}.`,
      `Kind of dish: ${i.dishType ?? "not sure"}.`,
      i.dishName ? `Dish: ${userInput(i.dishName)}` : "",
      i.stepText ? `They were on this step: ${userInput(i.stepText)}` : "",
      `How bad: ${i.severity ?? "not sure"}.`,
      `Kitchen-tested fixes for reference (adapt, reorder, or improve): ${p.steps.map((s) => `${s.title}: ${s.detail}`).join(" | ")}`,
    ].filter(Boolean).join("\n");
    const out = await structured({ schema: FixOut, system: SYSTEM.fix, user, maxTokens: 3000 });
    return { message: out.message, steps: out.steps.slice(0, 5), startOverWhen: out.startOverWhen || null };
  },
});
