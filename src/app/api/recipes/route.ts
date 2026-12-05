import { fail, json } from "@/lib/http";
import { listPublic } from "@/lib/library/service";

// Browse the library: by region, state, meal type, tag or diet. Database only.
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const pick = (k: string) => p.get(k)?.trim().slice(0, 40) || undefined;
  try {
    return json(
      await listPublic({
        region: pick("region"), state: pick("state"), course: pick("course"), tag: pick("tag"), diet: pick("diet"), origin: pick("origin"),
        status: p.get("status") === "pending_review" ? "pending_review" : undefined,
        limit: Math.max(1, Math.min(120, Number(p.get("limit")) || 60)),
        offset: Math.max(0, Number(p.get("offset")) || 0),
      }),
    );
  } catch (e) {
    console.error("recipe list failed:", (e as Error).message);
    return fail("The recipe library can't be reached right now. Please try again.", 503);
  }
}
