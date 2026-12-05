import { z } from "zod";
import { fail, json, readJson } from "@/lib/http";
import { studio } from "@/lib/library/admin";
import { importRecipes } from "@/lib/library/service";

export const maxDuration = 120;

const In = z.object({
  recipes: z.array(z.unknown()).min(1).max(500),
  dryRun: z.boolean().default(true),
  status: z.enum(["draft", "published"]).default("draft"),
});

// Recipe Studio: bulk import (the same JSON format as data/library/*.json).
// dryRun (the default) checks every recipe and reports duplicates without saving anything.
export async function POST(req: Request) {
  return studio(req, async (admin) => {
    const parsed = In.safeParse(await readJson(req));
    if (!parsed.success) return fail("Send { recipes: [...] } with 1 to 500 recipes.", 400);
    return json(await importRecipes(parsed.data.recipes, { by: admin.id, status: parsed.data.status, dryRun: parsed.data.dryRun }));
  });
}
