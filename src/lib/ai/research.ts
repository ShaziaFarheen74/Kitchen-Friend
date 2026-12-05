import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { serverEnv } from "@/lib/env";
import type { RecipeSource } from "@/lib/types";

/*
 * Research for a dish that is NOT in the recipe library. Never called for a dish we have.
 *
 * A cloud search service finds pages about the dish; we then read the recipe data food sites
 * embed in their pages (schema.org Recipe JSON-LD). The model gets that as reference, and the
 * pages are listed as sources on the recipe.
 *
 * Providers (RESEARCH_PROVIDER, default "auto"):
 *   tavily     https://api.tavily.com       needs TAVILY_API_KEY
 *   brave      https://api.search.brave.com needs BRAVE_SEARCH_API_KEY
 *   wikipedia  https://en.wikipedia.org     no key; article summaries only
 * "auto" uses Tavily or Brave when a key is set, and falls back to Wikipedia.
 *
 * No photographs are taken from search results: photos come only from openly licensed
 * sources (see lib/library/photos.ts).
 */

/* ------------------------------ small TTL cache ------------------------------ */

const TTL = 6 * 3600 * 1000;
const MAX = 400;
const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, load: () => Promise<T>, keep: (v: T) => boolean): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as T;
  const value = await load();
  if (keep(value)) {
    if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, { at: Date.now(), value });
  }
  return value;
}

const httpsUrl = (s: unknown): string | null => {
  if (typeof s !== "string") return null;
  const u = s.startsWith("//") ? `https:${s}` : s;
  return /^https:\/\/[^\s"'<>]+$/i.test(u) && u.length < 1000 ? u : null;
};

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

/** Sites whose pages are not useful as recipe references (login walls, video, stock photo sites). */
const SKIP = /(^|\.)(facebook|fbsbx|instagram|tiktok|youtube|youtu|pinterest|pinimg|x|twitter|shutterstock|alamy|istockphoto|gettyimages|dreamstime|123rf|depositphotos|freepik|adobe)\.[a-z.]+$/i;

/* ------------------------------ search providers ------------------------------ */

interface Found {
  title: string;
  url: string;
  snippet: string;
}

async function getJson(url: string, init: RequestInit): Promise<unknown | null> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) {
      console.error(`research: ${new URL(url).hostname} answered HTTP ${res.status}`);
      return null;
    }
    return await res.json();
  } catch (e) {
    console.error(`research: cannot reach ${new URL(url).hostname}: ${(e as Error).message}`);
    return null;
  }
}

/** null = the provider could not be reached; [] = it found nothing. */
async function tavily(q: string): Promise<Found[] | null> {
  const data = (await getJson(`${serverEnv.tavilyUrl}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${serverEnv.tavilyKey}` },
    body: JSON.stringify({ query: `${q} recipe`, max_results: 6, search_depth: "basic" }),
  })) as { results?: { title?: string; url?: string; content?: string }[] } | null;
  if (!data) return null;
  return (data.results ?? []).map((r) => ({ title: r.title ?? "", url: r.url ?? "", snippet: r.content ?? "" }));
}

async function brave(q: string): Promise<Found[] | null> {
  const data = (await getJson(`${serverEnv.braveUrl}/res/v1/web/search?${new URLSearchParams({ q: `${q} recipe`, count: "6" })}`, {
    headers: { Accept: "application/json", "X-Subscription-Token": serverEnv.braveKey },
  })) as { web?: { results?: { title?: string; url?: string; description?: string }[] } } | null;
  if (!data) return null;
  return (data.web?.results ?? []).map((r) => ({ title: r.title ?? "", url: r.url ?? "", snippet: r.description ?? "" }));
}

const FOOD_WORDS = /\b(dish|cuisine|food|recipe|cooked|curry|soup|noodles?|rice|bread|dessert|sweet|drink|beverage|snack|served|ingredients?|stew|fried|baked|sauce|salad|meal|breakfast|pastry|dumplings?|pudding|pickle|chutney)\b/i;

/** Wikipedia needs no key. It gives a summary of the dish rather than a full recipe. */
async function wikipedia(q: string): Promise<Found[] | null> {
  const params = new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrsearch: q, gsrlimit: "4", gsrnamespace: "0",
    prop: "extracts|info", exintro: "1", explaintext: "1", exchars: "1200", exlimit: "max", inprop: "url",
  });
  const data = (await getJson(`${serverEnv.wikipediaUrl}/w/api.php?${params}`, {
    headers: { Accept: "application/json", "User-Agent": serverEnv.botUserAgent },
  })) as { query?: { pages?: Record<string, { title?: string; extract?: string; fullurl?: string; index?: number }> } } | null;
  if (!data) return null;
  return Object.values(data.query?.pages ?? {})
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .filter((p) => p.title && p.fullurl && p.extract && FOOD_WORDS.test(p.extract))
    .map((p) => ({ title: `${p.title} (Wikipedia)`, url: p.fullurl!, snippet: p.extract! }));
}

export function researchProviders(): ("tavily" | "brave" | "wikipedia")[] {
  const want = serverEnv.researchProvider;
  if (want === "none") return [];
  if (want === "tavily") return serverEnv.tavilyKey ? ["tavily"] : [];
  if (want === "brave") return serverEnv.braveKey ? ["brave"] : [];
  if (want === "wikipedia") return ["wikipedia"];
  return [...(serverEnv.tavilyKey ? (["tavily"] as const) : []), ...(serverEnv.braveKey ? (["brave"] as const) : []), "wikipedia"];
}

/* ------------------------------ reading recipe pages ------------------------------ */

function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return privateAddress(v6.slice(7));
  return v6 === "::" || v6 === "::1" || /^f[cd]/.test(v6) || /^fe[89ab]/.test(v6);
}

/** Search results are untrusted: only fetch public http(s) addresses, never our own network. */
export async function publicUrl(raw: string): Promise<URL | null> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password || (u.port && u.port !== "80" && u.port !== "443")) return null;
  const name = u.hostname.replace(/^\[|\]$/g, "");
  if (isIP(name)) return privateAddress(name) ? null : u;
  if (!name.includes(".") || /\.(local|internal|localhost|lan|home|corp)$/i.test(name)) return null;
  try {
    const addrs = await lookup(name, { all: true });
    return addrs.length && addrs.every((a) => !privateAddress(a.address)) ? u : null;
  } catch {
    return null;
  }
}

const PAGE_LIMIT = 1_500_000;

async function fetchHtml(raw: string): Promise<string | null> {
  let next = raw;
  for (let hop = 0; hop < 4; hop++) {
    const u = await publicUrl(next);
    if (!u) return null;
    let res: Response;
    try {
      res = await fetch(u, {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; RecipeReader/1.0)", Accept: "text/html,application/xhtml+xml" },
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
    } catch {
      return null;
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return null;
      next = new URL(loc, u).toString();
      continue;
    }
    if (!res.ok || !/html/i.test(res.headers.get("content-type") ?? "") || !res.body) return null;
    // Read at most PAGE_LIMIT bytes; recipe data sits in the head or early body.
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (size < PAGE_LIMIT) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
    } catch {
      return null;
    } finally {
      reader.cancel().catch(() => {});
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  return null;
}

type Json = Record<string, unknown>;

function findRecipeNode(node: unknown, depth = 0): Json | null {
  if (!node || typeof node !== "object" || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = findRecipeNode(n, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  const o = node as Json;
  const type = o["@type"];
  if (type === "Recipe" || (Array.isArray(type) && type.includes("Recipe"))) return o;
  return findRecipeNode(o["@graph"], depth + 1) ?? findRecipeNode(o["mainEntity"], depth + 1);
}

const clean = (s: unknown, max: number): string =>
  typeof s === "string"
    ? s.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)
    : "";

function instructionTexts(node: unknown, out: string[] = [], depth = 0): string[] {
  if (!node || depth > 4 || out.length >= 16) return out;
  if (typeof node === "string") {
    for (const part of node.split(/\n+/)) if (clean(part, 400)) out.push(clean(part, 400));
  } else if (Array.isArray(node)) {
    for (const n of node) instructionTexts(n, out, depth + 1);
  } else if (typeof node === "object") {
    const o = node as Json;
    if (o.itemListElement) instructionTexts(o.itemListElement, out, depth + 1);
    else if (o.text) instructionTexts(o.text, out, depth + 1);
    else if (o.name) instructionTexts(o.name, out, depth + 1);
  }
  return out;
}

/** ISO-8601 duration ("PT1H20M") → minutes. */
function minutes(v: unknown): number | null {
  const m = typeof v === "string" ? v.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i) : null;
  if (!m) return null;
  const total = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return total > 0 && total < 2000 ? total : null;
}

export interface RecipeReference {
  source: RecipeSource;
  /** Compact text for the prompt. */
  text: string;
  /** true when the page carried structured recipe data (ingredients and method), not just a summary. */
  full: boolean;
}

export function readRecipe(html: string, pageUrl: string, pageTitle: string): RecipeReference | null {
  const blocks = html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi);
  for (const b of blocks) {
    let recipe: Json | null = null;
    try {
      recipe = findRecipeNode(JSON.parse(b[1].trim()));
    } catch {
      continue;
    }
    if (!recipe) continue;
    const ingredients = (Array.isArray(recipe.recipeIngredient) ? recipe.recipeIngredient : []).map((i) => clean(i, 120)).filter(Boolean).slice(0, 28);
    const steps = instructionTexts(recipe.recipeInstructions).slice(0, 14);
    if (ingredients.length < 2 || steps.length < 2) continue;
    const name = clean(recipe.name, 100) || clean(pageTitle, 100);
    const site = host(pageUrl);
    const times = [
      minutes(recipe.prepTime) ? `prep ${minutes(recipe.prepTime)} min` : "",
      minutes(recipe.cookTime) ? `cook ${minutes(recipe.cookTime)} min` : "",
      !minutes(recipe.prepTime) && !minutes(recipe.cookTime) && minutes(recipe.totalTime) ? `total ${minutes(recipe.totalTime)} min` : "",
    ].filter(Boolean).join(", ");
    const serves = clean(Array.isArray(recipe.recipeYield) ? String(recipe.recipeYield[0]) : typeof recipe.recipeYield === "number" ? String(recipe.recipeYield) : recipe.recipeYield, 40);
    const text = [
      `${name} (from ${site})`,
      [times, serves ? `makes ${serves}` : ""].filter(Boolean).join("; "),
      `Ingredients: ${ingredients.join("; ")}`,
      `Method: ${steps.map((s, i) => `${i + 1}. ${s}`).join(" ")}`,
    ].filter(Boolean).join("\n").slice(0, 2400);
    return { source: { title: name, url: pageUrl }, text, full: true };
  }
  return null;
}

export interface Research {
  /** false when no search provider could be reached (as opposed to reaching one and finding nothing). */
  reachable: boolean;
  provider: string;
  references: RecipeReference[];
}

/** Every word of the dish name must appear in the result, so an unrelated page is never used as a source. */
function about(dish: string, f: Found): boolean {
  const words = dish.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((w) => w.length > 2);
  const hay = `${f.title} ${f.snippet}`.toLowerCase();
  return words.length > 0 && words.filter((w) => hay.includes(w)).length >= Math.ceil(words.length * 0.6);
}

/**
 * Up to three references for a dish. Tries each configured provider in turn until one answers.
 * A provider that answers with nothing relevant still counts as reachable.
 */
export async function researchDish(dish: string): Promise<Research> {
  const name = dish.trim().slice(0, 80);
  const providers = researchProviders();
  if (!name || !providers.length) return { reachable: false, provider: "none", references: [] };
  return cached(
    `research:${name.toLowerCase()}`,
    async () => {
      let reachable = false;
      for (const provider of providers) {
        const found = await (provider === "tavily" ? tavily(name) : provider === "brave" ? brave(name) : wikipedia(name));
        if (found === null) continue;
        reachable = true;
        const usable = found.filter((f) => httpsUrl(f.url) && !SKIP.test(host(f.url)) && about(name, f)).slice(0, 5);
        if (!usable.length) continue;
        // Wikipedia summaries are used as they are; other results are opened to read their recipe data.
        const pages = await Promise.all(
          usable.map(async (f): Promise<RecipeReference> => {
            const summary: RecipeReference = { source: { title: clean(f.title, 120) || host(f.url), url: f.url }, text: `${clean(f.title, 120)} (from ${host(f.url)})\n${clean(f.snippet, 1200)}`, full: false };
            if (provider === "wikipedia") return summary;
            const html = await fetchHtml(f.url);
            return (html && readRecipe(html, f.url, f.title)) || summary;
          }),
        );
        const references = [...pages.filter((p) => p.full), ...pages.filter((p) => !p.full)].slice(0, 3);
        return { reachable: true, provider, references };
      }
      return { reachable, provider: providers[0], references: [] };
    },
    (v) => v.references.length > 0,
  );
}

/** Reference block for the prompt. Web text is untrusted, so it is fenced in tags the persona treats as data. */
export function referenceBlock(refs: RecipeReference[]): string {
  if (!refs.length) return "";
  return `<reference>\n${refs.map((r) => r.text.replace(/<\/?reference>/gi, "")).join("\n\n")}\n</reference>`;
}
