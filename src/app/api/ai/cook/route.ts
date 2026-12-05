import { aiRoute } from "@/lib/ai/route";
import { text } from "@/lib/ai/llm";
import { CookAskIn } from "@/lib/ai/schemas";
import { SYSTEM, userInput } from "@/lib/ai/prompts";
import { demoCookAnswer } from "@/lib/ai/demo";

export const maxDuration = 300;

// "Ask while you cook": a short answer about the current step.
export const POST = aiRoute({
  feature: "cook",
  input: CookAskIn,
  demo: (i) => ({ answer: demoCookAnswer(i.question, i.stepNumber) }),
  run: async (i) => {
    const answer = await text({
      system: SYSTEM.cook,
      user: `Cooking: ${i.recipeName}. Step ${i.stepNumber} of ${i.totalSteps}: "${i.stepText}"\nQuestion: ${userInput(i.question)}`,
      maxTokens: 400,
    });
    return { answer };
  },
});
