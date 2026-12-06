import { fail, json } from "@/lib/http";
import { PLAN_MEALS, mealPlan, type PlanMeal } from "@/lib/library/service";

// The Meal Plan tab: a plan of library dishes for 1-7 days. Database only, no AI.
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const days = Math.max(1, Math.min(7, Number(p.get("days")) || 7));
  const meals = (p.get("meals") ?? "breakfast,lunch,dinner").split(",").filter((m): m is PlanMeal => (PLAN_MEALS as readonly string[]).includes(m));
  if (!meals.length) return fail("Pick at least one meal.", 400);
  const diet = p.get("diet") ?? "";
  const seed = Number(p.get("seed")) || Math.floor(Date.now() / 86_400_000);
  try {
    return json(await mealPlan({ days, meals, seed, vegOnly: diet === "Vegetarian" || diet === "Vegan", noMeat: diet === "Eggetarian" }));
  } catch (e) {
    console.error("meal plan failed:", (e as Error).message);
    return fail("The recipe library can't be reached right now. Please try again.", 503);
  }
}
