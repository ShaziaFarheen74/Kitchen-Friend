import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

/* Starts the built app (next start) on a free port with the given settings, and talks to it over HTTP. */

export interface App {
  url: string;
  logs: string[];
  call(method: string, path: string, opts?: { json?: unknown; headers?: Record<string, string>; form?: FormData }): Promise<{ status: number; body: any }>;
  stop(): Promise<void>;
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => resolve(port));
    });
  });

export async function startApp(env: Record<string, string>): Promise<App> {
  const port = await freePort();
  const logs: string[] = [];
  const child: ChildProcess = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: join(import.meta.dirname, "..", ".."),
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", NODE_ENV: "production", LIBRARY_LOCAL_DIR: mkdtempSync(join(tmpdir(), "skf-lib-")), ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (d) => logs.push(String(d)));
  child.stderr?.on("data", (d) => logs.push(String(d)));
  const url = `http://127.0.0.1:${port}`;
  const started = Date.now();
  for (;;) {
    if (child.exitCode != null) throw new Error(`the app stopped while starting:\n${logs.join("")}`);
    const ok = await fetch(`${url}/api/auth/session`).then((r) => r.ok, () => false);
    if (ok) break;
    if (Date.now() - started > 60_000) throw new Error(`the app did not start:\n${logs.join("")}`);
    await new Promise((r) => setTimeout(r, 250));
  }
  return {
    url,
    logs,
    async call(method, path, opts = {}) {
      const res = await fetch(url + path, {
        method,
        headers: { ...(opts.json !== undefined ? { "Content-Type": "application/json" } : {}), ...opts.headers },
        body: opts.form ?? (opts.json !== undefined ? JSON.stringify(opts.json) : undefined),
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    },
    stop: () =>
      new Promise<void>((resolve) => {
        if (child.exitCode != null) return resolve();
        child.once("exit", () => resolve());
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 4000).unref();
      }),
  };
}
