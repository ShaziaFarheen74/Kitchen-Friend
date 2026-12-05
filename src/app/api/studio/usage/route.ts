import { aiEnabled, visionEnabled } from "@/lib/ai/llm";
import { researchProviders } from "@/lib/ai/research";
import { usageSummary } from "@/lib/ai/usage";
import { serverEnv } from "@/lib/env";
import { json } from "@/lib/http";
import { studio } from "@/lib/library/admin";
import { library } from "@/lib/library/backend";

// Recipe Studio: today's AI use against the daily budget, and what is switched on.
export async function GET(req: Request) {
  return studio(req, async () =>
    json({
      usage: await usageSummary(),
      counts: await library().statusCounts(),
      ai: { enabled: aiEnabled(), model: serverEnv.cfModel, vision: visionEnabled(), research: researchProviders() },
      storage: library().kind,
    }),
  );
}
