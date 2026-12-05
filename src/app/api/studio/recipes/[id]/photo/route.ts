import { createHash } from "node:crypto";
import { z } from "zod";
import { fail, json, readJson } from "@/lib/http";
import { studio } from "@/lib/library/admin";
import { library } from "@/lib/library/backend";
import { photoFor } from "@/lib/library/discover";
import { allowedLicence } from "@/lib/library/photos";
import { getAny, setPhoto, StudioError } from "@/lib/library/service";
import type { LibraryImage } from "@/lib/library/types";

type Ctx = { params: Promise<{ id: string }> };

const MAX_BYTES = 6 * 1024 * 1024;
/** What the file really is, from its first bytes (not from the name or the browser's claim). */
function sniff(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: "image/webp", ext: "webp" };
  return null;
}

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);

/*
 * Recipe Studio: give a recipe its photograph.
 *  - multipart form with a "file": upload our own photo (or one we have permission to use),
 *    with who took it and under what terms. Stored in Supabase Storage.
 *  - JSON { find: true }: look for an openly licensed photo (Wikimedia Commons, Openverse).
 */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  return studio(req, async () => {
    const recipe = await getAny(id);
    if (!recipe) return fail("That recipe no longer exists.", 404);

    if (!(req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const body = z.object({ find: z.literal(true) }).safeParse(await readJson(req));
      if (!body.success) return fail("That request didn't look right.", 400);
      const found = await photoFor(recipe);
      if (!found) throw new StudioError("No openly licensed photograph of this dish was found. You can upload one instead.", 404);
      return json({ recipe: await setPhoto(id, found) });
    }

    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!form || !(file instanceof File)) return fail("Choose a photo to upload.", 400);
    if (file.size > MAX_BYTES) return fail("That photo is larger than 6 MB. Please choose a smaller one.", 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = sniff(bytes);
    if (!kind) return fail("Photos must be JPEG, PNG or WebP.", 415);

    const creator = text(form, "creator", 80);
    const licence = text(form, "license", 40) || "Own work";
    const own = /^(own work|own|used with permission|all rights reserved)/i.test(licence);
    if (!creator) return fail("Say who took the photo.", 400);
    if (!own && !allowedLicence(licence)) return fail("That licence doesn't allow us to show the photo. Use your own photo, one you have permission for, or one under CC0, CC BY or CC BY-SA.", 400);
    const sourceUrl = text(form, "sourceUrl", 300);
    if (sourceUrl && !/^https:\/\//.test(sourceUrl)) return fail("The source link must start with https://", 400);

    const name = `${id}-${createHash("sha256").update(bytes).digest("hex").slice(0, 12)}.${kind.ext}`;
    const stored = await library().storePhoto(`studio/${name}`, bytes, kind.mime);
    if (!stored) throw new StudioError("The photo couldn't be stored. Please try again.", 502);
    const image: LibraryImage = {
      url: stored.url,
      storagePath: stored.path,
      source: text(form, "source", 60) || "Recipe Studio upload",
      sourceUrl,
      creator,
      license: licence,
      licenseUrl: text(form, "licenseUrl", 300),
      attribution: text(form, "attribution", 300) || `Photo by ${creator}${own ? "" : `, ${licence}`}`,
    };
    return json({ recipe: await setPhoto(id, image) });
  });
}

// Recipe Studio: remove the photograph (the recipe falls back to the default picture).
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  return studio(req, async () => json({ recipe: await setPhoto(id, null) }));
}
