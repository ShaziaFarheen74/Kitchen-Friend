import { createHmac, timingSafeEqual } from "node:crypto";
import http from "node:http";

/*
 * A stand-in for the Supabase API gateway, for the local test stack only:
 *   /rest/v1/*     → PostgREST (the same server Supabase runs in front of Postgres)
 *   /auth/v1/user  → who a signed access token belongs to
 *   /storage/v1/*  → an in-memory bucket (upload, public read, delete)
 * Usage: tsx tests/local-supabase/gateway.ts <port> <postgrest-url> <jwt-secret>
 */
const [port, postgrest, secret] = process.argv.slice(2);
const files = new Map<string, { bytes: Buffer; type: string }>();

function claims(token: string): Record<string, unknown> | null {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const want = createHmac("sha256", secret).update(`${h}.${p}`).digest();
  const got = Buffer.from(s, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const c = JSON.parse(Buffer.from(p, "base64url").toString()) as Record<string, unknown>;
  return typeof c.exp === "number" && c.exp < Date.now() / 1000 ? null : c;
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const body = Buffer.concat(chunks);
    const json = (status: number, data: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    const bearer = (req.headers.authorization ?? "").replace(/^Bearer /, "");

    if (url.pathname.startsWith("/rest/v1")) {
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string" && !["host", "connection", "content-length", "apikey"].includes(k)) headers[k] = v;
      const out = await fetch(`${postgrest}${url.pathname.slice("/rest/v1".length) || "/"}${url.search}`, { method: req.method, headers, body: body.length ? body : undefined });
      const keep: Record<string, string> = {};
      for (const k of ["content-type", "content-range", "preference-applied", "location"]) if (out.headers.get(k)) keep[k] = out.headers.get(k)!;
      res.writeHead(out.status, keep);
      return void res.end(Buffer.from(await out.arrayBuffer()));
    }

    if (url.pathname === "/auth/v1/user") {
      const c = claims(bearer);
      if (!c || c.role !== "authenticated" || typeof c.sub !== "string") return json(401, { code: 401, msg: "invalid JWT" });
      return json(200, { id: c.sub, aud: "authenticated", role: "authenticated", email: "", phone: "", app_metadata: {}, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00Z" });
    }
    if (url.pathname.startsWith("/auth/v1")) return json(400, { code: 400, msg: "not available in the local test stack" });

    if (url.pathname.startsWith("/storage/v1/object/public/")) {
      const f = files.get(decodeURIComponent(url.pathname.slice("/storage/v1/object/public/".length)));
      if (!f) return json(404, { error: "not found" });
      res.writeHead(200, { "Content-Type": f.type });
      return void res.end(f.bytes);
    }
    if (url.pathname.startsWith("/storage/v1/object/")) {
      if (claims(bearer)?.role !== "service_role") return json(403, { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" });
      const key = decodeURIComponent(url.pathname.slice("/storage/v1/object/".length));
      if (req.method === "POST" || req.method === "PUT") {
        files.set(key, { bytes: body, type: req.headers["content-type"] ?? "application/octet-stream" });
        return json(200, { Id: key, Key: key });
      }
      if (req.method === "DELETE") {
        const { prefixes = [] } = JSON.parse(body.toString() || "{}") as { prefixes?: string[] };
        for (const p of prefixes) files.delete(`${key}/${p}`);
        return json(200, prefixes.map((name) => ({ name })));
      }
    }
    json(404, { error: "not found" });
  })
  .listen(Number(port), "127.0.0.1", () => console.log(`local Supabase gateway on http://127.0.0.1:${port}`));
