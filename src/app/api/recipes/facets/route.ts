import { fail, json } from "@/lib/http";
import { facets } from "@/lib/library/service";

// Counts for the browse screens: recipes per region, state, meal type and tag.
export async function GET() {
  try {
    return json(await facets());
  } catch (e) {
    console.error("recipe facets failed:", (e as Error).message);
    return fail("The recipe library can't be reached right now. Please try again.", 503);
  }
}
