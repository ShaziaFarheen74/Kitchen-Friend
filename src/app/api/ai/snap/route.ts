import { aiRoute } from "@/lib/ai/route";
import { structured } from "@/lib/ai/llm";
import { SnapIn, SnapOut } from "@/lib/ai/schemas";
import { SYSTEM } from "@/lib/ai/prompts";
import { demoSnap } from "@/lib/ai/demo";

export const maxDuration = 120;

// "Snap your fridge": a vision model lists the ingredients it can see. The photo is not stored.
// Needs CF_AI_VISION_MODEL; without it the person is told to type or say their ingredients.
export const POST = aiRoute({
  feature: "snap",
  input: SnapIn,
  demo: () => demoSnap(),
  run: async ({ image }) => {
    const out = await structured({ schema: SnapOut, system: SYSTEM.snap, user: "What ingredients can you see in this photo?", images: [image], maxTokens: 1500, temperature: 0.2 });
    const items = out.items
      .filter((i) => i.name.trim())
      .map((i) => ({ ...i, confidence: Math.max(0, Math.min(100, i.confidence)) }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 15);
    return { items, note: out.note };
  },
});
