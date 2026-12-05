import "server-only";
import { createHash } from "node:crypto";
import { AI_MESSAGES, AiError, aiEnabled, structured, type AiErrorCode } from "@/lib/ai/llm";
import { SYSTEM, userInput } from "@/lib/ai/prompts";
import { referenceBlock, researchDish } from "@/lib/ai/research";
import { DiscoverOut } from "@/lib/ai/schemas";
import { underDailyLimit, withUsage, withinRate } from "@/lib/ai/usage";
import { serverEnv } from "@/lib/env";
import { library } from "./backend";
import { nameKeys, stripNoise } from "./match";
import { downloadPhoto, findLicensedPhoto } from "./photos";
import { checkRecipe, type RecipeInput } from "./schema";
import { findSameDish, saveDiscovery } from "./service";
import { COURSES, TAGS, type LibraryImage, type LibraryRecipe } from "./types";

/*
 * AI discovery: the only path in the app that creates a recipe with AI.
 *
 *   1. Look in the library. Found → return it. No AI, no web search.
 *   2. Someone on this server is already finding this dish → wait for their result.
 *   3. Check this person's limits, then claim the dish in the database, so that across all
 *      servers only one request generates it. Everyone else waits for that one.
 *   4. Look in the library once more (it may have arrived while we waited to claim).
 *   5. Research the dish with the cloud search service. No references → we do not write
 *      anything: "not found" or "try again", never an invented recipe.
 *   6. One model call writes the recipe from the references.
 *   7. If the model's (spelling-corrected) name is a dish we already have, return that one.
 *   8. Find a licence-checked photo (optional), save as "AI-discovered, awaiting review".
 *
 * The saved recipe is in the library from then on, so the next search for it stops at step 1.
 */

export interface Who {
  userId: string | null;
  subject: string;
  dailyLimit: number;
}

export interface Discovery {
  recipe: LibraryRecipe;
  /** library = it was already there; ai = written just now; waited = another request was writing it. */
  from: "library" | "ai" | "waited";
}

const STALE_SECONDS = 150;
const WAIT_MS = 110_000;

const flights = globalThis as unknown as { __skfDiscover?: Map<string, Promise<Discovery>> };
const inflight = (): Map<string, Promise<Discovery>> => (flights.__skfDiscover ??= new Map<string, Promise<Discovery>>());

const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

export async function discover(query: string, who: Who): Promise<Discovery> {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 80);
  const key = nameKeys(q, true).key;
  if (key.length < 2) throw new AiError("not_found", "Type the name of a dish to search for.");

  const existing = await findSameDish(q);
  if (existing) return { recipe: existing, from: "library" };

  const flying = inflight().get(key);
  if (flying) return flying.then((d) => ({ recipe: d.recipe, from: d.from === "library" ? "library" : "waited" }));

  const mine = generateOnce(q, key, who).finally(() => inflight().delete(key));
  inflight().set(key, mine);
  return mine;
}

async function generateOnce(q: string, key: string, who: Who): Promise<Discovery> {
  if (!aiEnabled()) throw new AiError("unavailable", `“${q}” isn't in the recipe library yet, and Shazia's AI helper isn't switched on to look it up.`);
  if (!withinRate(who.subject)) throw new AiError("limit", "That's a lot of searches in one minute. Give it a moment and try again.");
  if (!(await underDailyLimit(who.subject, who.dailyLimit)))
    throw new AiError("limit", who.userId ? "You've reached today's limit for new AI recipes. Recipes in the library still work. Try again tomorrow." : "Guests can look up a few new dishes a day. Create a free account for more. Recipes in the library still work.");

  const db = library();
  if (!(await db.claim(key, q, STALE_SECONDS))) return waitForOther(key);
  try {
    const again = await findSameDish(q);
    const result: Discovery = again ? { recipe: again, from: "library" } : await withUsage({ subject: who.subject, feature: "discover" }, () => generate(q, who));
    await db.finish(key, { status: "done", recipeId: result.recipe.id });
    return result;
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError("unavailable", AI_MESSAGES.unavailable);
    if (!(e instanceof AiError)) console.error("discover: unexpected failure", e);
    await db.finish(key, { status: "failed", error: `${err.code}|${err.message}`.slice(0, 400) }).catch(() => {});
    throw err;
  }
}

/** Another server is writing this dish: wait for it instead of writing a second copy. */
async function waitForOther(key: string): Promise<Discovery> {
  const db = library();
  const until = Date.now() + WAIT_MS;
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, 1500));
    const g = await db.generation(key);
    if (!g || g.status === "running") continue;
    if (g.status === "done" && g.recipeId) {
      const recipe = await db.get(g.recipeId);
      if (recipe) return { recipe, from: "waited" };
    }
    const [code, message] = (g.error ?? "").split("|");
    throw new AiError((code as AiErrorCode) || "unavailable", message || AI_MESSAGES.unavailable);
  }
  throw new AiError("busy", "Shazia is still looking this dish up. Please try again in a minute.");
}

async function generate(q: string, who: Who): Promise<Discovery> {
  const research = await researchDish(q);
  if (!research.references.length) {
    if (!research.reachable) throw new AiError("unavailable", "Shazia couldn't look that dish up right now. Recipes in the library still work. Please try again in a little while.");
    throw new AiError("not_found", `Shazia couldn't find a dish called “${q}”. Check the spelling, or try its other name.`);
  }

  const out = await structured({
    schema: DiscoverOut,
    system: SYSTEM.discover,
    user: `Dish searched for: ${userInput(q)}\n${referenceBlock(research.references)}`,
    maxTokens: 3000,
    temperature: 0.3,
  });
  if (!out.isDish || !out.name.trim()) throw new AiError("not_found", `Shazia couldn't find a dish called “${q}”. Check the spelling, or try its other name.`);

  // The model may have corrected the spelling to a dish we already have.
  const known = await findSameDish(out.name);
  if (known) return { recipe: known, from: "library" };

  // The pages the recipe was written from are stored with it and shown on the recipe page.
  const sources = research.references
    .map((r) => ({ title: r.source.title.trim().slice(0, 140), url: r.source.url }))
    .filter((src) => src.title.length >= 2 && /^https:\/\//.test(src.url) && src.url.length <= 500)
    .slice(0, 6);
  const input = { ...toInput(out, q), sources };
  const checked = checkRecipe(input);
  if (!checked.ok) {
    console.error(`discover: the recipe written for "${q}" failed validation: ${checked.problems.join("; ")}`);
    throw new AiError("invalid", "Shazia couldn't write a complete recipe for that dish. Please try again.");
  }

  const image = await photoFor(checked.recipe).catch(() => null);
  const recipe = await saveDiscovery(checked.recipe, { requestedQuery: q, aiModel: serverEnv.cfModel, createdBy: who.userId, image });
  return { recipe, from: "ai" };
}

/** Tidy the model's answer into the library's recipe format. Anything out of range fails validation later. */
function toInput(out: import("zod").infer<typeof DiscoverOut>, q: string): RecipeInput {
  const name = out.name.trim().slice(0, 80);
  // What the person typed becomes an alternative name, so the same search finds this recipe next time.
  const typed = titleCase(stripNoise(q));
  const alts = [...out.altNames, typed].map((a) => a.trim()).filter((a) => a.length >= 2 && a.length <= 80);
  const seen = new Set([nameKeys(name).key]);
  const altNames = alts.filter((a) => {
    const k = nameKeys(a).key;
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 8);
  const int = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));
  const courses = out.courses.filter((c) => (COURSES as readonly string[]).includes(c));
  return {
    name,
    altNames,
    region: out.region,
    state: out.state.trim().slice(0, 40),
    cuisine: out.cuisine.trim().slice(0, 40),
    courses: courses.length ? Array.from(new Set(courses)).slice(0, 5) : ["lunch", "dinner"],
    tags: Array.from(new Set(out.tags.filter((t) => (TAGS as readonly string[]).includes(t)))).slice(0, 12),
    diet: out.diet,
    description: out.description.trim().slice(0, 320),
    prepMin: int(out.prepMin, 0, 1440),
    cookMin: int(out.cookMin, 0, 720),
    servings: int(out.servings || 4, 1, 12),
    difficulty: out.difficulty,
    ingredients: out.ingredients
      .filter((i) => i.name.trim().length >= 2)
      .slice(0, 30)
      .map((i) => ({ name: i.name.trim().slice(0, 60), qty: i.qty != null && i.qty > 0 && i.qty <= 5000 ? i.qty : null, unit: i.unit.trim().slice(0, 12), ...(i.note.trim().length >= 2 ? { note: i.note.trim().slice(0, 80) } : {}) })),
    equipment: out.equipment.map((e) => e.trim()).filter((e) => e.length >= 2).map((e) => e.slice(0, 40)).slice(0, 8),
    steps: out.steps
      .filter((s) => s.text.trim().length >= 15)
      .slice(0, 14)
      .map((s) => ({ text: s.text.trim().slice(0, 420), timerSec: int(s.timerSec, 0, 43200), uses: s.uses.map((u) => u.trim()).filter((u) => u.length >= 2).map((u) => u.slice(0, 60)).slice(0, 10) })),
    tips: out.tips.map((t) => t.trim()).filter((t) => t.length >= 5).map((t) => t.slice(0, 260)).slice(0, 5),
    nutrition: out.nutrition.kcal > 0 ? { kcal: int(out.nutrition.kcal, 0, 1500), protein: int(out.nutrition.protein, 0, 120), carbs: int(out.nutrition.carbs, 0, 250), fat: int(out.nutrition.fat, 0, 150) } : null,
    photoQuery: (out.photoQuery.trim() || name).slice(0, 80),
    sources: [],
  };
}

/** A licence-checked photo of the dish, stored in our own bucket when there is one. Optional. */
export async function photoFor(r: { name: string; photoQuery: string }): Promise<LibraryImage | null> {
  const found = await findLicensedPhoto([r.photoQuery, r.name], { commonsUrl: serverEnv.commonsUrl, openverseUrl: serverEnv.openverseUrl, userAgent: serverEnv.botUserAgent });
  if (!found) return null;
  return keepCopy(found);
}

/** Copy a found photo into Supabase Storage so it keeps loading. Falls back to the source's own address. */
export async function keepCopy(image: LibraryImage): Promise<LibraryImage> {
  const db = library();
  if (db.kind !== "supabase") return image;
  const file = await downloadPhoto(image.url, serverEnv.botUserAgent);
  if (!file) return image;
  const ext = file.mime === "image/png" ? "png" : file.mime === "image/webp" ? "webp" : "jpg";
  const stored = await db.storePhoto(`found/${createHash("sha256").update(image.url).digest("hex").slice(0, 24)}.${ext}`, file.bytes, file.mime);
  return stored ? { ...image, url: stored.url, storagePath: stored.path } : image;
}
