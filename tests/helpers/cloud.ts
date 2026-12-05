import http from "node:http";
import type { AddressInfo } from "node:net";

/*
 * Stand-ins for the cloud services the app calls, so tests can count calls and switch failures on:
 *   /ai        Cloudflare Workers AI   (CF_AI_BASE_URL)
 *   /wiki      Wikipedia search        (WIKIPEDIA_BASE_URL)
 *   /commons   Wikimedia Commons       (COMMONS_BASE_URL)
 *   /openverse Openverse               (OPENVERSE_BASE_URL)
 * They answer in the documented shape of each service. They prove the app's own logic
 * (database first, one generation per dish, graceful failures); they do not prove the real services.
 */

export interface Cloud {
  url: string;
  env: Record<string, string>;
  stats: { ai: number; search: number; photo: number };
  mode: { ai: "ok" | "down" | "quota" | "error"; search: "ok" | "down"; aiDelayMs: number };
  close(): Promise<void>;
}

/** Dishes the pretend web knows about: key (as it appears in a search) → what the search returns. */
const KNOWN: Record<string, { name: string; alt: string[]; cuisine: string; state: string; text: string }> = {
  "khow suey": { name: "Khow Suey", alt: ["Khao Suey", "Ohn No Khao Swe"], cuisine: "Burmese", state: "Myanmar", text: "Khow suey is a Burmese noodle soup dish made of egg noodles and curried chicken in coconut milk, served with a variety of contrasting condiments." },
  laksa: { name: "Laksa", alt: ["Curry Laksa"], cuisine: "Malaysian", state: "Malaysia", text: "Laksa is a spicy noodle soup dish popular in Southeast Asia, with thick rice noodles, prawns or chicken and a rich coconut curry soup." },
  "pad thai": { name: "Pad Thai", alt: ["Phat Thai"], cuisine: "Thai", state: "Thailand", text: "Pad thai is a stir-fried rice noodle dish commonly served as street food in Thailand, cooked with egg, tofu, tamarind and peanuts." },
  shakshuka: { name: "Shakshuka", alt: ["Shakshouka"], cuisine: "North African", state: "Tunisia", text: "Shakshuka is a dish of eggs poached in a sauce of tomatoes, olive oil, peppers, onion and garlic, spiced with cumin and paprika." },
  ratatouille: { name: "Ratatouille", alt: [], cuisine: "French", state: "France", text: "Ratatouille is a French Provençal dish of stewed vegetables: aubergine, courgette, peppers and tomato cooked with garlic and herbs." },
  falafel: { name: "Falafel", alt: ["Felafel"], cuisine: "Middle Eastern", state: "Egypt", text: "Falafel is a deep-fried ball or patty-shaped fritter made from ground chickpeas, a traditional Middle Eastern food served in pita bread." },
  minestrone: { name: "Minestrone", alt: [], cuisine: "Italian", state: "Italy", text: "Minestrone is a thick soup of Italian origin made with vegetables, often with pasta or rice, beans, onions, celery, carrots and tomatoes." },
};
const known = (text: string) => Object.entries(KNOWN).find(([k]) => text.toLowerCase().replace(/[^a-z ]+/g, " ").includes(k))?.[1] ?? null;

const egg = (d: { name: string }) => /shakshuka|pad thai/i.test(d.name);
const meat = (d: { name: string }) => /khow suey|laksa/i.test(d.name);

/** A complete recipe in the shape the app asks the model for. */
function recipeFor(d: (typeof KNOWN)[string]) {
  return {
    isDish: true, name: d.name, altNames: d.alt, region: "Other", state: d.state, cuisine: d.cuisine, courses: ["lunch", "dinner"],
    tags: meat(d) ? ["chicken"] : egg(d) ? ["egg"] : [], diet: meat(d) ? "nonveg" : egg(d) ? "egg" : "veg",
    description: d.text.slice(0, 200), difficulty: "Medium", prepMin: 20, cookMin: 30, servings: 4,
    ingredients: [
      ...(meat(d) ? [{ name: "Chicken", qty: 400, unit: "g", note: "cut into pieces" }] : egg(d) ? [{ name: "Eggs", qty: 4, unit: "", note: "" }] : [{ name: "Chickpeas", qty: 2, unit: "cups", note: "soaked overnight" }]),
      { name: "Onion", qty: 2, unit: "", note: "finely chopped" }, { name: "Garlic", qty: 4, unit: "cloves", note: "crushed" },
      { name: "Tomato", qty: 3, unit: "", note: "chopped" }, { name: "Oil", qty: 2, unit: "tbsp", note: "" }, { name: "Salt", qty: null, unit: "", note: "" },
    ],
    equipment: ["Deep pan"],
    steps: [
      { text: "Heat the oil in a deep pan and cook the onion and garlic until soft and golden.", timerSec: 300, uses: ["Onion · 2", "Garlic · 4 cloves"] },
      { text: "Add the tomato and salt and cook until the mixture thickens and the oil separates.", timerSec: 480, uses: ["Tomato · 3"] },
      { text: "Add the main ingredient, cover and simmer until it is cooked all the way through.", timerSec: 900, uses: [] },
      { text: "Taste, adjust the salt and serve hot with the usual accompaniments.", timerSec: 0, uses: [] },
    ],
    tips: ["Cook the base slowly so the flavour develops.", "Rest it for five minutes before serving."],
    nutrition: { kcal: 420, protein: 22, carbs: 38, fat: 18 }, photoQuery: d.name,
  };
}
const NOT_A_DISH = { isDish: false, name: "", altNames: [], region: "Other", state: "", cuisine: "", courses: [], tags: [], diet: "veg", description: "", difficulty: "Easy", prepMin: 0, cookMin: 0, servings: 0, ingredients: [], equipment: [], steps: [], tips: [], nutrition: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, photoQuery: "" };

// A tiny valid JPEG, served as the "photograph" so the app can keep its own copy.
const JPEG = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64");

export async function startCloud(): Promise<Cloud> {
  const cloud: Cloud = { url: "", env: {}, stats: { ai: 0, search: 0, photo: 0 }, mode: { ai: "ok", search: "ok", aiDelayMs: 0 }, close: async () => {} };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    let raw = "";
    for await (const chunk of req) raw += chunk;

    if (url.pathname.startsWith("/ai/")) {
      cloud.stats.ai++;
      if (cloud.mode.ai === "down") return void req.socket.destroy();
      if (cloud.mode.ai === "quota") return send(429, { success: false, errors: [{ code: 3036, message: "You have used up your daily free allocation of 10,000 neurons. Please upgrade to Cloudflare's Workers Paid plan." }], result: null });
      if (cloud.mode.ai === "error") return send(500, { success: false, errors: [{ code: 5000, message: "Internal error" }], result: null });
      if (!/^Bearer test-token$/.test(req.headers.authorization ?? "")) return send(401, { success: false, errors: [{ code: 10000, message: "Authentication error" }] });
      if (cloud.mode.aiDelayMs) await new Promise((r) => setTimeout(r, cloud.mode.aiDelayMs));
      const body = JSON.parse(raw || "{}") as { messages?: { role: string; content: string }[] };
      const user = body.messages?.findLast((m) => m.role === "user")?.content ?? "";
      const asked = /Dish searched for:([^\n]*)/.exec(String(user))?.[1]?.replace(/<[^>]+>/g, " ") ?? "";
      const dish = asked ? known(asked) : null;
      // Anything other than a dish lookup gets "not a dish"; the assistant routes then use their built-in answers.
      return send(200, { success: true, errors: [], messages: [], result: { response: dish ? recipeFor(dish) : NOT_A_DISH, usage: { prompt_tokens: 900, completion_tokens: 700, total_tokens: 1600 } } });
    }

    if (url.pathname === "/wiki/w/api.php") {
      cloud.stats.search++;
      if (cloud.mode.search === "down") return void req.socket.destroy();
      const dish = known(url.searchParams.get("gsrsearch") ?? "");
      if (!dish) return send(200, { batchcomplete: "" });
      return send(200, { batchcomplete: "", query: { pages: { "1": { pageid: 1, index: 1, title: dish.name, extract: dish.text, fullurl: `https://en.wikipedia.org/wiki/${encodeURIComponent(dish.name.replace(/ /g, "_"))}` } } } });
    }

    if (url.pathname === "/commons/w/api.php") {
      cloud.stats.photo++;
      const dish = known(url.searchParams.get("gsrsearch") ?? "");
      if (!dish) return send(200, { batchcomplete: "" });
      const file = dish.name.replace(/ /g, "_");
      const meta = (value: string) => ({ value, source: "commons-desc-page" });
      return send(200, { batchcomplete: "", query: { pages: { "7": { pageid: 7, ns: 6, index: 1, title: `File:${dish.name} bowl.jpg`, imageinfo: [{
        url: `${cloud.url}/img/${file}.jpg`, thumburl: `${cloud.url}/img/${file}.jpg`, descriptionurl: `https://commons.wikimedia.org/wiki/File:${file}_bowl.jpg`, mime: "image/jpeg", width: 1600, height: 1200,
        extmetadata: { LicenseShortName: meta("CC BY-SA 4.0"), License: meta("cc-by-sa-4.0"), LicenseUrl: meta("https://creativecommons.org/licenses/by-sa/4.0"), Artist: meta('<a href="//commons.wikimedia.org/wiki/User:Example">Example Photographer</a>'), ImageDescription: meta(`A bowl of ${dish.name}`), ObjectName: meta(`${dish.name} bowl`) },
      }] } } } });
    }
    if (url.pathname.startsWith("/openverse/")) {
      cloud.stats.photo++;
      return send(200, { result_count: 0, results: [] });
    }
    if (url.pathname.startsWith("/img/")) {
      res.writeHead(200, { "Content-Type": "image/jpeg" });
      return void res.end(JPEG);
    }
    send(404, { error: "not found" });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  cloud.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  cloud.env = {
    CLOUDFLARE_ACCOUNT_ID: "test-account", CLOUDFLARE_API_TOKEN: "test-token", CF_AI_BASE_URL: `${cloud.url}/ai`, CF_AI_TIMEOUT_MS: "8000",
    RESEARCH_PROVIDER: "wikipedia", WIKIPEDIA_BASE_URL: `${cloud.url}/wiki`, COMMONS_BASE_URL: `${cloud.url}/commons`, OPENVERSE_BASE_URL: `${cloud.url}/openverse`,
  };
  cloud.close = () => new Promise<void>((r) => { server.closeAllConnections(); server.close(() => r()); });
  return cloud;
}
