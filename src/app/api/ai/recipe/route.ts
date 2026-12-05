import { aiFailure } from "@/lib/ai/route";
import { RecipeIn } from "@/lib/ai/schemas";
import { subjectFor } from "@/lib/ai/usage";
import { fail, json, readJson } from "@/lib/http";
import { toRecipe } from "@/lib/library/convert";
import { discover } from "@/lib/library/discover";
import { currentUser } from "@/lib/supabase/server";

export const maxDuration = 120;

/*
 * Opens an idea Shazia suggested: gives back the full recipe for that dish.
 * It goes through the same door as dish search, so the library is checked first and a dish is
 * written by AI at most once, for everyone. The recipe comes back with its library id.
 */
export async function POST(req: Request) {
  const parsed = RecipeIn.safeParse(await readJson(req));
  if (!parsed.success) return fail("That request didn't look right.", 400);
  const user = await currentUser().catch(() => null);
  const { subject, limit } = subjectFor(user?.id ?? null, req);
  try {
    const found = await discover(parsed.data.recipe.name, { userId: user?.id ?? null, subject, dailyLimit: limit });
    return json({ recipe: toRecipe(found.recipe), from: found.from, replaces: parsed.data.recipe.id });
  } catch (e) {
    return aiFailure(e);
  }
}
