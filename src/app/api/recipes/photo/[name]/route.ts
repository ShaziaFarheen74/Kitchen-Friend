import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { backendEnabled } from "@/lib/env";
import { localDataDir } from "@/lib/library/backend";

// Photos uploaded in Recipe Studio when there is no Supabase Storage (local development).
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (backendEnabled || !/^[a-z0-9][a-z0-9-]{0,80}\.(jpg|png|webp)$/.test(name)) return new Response("Not found", { status: 404 });
  try {
    const bytes = await readFile(join(localDataDir(), "photos", name));
    const type = name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
