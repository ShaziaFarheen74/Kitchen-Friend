import { fail, json } from "@/lib/http";
import { MEALS, mealDishes, type Meal } from "@/lib/library/service";

// Dishes for one meal tab on the home screen (breakfast, lunch, dinner, snacks, desserts). Database only.
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const meal = p.get("meal") ?? "";
  if (!(meal in MEALS)) return fail("Unknown meal.", 400);
  const diet = p.get("diet") ?? "";
  try {
    return json(
      await mealDishes(meal as Meal, {
        vegOnly: diet === "Vegetarian" || diet === "Vegan",
        noMeat: diet === "Eggetarian",
        limit: Math.max(1, Math.min(24, Number(p.get("limit")) || 12)),
      }),
    );
  } catch (e) {
    console.error("meal dishes failed:", (e as Error).message);
    return fail("The recipe library can't be reached right now. Please try again.", 503);
  }
}
