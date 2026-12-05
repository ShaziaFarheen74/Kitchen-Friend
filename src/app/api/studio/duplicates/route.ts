import { z } from "zod";
import { fail, json, readJson } from "@/lib/http";
import { studio } from "@/lib/library/admin";
import { toCard } from "@/lib/library/convert";
import { duplicatesOf } from "@/lib/library/service";

const In = z.object({ id: z.string().max(90).optional(), name: z.string().min(2).max(80), altNames: z.array(z.string().max(80)).max(12).default([]) });

// Recipe Studio: does a recipe with this name (or one of its other names) already exist?
export async function POST(req: Request) {
  return studio(req, async () => {
    const parsed = In.safeParse(await readJson(req));
    if (!parsed.success) return fail("That request didn't look right.", 400);
    return json({ duplicates: (await duplicatesOf(parsed.data)).map(toCard) });
  });
}
