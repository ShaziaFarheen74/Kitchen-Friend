import { fail, json } from "@/lib/http";
import { searchLibrary } from "@/lib/library/service";

// Dish search. Reads the recipe library only: no AI call and no web search happens here.
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return json({ query: q, outcome: "none", matches: [], collections: [] });
  try {
    return json(await searchLibrary(q));
  } catch (e) {
    console.error("recipe search failed:", (e as Error).message);
    return fail("The recipe library can't be reached right now. Please try again.", 503);
  }
}
