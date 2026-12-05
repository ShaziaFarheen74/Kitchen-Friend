import { z } from "zod";
import { fail, json, readJson } from "@/lib/http";
import { studio } from "@/lib/library/admin";
import { duplicatesOf, getAny, reviewRecipe, updateRecipe } from "@/lib/library/service";
import { toCard } from "@/lib/library/convert";

type Ctx = { params: Promise<{ id: string }> };

// Recipe Studio: one recipe in full (any status), with the recipes it might duplicate.
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  return studio(req, async () => {
    const recipe = await getAny(id);
    if (!recipe) return fail("That recipe no longer exists.", 404);
    return json({ recipe, duplicates: (await duplicatesOf(recipe)).map(toCard) });
  });
}

const PatchIn = z.union([
  z.object({ action: z.enum(["approve", "reject", "publish", "unpublish"]), note: z.string().max(500).nullish() }),
  z.object({ recipe: z.unknown(), allowDuplicate: z.boolean().default(false) }),
]);

// Recipe Studio: edit a recipe, or move it through review (approve / reject / publish / unpublish).
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  return studio(req, async (admin) => {
    const parsed = PatchIn.safeParse(await readJson(req));
    if (!parsed.success) return fail("That request didn't look right.", 400);
    const recipe = "action" in parsed.data
      ? await reviewRecipe(id, parsed.data.action, { by: admin.id, note: parsed.data.note })
      : await updateRecipe(id, parsed.data.recipe, { by: admin.id, allowDuplicate: parsed.data.allowDuplicate });
    return json({ recipe });
  });
}
