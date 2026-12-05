import { z } from "zod";
import { fail, json, readJson } from "@/lib/http";
import { studio } from "@/lib/library/admin";
import { createRecipe, listAll } from "@/lib/library/service";
import { STATUSES, type LibraryStatus } from "@/lib/library/types";

// Recipe Studio: every recipe in every status, with search-free filters.
export async function GET(req: Request) {
  return studio(req, async () => {
    const p = new URL(req.url).searchParams;
    const pick = (k: string) => p.get(k)?.trim().slice(0, 40) || undefined;
    const status = pick("status");
    const list = await listAll({
      status: status && (STATUSES as readonly string[]).includes(status) ? (status as LibraryStatus) : undefined,
      region: pick("region"), state: pick("state"), course: pick("course"), origin: pick("origin"), text: pick("text"),
      limit: Math.max(1, Math.min(200, Number(p.get("limit")) || 100)),
      offset: Math.max(0, Number(p.get("offset")) || 0),
    });
    return json(list);
  });
}

const CreateIn = z.object({
  recipe: z.unknown(),
  status: z.enum(["draft", "published"]).default("published"),
  allowDuplicate: z.boolean().default(false),
});

// Recipe Studio: add a recipe by hand. Published recipes are searchable straight away.
export async function POST(req: Request) {
  return studio(req, async (admin) => {
    const parsed = CreateIn.safeParse(await readJson(req));
    if (!parsed.success) return fail("That request didn't look right.", 400);
    const recipe = await createRecipe(parsed.data.recipe, { by: admin.id, status: parsed.data.status, allowDuplicate: parsed.data.allowDuplicate });
    return json({ recipe }, 201);
  });
}
