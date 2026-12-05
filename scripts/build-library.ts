/*
 * Builds the recipe library from data/library/*.json plus the recipes bundled with the app.
 *
 *   npm run library:build                      validate, check duplicates, write src/lib/library/seed.json
 *   npm run library:build -- --sql out.sql     also write SQL that seeds a Supabase project (safe to re-run)
 *   npm run library:seed                       also insert into the Supabase project in .env.local
 *                                              (existing rows are left alone; add --update to overwrite curated ones)
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { catalogAsLibrary } from "../src/lib/library/catalog-meta";
import { libraryToRow, toImage } from "../src/lib/library/convert";
import { likelySameDish } from "../src/lib/library/match";
import { checkRecipe, inputToLibrary } from "../src/lib/library/schema";
import type { LibraryImage, LibraryRecipe } from "../src/lib/library/types";

const DIR = "data/library";
const STAMP = "2026-12-05T00:00:00.000Z";
const QUOTE = "$" + "seed" + "$";
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

async function main() {
  const problems: string[] = [];
  const library: LibraryRecipe[] = catalogAsLibrary();
  // The recipes built into the app go through the same checks as every other recipe.
  for (const r of library) {
    const { name, altNames, region, state, cuisine, courses, tags, diet, description, prepMin, cookMin, servings, difficulty, ingredients, equipment, steps, tips, nutrition, photoQuery, sources } = r;
    const checked = checkRecipe({ name, altNames, region, state, cuisine, courses, tags, diet, description, prepMin, cookMin, servings, difficulty, ingredients, equipment, steps, tips, nutrition, photoQuery, sources });
    if (!checked.ok) problems.push(...checked.problems.map((p) => `built-in ${r.id}: ${p}`));
  }

  for (const file of readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "photos.json" && f !== "photo-rejects.json").sort()) {
    const list = JSON.parse(readFileSync(join(DIR, file), "utf8")) as unknown[];
    for (const raw of list) {
      const label = `${file}: ${(raw as { slug?: string }).slug ?? "?"}`;
      const checked = checkRecipe(raw);
      if (!checked.ok) {
        problems.push(...checked.problems.map((p) => `${label}: ${p}`));
        continue;
      }
      const rec = { ...inputToLibrary(checked.recipe, { origin: "curated", status: "published" }), createdAt: STAMP, updatedAt: STAMP };
      if (library.some((r) => r.id === rec.id)) problems.push(`${label}: id already used`);
      library.push(rec);
    }
  }

  // Two entries for the same dish would make search ambiguous, so they are an error.
  for (let i = 0; i < library.length; i++)
    for (let j = i + 1; j < library.length; j++)
      if (likelySameDish(library[i], library[j])) problems.push(`duplicate dish: "${library[i].name}" (${library[i].id}) and "${library[j].name}" (${library[j].id})`);

  if (problems.length) {
    console.error(problems.join("\n"));
    console.error(`\n${problems.length} problem(s). Nothing written.`);
    process.exit(1);
  }

  // Photographs found by scripts/fetch-photos.ts (licence-checked), keyed by recipe id.
  const photosFile = join(DIR, "photos.json");
  const photos: Record<string, LibraryImage> = existsSync(photosFile) ? JSON.parse(readFileSync(photosFile, "utf8")) : {};
  for (const r of library) if (photos[r.id]) r.image = photos[r.id];

  library.sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync("src/lib/library/seed.json", JSON.stringify(library));
  // The recipes built into the app are shown on some screens straight from the app's own files;
  // give those screens the same licensed photographs (and nothing else).
  const builtIn = Object.fromEntries(catalogAsLibrary().filter((r) => photos[r.id]).map((r) => [r.id, toImage(photos[r.id])]));
  writeFileSync("src/lib/data/catalog-images.json", JSON.stringify(builtIn, null, 1) + "\n");

  const count = (key: (r: LibraryRecipe) => string[]) => {
    const m = new Map<string, number>();
    for (const r of library) for (const k of key(r)) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  const line = (rows: [string, number][]) => rows.map(([k, v]) => `${k} ${v}`).join(", ");
  console.log(`${library.length} recipes written to src/lib/library/seed.json`);
  console.log(`Regions: ${line(count((r) => [r.region]))}`);
  console.log(`States (${count((r) => (r.state ? [r.state] : [])).length}): ${line(count((r) => (r.state ? [r.state] : ["(no single state)"])))}`);
  console.log(`Courses: ${line(count((r) => r.courses))}`);
  console.log(`Diet: ${line(count((r) => [r.diet]))}`);
  console.log(`Tags: ${line(count((r) => r.tags))}`);
  console.log(`With a photograph: ${library.filter((r) => r.image).length}`);

  const rows = library.map(libraryToRow);

  const sqlOut = value("--sql");
  if (sqlOut) {
    const chunks: string[] = ["-- Seeds the recipe library. Safe to run again: recipes that already exist are left untouched.\n"];
    for (let i = 0; i < rows.length; i += 20) {
      const json = JSON.stringify(rows.slice(i, i + 20));
      if (json.includes(QUOTE)) throw new Error("seed data contains the quoting tag");
      chunks.push(
        `insert into public.library_recipes\nselect * from jsonb_populate_recordset(null::public.library_recipes, ${QUOTE}${json}${QUOTE}::jsonb)\non conflict (id) do nothing;\n`,
      );
    }
    writeFileSync(sqlOut, chunks.join("\n"));
    console.log(`SQL written to ${sqlOut} (${chunks.length - 1} statements)`);
  }

  if (flag("--push")) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first.");
      process.exit(1);
    }
    const db = createClient(url, key, { auth: { persistSession: false } });
    const update = flag("--update");
    let done = 0;
    for (let i = 0; i < rows.length; i += 50) {
      const batch = rows.slice(i, i + 50);
      const { error, count: n } = await db.from("library_recipes").upsert(batch, { onConflict: "id", ignoreDuplicates: !update, count: "exact" });
      if (error) {
        console.error(`Seeding failed: ${error.message}`);
        process.exit(1);
      }
      done += n ?? 0;
    }
    console.log(`Supabase: ${done} recipe(s) ${update ? "inserted or updated" : "inserted"}; the rest already existed.`);
  }
}

main();
