import { aiRoute } from "@/lib/ai/route";
import { structured } from "@/lib/ai/llm";
import { ParseIn, ParseOut } from "@/lib/ai/schemas";
import { SYSTEM, userInput } from "@/lib/ai/prompts";
import { demoParse } from "@/lib/ai/demo";

// "Speak": the browser transcribes speech; the model turns the sentence into pantry items.
// Local models can be slow; allow long requests where the host supports it.
export const maxDuration = 300;

export const POST = aiRoute({
  feature: "parse",
  input: ParseIn,
  demo: ({ text }) => demoParse(text),
  run: async ({ text }) => {
    const out = await structured({ schema: ParseOut, system: SYSTEM.parse, user: userInput(text), maxTokens: 2000 });
    return { items: out.items.slice(0, 20) };
  },
});
