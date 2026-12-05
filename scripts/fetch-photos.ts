/*
 * Finds a photograph we are allowed to show for every library recipe that has none.
 *
 *   npm run library:photos                   look up photos, write data/library/photos.json
 *   npm run library:photos -- --limit 40     only the first 40 recipes still without one
 *   npm run library:photos -- --store        also copy each photo into Supabase Storage
 *   npm run library:photos -- --push         also set the photo on recipes in Supabase that have none
 *
 * Sources and rules are those of src/lib/library/photos.ts: Wikimedia Commons, then Openverse;
 * only CC0, public domain, CC BY and CC BY-SA; the photo's own title or description must name
 * the dish. A recipe with no such photo keeps the app's default picture. Nothing is guessed.
 *
 * Safe to run again: recipes that already have an entry in photos.json are skipped, and
 * --push never replaces a photograph that is already on a recipe (for example one uploaded
 * in Recipe Studio).
 *
 * After it finishes, run `npm run library:build` so the bundled library carries the photos.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_PHOTO_SOURCES, downloadPhoto, findLicensedPhoto, type PhotoReport, type PhotoSources } from "../src/lib/library/photos";
import type { LibraryImage, LibraryRecipe } from "../src/lib/library/types";

const SEED = "src/lib/library/seed.json";
const OUT = "data/library/photos.json";
const REJECTS = "data/library/photo-rejects.json";
const BUCKET = "recipe-photos";
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const sources: PhotoSources = {
  commonsUrl: (process.env.COMMONS_BASE_URL ?? "").trim().replace(/\/+$/, "") || DEFAULT_PHOTO_SOURCES.commonsUrl,
  openverseUrl: (process.env.OPENVERSE_BASE_URL ?? "").trim().replace(/\/+$/, "") || DEFAULT_PHOTO_SOURCES.openverseUrl,
  userAgent: process.env.BOT_USER_AGENT?.trim() || DEFAULT_PHOTO_SOURCES.userAgent,
  // A source that says "too many requests, come back in N seconds" is waited for, up to this long per request.
  patienceMs: 90_000,
};

function supabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("--store and --push need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.");
    process.exit(1);
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Copy the photo into our own bucket so it keeps loading. Keeps the source's address if that fails. */
async function store(db: SupabaseClient, id: string, image: LibraryImage): Promise<LibraryImage> {
  const file = await downloadPhoto(image.url, sources.userAgent);
  if (!file) {
    console.error(`  ${id}: could not download the photo; keeping the source's own address`);
    return image;
  }
  const ext = file.mime === "image/png" ? "png" : file.mime === "image/webp" ? "webp" : "jpg";
  const path = `library/${id}-${createHash("sha256").update(image.url).digest("hex").slice(0, 10)}.${ext}`;
  const bucket = db.storage.from(BUCKET);
  const { error } = await bucket.upload(path, file.bytes, { contentType: file.mime, upsert: true, cacheControl: "31536000" });
  if (error) {
    console.error(`  ${id}: could not store the photo (${error.message}); keeping the source's own address`);
    return image;
  }
  return { ...image, url: bucket.getPublicUrl(path).data.publicUrl, storagePath: path };
}

async function main() {
  const library = JSON.parse(readFileSync(SEED, "utf8")) as LibraryRecipe[];
  const photos: Record<string, LibraryImage> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  const known = new Set(library.map((r) => r.id));
  for (const id of Object.keys(photos)) if (!known.has(id)) delete photos[id];

  const db = flag("--store") || flag("--push") ? supabase() : null;
  const limit = Number(value("--limit") ?? 0) || Infinity;
  // Photos a person looked at and turned down (wrong dish, meat on a vegetarian dish...). Those
  // recipes are not looked up again automatically: the search would find the same picture.
  // Remove a recipe from photo-rejects.json, or add a photo in Recipe Studio, to change that.
  const rejected: Record<string, { sourceUrl: string; why: string }> = existsSync(REJECTS) ? JSON.parse(readFileSync(REJECTS, "utf8")) : {};
  const todo = library.filter((r) => !photos[r.id] && !rejected[r.id]).slice(0, limit);
  console.log(`${library.length} recipes, ${Object.keys(photos).length} already have a photo, looking up ${todo.length}.`);

  const missed: string[] = [];
  const unchecked: string[] = [];
  let found = 0;
  // One at a time with a pause: Wikimedia and Openverse ask automated clients to go gently.
  for (const r of todo) {
    const names = [r.photoQuery, r.name, ...r.altNames.slice(0, 1)].filter(Boolean);
    const report: PhotoReport = { limited: new Set() };
    let image = await findLicensedPhoto(names, sources, report);
    if (image) {
      if (db && flag("--store")) image = await store(db, r.id, image);
      photos[r.id] = image;
      found++;
      console.log(`  ${r.name}: ${image.source}, ${image.license}, ${image.creator}`);
      if (found % 10 === 0) writeFileSync(OUT, JSON.stringify(photos, null, 1));
    } else if (report.limited.size) {
      // Not the same as "no photo exists": a source would not answer. Left for the next run.
      unchecked.push(r.name);
    } else {
      missed.push(r.name);
    }
    await pause(700);
  }

  const sorted = Object.fromEntries(Object.entries(photos).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(OUT, JSON.stringify(sorted, null, 1));
  console.log(`\n${found} new photo(s). ${Object.keys(sorted).length} of ${library.length} recipes now have one. Written to ${OUT}.`);
  if (missed.length) console.log(`No usable photo for ${missed.length}: ${missed.sort().join(", ")}`);
  if (unchecked.length) console.log(`Not fully checked for ${unchecked.length} (a source was limiting requests; run again later): ${unchecked.sort().join(", ")}`);

  if (db && flag("--push")) {
    let set = 0;
    for (const [id, image] of Object.entries(sorted)) {
      const { error, count } = await db
        .from("library_recipes")
        .update(
          {
            image_url: image.url,
            image_storage_path: image.storagePath,
            image_source: image.source,
            image_source_url: image.sourceUrl,
            image_creator: image.creator,
            image_license: image.license,
            image_license_url: image.licenseUrl,
            image_attribution: image.attribution,
          },
          { count: "exact" },
        )
        .eq("id", id)
        .is("image_url", null);
      if (error) {
        console.error(`Supabase: ${id}: ${error.message}`);
        process.exit(1);
      }
      set += count ?? 0;
    }
    console.log(`Supabase: photo set on ${set} recipe(s); recipes that already had one were left alone.`);
  }
  console.log("Next: npm run library:build");
}

main();
