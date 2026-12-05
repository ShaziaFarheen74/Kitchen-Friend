import { fail, json } from "@/lib/http";
import { toRecipe } from "@/lib/library/convert";
import { getPublic } from "@/lib/library/service";

// One library recipe in full. Published recipes, and AI discoveries awaiting review (labelled as such).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{1,90}$/.test(id)) return fail("No such recipe.", 404);
  try {
    const r = await getPublic(id);
    return r ? json({ recipe: toRecipe(r) }) : fail("No such recipe.", 404);
  } catch (e) {
    console.error("recipe read failed:", (e as Error).message);
    return fail("The recipe library can't be reached right now. Please try again.", 503);
  }
}
