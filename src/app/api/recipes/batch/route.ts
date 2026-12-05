import { z } from "zod";
import { fail, json, readJson } from "@/lib/http";
import { toRecipe } from "@/lib/library/convert";
import { getManyPublic } from "@/lib/library/service";

const In = z.object({ ids: z.array(z.string().regex(/^[A-Za-z0-9-]{1,90}$/)).max(100) });

// Several library recipes at once (favourites, cook history). Database only.
export async function POST(req: Request) {
  const parsed = In.safeParse(await readJson(req));
  if (!parsed.success) return fail("That request didn't look right.", 400);
  try {
    return json({ recipes: (await getManyPublic(parsed.data.ids)).map(toRecipe) });
  } catch (e) {
    console.error("recipe batch failed:", (e as Error).message);
    return fail("The recipe library can't be reached right now. Please try again.", 503);
  }
}
