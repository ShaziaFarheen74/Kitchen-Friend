import { aiFailure } from "@/lib/ai/route";
import { DiscoverIn } from "@/lib/ai/schemas";
import { subjectFor } from "@/lib/ai/usage";
import { fail, json, readJson } from "@/lib/http";
import { toRecipe } from "@/lib/library/convert";
import { discover } from "@/lib/library/discover";
import { currentUser } from "@/lib/supabase/server";

export const maxDuration = 120;

// A dish the library does not have: research it, write it once with AI, save it for review.
// The library is checked first, so a dish we already have never reaches the model.
export async function POST(req: Request) {
  const parsed = DiscoverIn.safeParse(await readJson(req));
  if (!parsed.success) return fail("Type the name of a dish to search for.", 400);
  const user = await currentUser().catch(() => null);
  const { subject, limit } = subjectFor(user?.id ?? null, req);
  try {
    const found = await discover(parsed.data.q, { userId: user?.id ?? null, subject, dailyLimit: limit });
    return json({ recipe: toRecipe(found.recipe), from: found.from });
  } catch (e) {
    return aiFailure(e);
  }
}
