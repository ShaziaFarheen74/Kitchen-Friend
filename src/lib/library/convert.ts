import type { Recipe, RecipeImage } from "@/lib/types";
import { searchFields } from "./schema";
import type { LibraryCard, LibraryImage, LibraryRecipe } from "./types";

/* Conversions between the library record, the app's Recipe, list cards and database rows. */

export function toImage(img: LibraryImage | null): RecipeImage | null {
  if (!img) return null;
  const who = img.creator ? `Photo: ${img.creator}` : `Photo: ${img.source}`;
  // Wikimedia now hands out thumbnails on thumb.wikimedia.org; the same file is also at the
  // long-standing upload.wikimedia.org address, which the screens try if the first will not load.
  const alt = img.url.replace(/^https:\/\/thumb\.wikimedia\.org\//, "https://upload.wikimedia.org/");
  return {
    src: img.url,
    ...(alt !== img.url ? { thumb: alt } : {}),
    credit: `${who.slice(0, 44)}${img.license ? ` · ${img.license}` : ""}`,
    href: img.sourceUrl || img.url,
    creator: img.creator,
    license: img.license,
    licenseUrl: img.licenseUrl,
    source: img.source,
    attribution: img.attribution,
  };
}

/** The library record as the Recipe the screens already know how to show. */
export function toRecipe(r: LibraryRecipe): Recipe {
  return {
    id: r.id,
    name: r.name,
    // Only the recipe's own licensed photograph; otherwise the plain placeholder, never a picture of another dish.
    photoKey: "",
    image: toImage(r.image),
    sources: r.sources,
    cuisine: r.cuisine || r.state || r.region,
    diet: r.diet,
    prepMin: r.prepMin,
    cookMin: r.cookMin,
    difficulty: r.difficulty,
    servings: r.servings,
    ingredients: r.ingredients,
    equipment: r.equipment,
    tips: r.tips,
    why: r.description,
    steps: r.steps,
    nutrition: r.nutrition,
    source: "library",
    complete: true,
    altNames: r.altNames,
    region: r.region,
    state: r.state,
    courses: r.courses,
    tags: r.tags,
    description: r.description,
    origin: r.origin,
    status: r.status,
  };
}

export function toCard(r: LibraryRecipe): LibraryCard {
  const image = toImage(r.image);
  return {
    id: r.id,
    name: r.name,
    altNames: r.altNames,
    region: r.region,
    state: r.state,
    cuisine: r.cuisine,
    courses: r.courses,
    tags: r.tags,
    diet: r.diet,
    description: r.description,
    totalMin: r.prepMin + r.cookMin,
    difficulty: r.difficulty,
    // Only the recipe's own licensed photograph; otherwise the plain placeholder, never a picture of another dish.
    photoKey: "",
    image: image ? { src: image.src, thumb: image.thumb, credit: image.credit, href: image.href } : null,
    origin: r.origin,
    status: r.status,
  };
}

/* ------------------------------------------------------------------ database rows */

export type LibraryRow = Record<string, unknown>;

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function rowToLibrary(row: LibraryRow): LibraryRecipe {
  const url = str(row.image_url);
  return {
    id: str(row.id),
    name: str(row.name),
    altNames: arr<string>(row.alt_names),
    region: (str(row.region) || "Other") as LibraryRecipe["region"],
    state: str(row.state),
    cuisine: str(row.cuisine),
    courses: arr<string>(row.courses),
    tags: arr<string>(row.tags),
    diet: (str(row.diet) || "veg") as LibraryRecipe["diet"],
    description: str(row.description),
    prepMin: Number(row.prep_min) || 0,
    cookMin: Number(row.cook_min) || 0,
    servings: Number(row.servings) || 4,
    difficulty: (str(row.difficulty) || "Easy") as LibraryRecipe["difficulty"],
    ingredients: arr(row.ingredients),
    equipment: arr(row.equipment),
    steps: arr(row.steps),
    tips: arr(row.tips),
    nutrition: (row.nutrition as LibraryRecipe["nutrition"]) ?? null,
    sources: arr(row.sources),
    photoQuery: str(row.photo_query),
    image: url
      ? {
          url,
          storagePath: (row.image_storage_path as string | null) ?? null,
          source: str(row.image_source),
          sourceUrl: str(row.image_source_url),
          creator: str(row.image_creator),
          license: str(row.image_license),
          licenseUrl: str(row.image_license_url),
          attribution: str(row.image_attribution),
        }
      : null,
    origin: (str(row.origin) || "curated") as LibraryRecipe["origin"],
    status: (str(row.status) || "draft") as LibraryRecipe["status"],
    requestedQuery: (row.requested_query as string | null) ?? null,
    aiModel: (row.ai_model as string | null) ?? null,
    reviewNote: (row.review_note as string | null) ?? null,
    createdBy: (row.created_by as string | null) ?? null,
    reviewedBy: (row.reviewed_by as string | null) ?? null,
    reviewedAt: (row.reviewed_at as string | null) ?? null,
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

/** Every column of a library row, with the search columns derived from the names. */
export function libraryToRow(r: LibraryRecipe): LibraryRow {
  const s = searchFields(r.name, r.altNames);
  return {
    id: r.id,
    name: r.name,
    alt_names: r.altNames,
    name_key: s.nameKey,
    search_keys: s.searchKeys,
    search_tokens: s.searchTokens,
    keys_text: s.keysText,
    region: r.region,
    state: r.state,
    cuisine: r.cuisine,
    courses: r.courses,
    tags: r.tags,
    diet: r.diet,
    description: r.description,
    prep_min: r.prepMin,
    cook_min: r.cookMin,
    servings: r.servings,
    difficulty: r.difficulty,
    ingredients: r.ingredients,
    equipment: r.equipment,
    steps: r.steps,
    tips: r.tips,
    nutrition: r.nutrition,
    sources: r.sources,
    photo_query: r.photoQuery,
    image_url: r.image?.url ?? null,
    image_storage_path: r.image?.storagePath ?? null,
    image_source: r.image?.source ?? null,
    image_source_url: r.image?.sourceUrl ?? null,
    image_creator: r.image?.creator ?? null,
    image_license: r.image?.license ?? null,
    image_license_url: r.image?.licenseUrl ?? null,
    image_attribution: r.image?.attribution ?? null,
    origin: r.origin,
    status: r.status,
    requested_query: r.requestedQuery,
    ai_model: r.aiModel,
    review_note: r.reviewNote,
    created_by: r.createdBy,
    reviewed_by: r.reviewedBy,
    reviewed_at: r.reviewedAt,
    created_at: r.createdAt,
    updated_at: r.updatedAt,
  };
}
