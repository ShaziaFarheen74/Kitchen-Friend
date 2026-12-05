import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { startApp, type App } from "./helpers/app";
import { startCloud, type Cloud } from "./helpers/cloud";

/*
 * The acceptance matrix: database first, AI only when required.
 *
 * Runs the built app (npm run build first) against stand-in cloud services that count every
 * call, so "zero AI calls" is measured, not assumed.
 *
 *   npm run test:matrix                       library kept in local files
 *   MATRIX_SUPABASE_URL=... npm run test:matrix   library in a Supabase-compatible database
 *                                             (see tests/local-supabase.sh)
 */

const SB = process.env.MATRIX_SUPABASE_URL ?? "";
const JWT_SECRET = process.env.MATRIX_JWT_SECRET ?? "";
const ADMIN_ID = "00000000-0000-4000-8000-0000000000a1";
const USER_ID = "00000000-0000-4000-8000-0000000000b2";
const STUDIO_KEY = "matrix-studio-key";

const b64 = (v: string | Buffer) => Buffer.from(v).toString("base64url");
const jwt = (claims: Record<string, unknown>) => {
  const body = `${b64(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64(JSON.stringify({ iss: "supabase", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, ...claims }))}`;
  return `${body}.${createHmac("sha256", JWT_SECRET).update(body).digest("base64url")}`;
};
/** The session cookie the app's sign-in would have set for this person. */
const sessionCookie = (id: string) => {
  const access_token = jwt({ sub: id, role: "authenticated", aud: "authenticated" });
  const session = { access_token, refresh_token: "matrix", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id, aud: "authenticated", role: "authenticated" } };
  return `sb-${new URL(SB).hostname.split(".")[0]}-auth-token=base64-${b64(JSON.stringify(session))}`;
};

const admin = (): Record<string, string> => (SB ? { cookie: sessionCookie(ADMIN_ID) } : { "x-studio-key": STUDIO_KEY });
const notAdmin = (): Record<string, string> => (SB ? { cookie: sessionCookie(USER_ID) } : { "x-studio-key": "wrong-key-of-same-len" });
/** A guest on their own connection. */
const guest = (n: number) => ({ "x-forwarded-for": `203.0.113.${n}` });

let cloud: Cloud;
let app: App;
let app2: App | null = null;
let app3: App | null = null;
const seed = JSON.parse(readFileSync(join(import.meta.dirname, "..", "src", "lib", "library", "seed.json"), "utf8")) as { id: string; name: string; altNames: string[]; region: string; state: string }[];

const appEnv = (extra: Record<string, string> = {}) => ({
  ...cloud.env,
  AI_PER_MINUTE: "6",
  AI_DAILY_LIMIT_GUEST: "50",
  STUDIO_LOCAL_KEY: STUDIO_KEY,
  ...(process.env.NEXT_DIST_DIR ? { NEXT_DIST_DIR: process.env.NEXT_DIST_DIR } : {}),
  ...(SB
    ? { NEXT_PUBLIC_SUPABASE_URL: SB, NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt({ role: "anon" }), SUPABASE_SERVICE_ROLE_KEY: jwt({ role: "service_role" }), PIN_PEPPER: "matrix-pepper" }
    : {}),
  ...extra,
});

const search = (q: string) => app.call("GET", `/api/recipes/search?q=${encodeURIComponent(q)}`);
const discover = (q: string, who = guest(1), on: App = app) => on.call("POST", "/api/recipes/discover", { json: { q }, headers: who });
const calls = () => ({ ...cloud.stats });

before(async () => {
  cloud = await startCloud();
  app = await startApp(appEnv());
});
after(async () => {
  await app?.stop();
  await app2?.stop();
  await app3?.stop();
  await cloud?.close();
});

test("the library holds 200+ recipes with complete data, across every region", async () => {
  const f = (await app.call("GET", "/api/recipes/facets")).body;
  assert.ok(f.total >= 200, `only ${f.total} published recipes`);
  for (const region of ["North", "South", "East", "West", "Central", "North-East"]) assert.ok(f.regions.some((r: { region: string }) => r.region === region), `no recipes for ${region}`);
  assert.ok(f.regions.flatMap((r: { states: unknown[] }) => r.states).length >= 28, "fewer than 28 states and territories");
  for (const course of ["breakfast", "lunch", "dinner", "snack", "dessert", "beverage"]) assert.ok(f.courses.some((c: { key: string }) => c.key === course), `no ${course} recipes`);
  const r = (await app.call("GET", "/api/recipes/dosa")).body.recipe;
  assert.ok(r.ingredients.length >= 3 && r.steps.length >= 3 && r.servings > 0 && r.prepMin + r.cookMin > 0 && r.state && r.cuisine);
  const page = (await app.call("GET", "/api/recipes?region=South&state=Kerala&limit=100")).body;
  assert.ok(page.total >= 5 && page.items.every((c: { state: string }) => c.state === "Kerala"));
  assert.deepEqual(calls(), { ai: 0, search: 0, photo: 0 });
});

test("1. existing recipe → served from the database, zero AI calls", async () => {
  const before = calls();
  const found = (await search("Hyderabadi Chicken Dum Biryani")).body;
  assert.equal(found.outcome, "one");
  assert.equal(found.matches[0].recipe.id, "hyderabadi-chicken-dum-biryani");
  const full = await app.call("GET", "/api/recipes/hyderabadi-chicken-dum-biryani");
  assert.equal(full.status, 200);
  assert.equal(full.body.recipe.source, "library");
  // Even when the discovery route is asked directly, a dish we have never reaches the model.
  const d = await discover("hyderabadi chicken dum biryani");
  assert.equal(d.status, 200);
  assert.equal(d.body.from, "library");
  assert.deepEqual(calls(), before);
});

test("2. regional recipes and regional names → database, zero AI calls", async () => {
  const before = calls();
  const cases: [string, string][] = [
    ["Bisi Bele Huli Anna", "bisi-bele-bath"], ["Paalappam", "appam"], ["Puttum Kadalayum", "puttu-with-kadala-curry"], ["Litti", "litti-chokha"],
    ["Suralichi Vadi", "khandvi"], ["Thugpa", "thukpa"], ["Kali Dal", "dal-makhani"], ["Nylon Khaman", "khaman-dhokla"],
  ];
  for (const [typed, id] of cases) {
    const found = (await search(typed)).body;
    assert.equal(found.matches[0]?.recipe.id, id, `"${typed}" → ${JSON.stringify(found.matches.map((m: { recipe: { id: string } }) => m.recipe.id))}`);
    assert.equal((await discover(typed)).body.from, "library", typed);
  }
  // One recipe from every region, looked up by its own name.
  for (const region of ["North", "South", "East", "West", "Central", "North-East"]) {
    const r = seed.find((s) => s.region === region)!;
    const found = (await search(r.name)).body;
    assert.ok(found.matches.some((m: { recipe: { id: string } }) => m.recipe.id === r.id), `${r.name} (${region}) not found by name`);
  }
  assert.deepEqual(calls(), before);
});

test("3. spelling variations and transliterations are found", async () => {
  const before = calls();
  const cases: [string, string][] = [
    ["bisibelebath", "bisi-bele-bath"], ["bisi bele baath", "bisi-bele-bath"], ["BISI BELE BHATH", "bisi-bele-bath"], ["pav bhaaji", "pav-bhaji"], ["pao bhaji", "pav-bhaji"],
    ["daal makhni", "dal-makhani"], ["idly", "idli"], ["masala dosai", "dosa"], ["hyderabadi biriyani", "hyderabadi-chicken-dum-biryani"], ["how to make pav bhaji recipe", "pav-bhaji"],
    ["thupka", "thukpa"], ["momo", "momos"],
  ];
  for (const [typed, id] of cases) {
    const found = (await search(typed)).body;
    assert.equal(found.matches[0]?.recipe.id, id, `"${typed}" → ${JSON.stringify(found.matches.map((m: { recipe: { id: string } }) => m.recipe.id))}`);
  }
  // Broad words show the variations instead of guessing one; unrelated words match nothing.
  assert.equal((await search("biryani")).body.outcome, "many");
  assert.equal((await search("dosa")).body.outcome, "many");
  assert.equal((await search("pizza")).body.outcome, "none");
  assert.deepEqual(calls(), before);
});

let khowSueyId = "";

test("4. missing recipe → the database is checked, then AI researches and writes it; saved as pending review", async () => {
  const before = calls();
  assert.equal((await search("Burmese Khow Suey")).body.outcome, "none");
  assert.deepEqual(calls(), before, "searching never calls AI");

  const d = await discover("Burmese Khow Suey");
  assert.equal(d.status, 200, JSON.stringify(d.body));
  assert.equal(d.body.from, "ai");
  const r = d.body.recipe;
  khowSueyId = r.id;
  assert.equal(r.origin, "ai");
  assert.equal(r.status, "pending_review");
  assert.ok(r.ingredients.length >= 3 && r.steps.length >= 3);
  assert.ok(r.sources.length >= 1 && r.sources[0].url.startsWith("https://"), "sources are shown");
  assert.ok(r.image && /CC BY-SA/.test(r.image.license) && r.image.attribution.includes("Example Photographer") && r.image.href.includes("commons.wikimedia.org"), "photo has licence and attribution");
  assert.equal(calls().ai, before.ai + 1, "exactly one model call");
  assert.ok(calls().search > before.search, "researched with the search service");

  // It is in the library now, clearly marked, and can be opened and saved by id.
  const saved = await app.call("GET", `/api/recipes/${r.id}`);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.recipe.status, "pending_review");
  const queue = (await app.call("GET", "/api/recipes?status=pending_review")).body;
  assert.ok(queue.items.some((c: { id: string }) => c.id === r.id));
  assert.ok(!(await app.call("GET", "/api/recipes?limit=120")).body.items.some((c: { id: string }) => c.id === r.id), "not listed among curated recipes");
});

test("5. the generated recipe searched again → cached copy from the database, zero new AI calls", async () => {
  const before = calls();
  for (const typed of ["Burmese Khow Suey", "khow suey", "Khao Suey", "burmese khow suey recipe"]) {
    const found = (await search(typed)).body;
    assert.equal(found.matches[0]?.recipe.id, khowSueyId, typed);
    assert.equal(found.matches[0].recipe.status, "pending_review");
    const d = await discover(typed, guest(2));
    assert.equal(d.body.from, "library", typed);
    assert.equal(d.body.recipe.id, khowSueyId);
  }
  assert.deepEqual(calls(), before);
});

test("6. AI unavailable + existing recipe → works normally", async () => {
  cloud.mode.ai = "down";
  cloud.mode.search = "down";
  try {
    const before = calls();
    assert.equal((await search("masala dosa")).body.matches[0].recipe.id, "dosa");
    assert.equal((await app.call("GET", "/api/recipes/dosa")).status, 200);
    assert.equal((await discover("Masala Dosa")).body.from, "library");
    assert.equal((await discover("khow suey")).body.recipe.id, khowSueyId, "an AI recipe saved earlier still opens");
    assert.equal((await app.call("GET", "/api/recipes/facets")).status, 200);
    assert.deepEqual(calls(), before);
  } finally {
    cloud.mode.ai = "ok";
    cloud.mode.search = "ok";
  }
});

test("7. AI unavailable + missing recipe → friendly message, retry offered, nothing invented, app keeps working", async () => {
  cloud.mode.ai = "down";
  const failed = await discover("Laksa", guest(3));
  assert.equal(failed.status, 503);
  assert.ok(["unavailable", "busy"].includes(failed.body.code));
  assert.equal(failed.body.retry, true);
  assert.match(failed.body.error, /try again/i);
  assert.equal((await search("laksa")).body.outcome, "none", "no recipe was made up");
  assert.equal((await app.call("GET", "/api/recipes/dosa")).status, 200, "the rest of the app still works");

  // The search service down as well: still no invented recipe, and the model is not even asked.
  cloud.mode.ai = "ok";
  cloud.mode.search = "down";
  const before = calls().ai;
  const noResearch = await discover("Minestrone", guest(3));
  assert.equal(noResearch.status, 503);
  assert.equal(noResearch.body.retry, true);
  assert.equal(calls().ai, before, "without references the model is never asked to write a recipe");
  cloud.mode.search = "ok";

  // Retry once the services are back.
  const retried = await discover("Laksa", guest(3));
  assert.equal(retried.status, 200, JSON.stringify(retried.body));
  assert.equal(retried.body.from, "ai");
});

test("7b. something that is not a dish → 'not found', no AI call, no retry loop", async () => {
  const before = calls().ai;
  const d = await discover("Blorptang Zizzle", guest(4));
  assert.equal(d.status, 404);
  assert.equal(d.body.code, "not_found");
  assert.equal(d.body.retry, false);
  assert.equal(calls().ai, before);
});

test("8. quota exhausted → graceful message; the library keeps working", async () => {
  cloud.mode.ai = "quota";
  try {
    const d = await discover("Pad Thai", guest(5));
    assert.equal(d.status, 429);
    assert.equal(d.body.code, "quota");
    assert.match(d.body.error, /allowance/i);
    assert.equal((await search("pad thai")).body.outcome, "none");
    assert.equal((await search("idli")).body.matches[0].recipe.id, "idli");
  } finally {
    cloud.mode.ai = "ok";
  }

  // Our own daily budget: once today's estimated use reaches it, the provider is not called at all.
  app2 = await startApp(appEnv({ AI_DAILY_NEURON_BUDGET: "1" }));
  const first = await discover("Ratatouille", guest(6), app2);
  const usedBudget = first.status === 429; // true when earlier tests already used today's budget (shared database)
  if (!usedBudget) assert.equal(first.body.from, "ai", JSON.stringify(first.body));
  const before = calls().ai;
  const second = await discover("Falafel", guest(6), app2);
  assert.equal(second.status, 429, JSON.stringify(second.body));
  assert.equal(second.body.code, "quota");
  assert.equal(calls().ai, before, "over budget: the model was not called");
  assert.equal((await app2.call("GET", "/api/recipes/search?q=idli")).body.matches[0].recipe.id, "idli");
});

test("8b. one person cannot flood the AI helper (per-minute limit)", async () => {
  const results = [];
  for (let n = 0; n < 8; n++) results.push(await discover(`Zzqx Flurble ${n}`, guest(7)));
  assert.ok(results.slice(0, 6).every((r) => r.status === 404), "the first requests are answered normally");
  assert.equal(results[7].status, 429);
  assert.equal(results[7].body.code, "limit");
});

test("9. two people search the same missing dish at once → written once", async () => {
  const before = calls().ai;
  cloud.mode.aiDelayMs = 1200;
  try {
    // With a shared database, the two requests go to two different servers, so the lock that
    // matters is the one in the database.
    if (SB) app3 = await startApp(appEnv());
    const second = app3 ?? app;
    const [a, b] = await Promise.all([discover("Shakshuka", guest(8)), discover("shakshuka", guest(9), second)]);
    assert.equal(a.status, 200, JSON.stringify(a.body));
    assert.equal(b.status, 200, JSON.stringify(b.body));
    assert.equal(a.body.recipe.id, b.body.recipe.id, "both got the same recipe");
    assert.deepEqual([a.body.from, b.body.from].sort(), ["ai", "waited"]);
    assert.equal(calls().ai, before + 1, "one model call for two simultaneous requests");
    const all = (await app.call("GET", "/api/recipes?status=pending_review")).body.items.filter((c: { name: string }) => /shakshuka/i.test(c.name));
    assert.equal(all.length, 1, "one copy in the library");
  } finally {
    cloud.mode.aiDelayMs = 0;
  }
});

test("10. Recipe Studio is admin-only; an admin approves the AI recipe → published", async () => {
  const path = `/api/studio/recipes/${khowSueyId}`;
  assert.equal((await app.call("PATCH", path, { json: { action: "approve" } })).status, 403, "no credentials");
  assert.equal((await app.call("PATCH", path, { json: { action: "approve" }, headers: notAdmin() })).status, 403, "signed in but not an admin");
  assert.equal((await app.call("GET", "/api/studio/recipes", { headers: notAdmin() })).status, 403);
  assert.equal((await app.call("GET", `/api/recipes/${khowSueyId}`)).body.recipe.status, "pending_review", "still pending after refused attempts");

  const queue = await app.call("GET", "/api/studio/recipes?status=pending_review", { headers: admin() });
  assert.equal(queue.status, 200, JSON.stringify(queue.body));
  const waiting = queue.body.items.find((r: { id: string }) => r.id === khowSueyId);
  assert.ok(waiting, "the AI recipe is in the review queue");
  assert.equal(waiting.requestedQuery, "Burmese Khow Suey");
  const open = await app.call("GET", path, { headers: admin() });
  assert.equal(open.status, 200);
  assert.ok(open.body.recipe.sources.length >= 1 && open.body.recipe.aiModel, "its sources and the model that wrote it are there to review");

  const approved = await app.call("PATCH", path, { json: { action: "approve" }, headers: admin() });
  assert.equal(approved.status, 200, JSON.stringify(approved.body));
  assert.equal(approved.body.recipe.status, "published");
  assert.ok(approved.body.recipe.reviewedAt);
});

test("11. the approved recipe searched again → a normal database recipe, zero AI calls", async () => {
  const before = calls();
  const found = (await search("khow suey")).body;
  assert.equal(found.matches[0].recipe.id, khowSueyId);
  assert.equal(found.matches[0].recipe.status, "published");
  assert.equal(found.matches[0].recipe.origin, "ai");
  assert.equal((await discover("Burmese Khow Suey", guest(10))).body.from, "library");
  assert.ok((await app.call("GET", "/api/recipes?origin=ai")).body.items.some((c: { id: string }) => c.id === khowSueyId), "listed with the approved AI discoveries");
  assert.ok(!(await app.call("GET", "/api/recipes?status=pending_review")).body.items.some((c: { id: string }) => c.id === khowSueyId), "no longer awaiting review");
  assert.deepEqual(calls(), before);
});

test("Recipe Studio: add, detect duplicates, edit, unpublish, bulk import, photo with attribution", async () => {
  const before = calls().ai;
  const recipe = {
    name: "Matrix Test Tomato Bath", altNames: ["Matrix Tamatar Bath"], region: "South", state: "Karnataka", cuisine: "Karnataka", courses: ["breakfast"], tags: ["rice"], diet: "veg",
    description: "A test recipe added by the acceptance tests.", prepMin: 10, cookMin: 20, servings: 4, difficulty: "Easy",
    ingredients: [{ name: "Rice", qty: 2, unit: "cups" }, { name: "Tomato", qty: 4, unit: "" }, { name: "Mustard seeds", qty: 1, unit: "tsp" }],
    steps: [{ text: "Wash the rice and soak it for fifteen minutes, then drain well." }, { text: "Splutter the mustard seeds in hot oil and cook the tomato until soft." }, { text: "Add rice and water, cover and cook until the grains are tender." }],
  };
  const made = await app.call("POST", "/api/studio/recipes", { json: { recipe, status: "published" }, headers: admin() });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  const id = made.body.recipe.id;
  assert.equal((await search("matrix tamatar bath")).body.matches[0]?.recipe.id, id, "searchable straight away, by its other name too");

  const dup = await app.call("POST", "/api/studio/recipes", { json: { recipe: { ...recipe, name: "Matrix Test Tomato Baath" }, status: "published" }, headers: admin() });
  assert.equal(dup.status, 409);
  assert.ok(dup.body.duplicates.some((d: { id: string }) => d.id === id));
  const bad = await app.call("POST", "/api/studio/recipes", { json: { recipe: { ...recipe, name: "Matrix Broken", steps: [] }, status: "published" }, headers: admin() });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.problems.length >= 1);

  const edited = await app.call("PATCH", `/api/studio/recipes/${id}`, { json: { recipe: { ...recipe, cookMin: 25 } }, headers: admin() });
  assert.equal(edited.status, 200, JSON.stringify(edited.body));
  assert.equal((await app.call("GET", `/api/recipes/${id}`)).body.recipe.cookMin, 25);

  // Upload a photograph with its credit.
  const jpeg = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64");
  const form = new FormData();
  form.set("file", new File([jpeg], "bath.jpg", { type: "image/jpeg" }));
  form.set("creator", "Matrix Tester");
  form.set("license", "Own work");
  const photo = await app.call("POST", `/api/studio/recipes/${id}/photo`, { form, headers: admin() });
  assert.equal(photo.status, 200, JSON.stringify(photo.body));
  assert.equal(photo.body.recipe.image.creator, "Matrix Tester");
  assert.ok(photo.body.recipe.image.storagePath, "kept in our own storage");
  const shown = (await app.call("GET", `/api/recipes/${id}`)).body.recipe.image;
  assert.match(shown.attribution, /Matrix Tester/);
  assert.equal((await fetch(shown.src.startsWith("http") ? shown.src : app.url + shown.src)).status, 200, "the stored photo loads");
  const refused = new FormData();
  refused.set("file", new File([jpeg], "x.jpg", { type: "image/jpeg" }));
  refused.set("creator", "Someone");
  refused.set("license", "CC BY-NC 4.0");
  assert.equal((await app.call("POST", `/api/studio/recipes/${id}/photo`, { form: refused, headers: admin() })).status, 400, "a non-commercial licence is refused");
  const notImage = new FormData();
  notImage.set("file", new File([Buffer.from("<script>alert(1)</script>")], "x.jpg", { type: "image/jpeg" }));
  notImage.set("creator", "Someone");
  assert.equal((await app.call("POST", `/api/studio/recipes/${id}/photo`, { form: notImage, headers: admin() })).status, 415, "a file that is not an image is refused");

  const off = await app.call("PATCH", `/api/studio/recipes/${id}`, { json: { action: "unpublish" }, headers: admin() });
  assert.equal(off.body.recipe.status, "unpublished");
  assert.ok(!(await search("matrix test tomato bath")).body.matches.some((m: { recipe: { id: string } }) => m.recipe.id === id), "unpublished recipes are not searchable");
  assert.equal((await app.call("GET", `/api/recipes/${id}`)).status, 404);

  const dry = await app.call("POST", "/api/studio/import", { json: { dryRun: true, status: "published", recipes: [{ ...recipe, name: "Matrix Import One", altNames: [] }, { ...recipe, name: "Masala Dosa", altNames: [] }, { name: "Matrix Broken Two" }] }, headers: admin() });
  assert.equal(dry.status, 200, JSON.stringify(dry.body));
  assert.deepEqual([dry.body.imported.length, dry.body.duplicates.length, dry.body.invalid.length], [1, 1, 1]);
  assert.equal((await search("matrix import one")).body.outcome, "none", "a check saves nothing");
  const real = await app.call("POST", "/api/studio/import", { json: { dryRun: false, status: "published", recipes: [{ ...recipe, name: "Matrix Import One", altNames: [] }] }, headers: admin() });
  assert.equal(real.body.imported.length, 1);
  assert.equal((await search("matrix import one")).body.matches[0]?.recipe.id, real.body.imported[0].id);
  assert.equal((await app.call("POST", "/api/studio/import", { json: { recipes: [recipe] } })).status, 403);

  const usage = await app.call("GET", "/api/studio/usage", { headers: admin() });
  assert.equal(usage.status, 200);
  assert.ok(usage.body.usage.calls >= 2 && usage.body.usage.neurons > 0, "AI use is tracked");
  assert.equal(calls().ai, before, "Studio work uses no AI");
});

test("meal ideas come from the library first; the model is not asked when the kitchen already fits recipes", async () => {
  const before = calls().ai;
  const pantry = ["Rice", "Toor dal", "Onion", "Tomato", "Potato", "Curd", "Lemon", "Urad dal", "Green peas", "Carrot", "Wheat flour", "Besan", "Milk", "Eggs", "Paneer", "Coconut", "Poha", "Semolina", "Peanuts", "Cabbage"].map((name) => ({ name }));
  const res = await app.call("POST", "/api/ai/ideas", { json: { mode: "pantry", pantry, prefs: {}, timeMin: null }, headers: guest(11) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.ideas.length, 3);
  assert.equal(res.body.from, "library");
  assert.ok(res.body.ideas.every((i: { recipe: { source: string; steps: unknown[] } }) => i.recipe.source === "library" && i.recipe.steps.length >= 3));
  assert.equal(calls().ai, before);
});
