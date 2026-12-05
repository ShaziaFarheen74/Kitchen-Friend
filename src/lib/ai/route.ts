import "server-only";
import type { z } from "zod";
import { fail, json, readJson } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";
import { AI_MESSAGES, AiError, aiEnabled } from "./llm";
import { subjectFor, underDailyLimit, withUsage, withinRate } from "./usage";

/** HTTP status for each kind of AI failure. The message is always safe to show. */
export function aiFailure(e: unknown) {
  const err = e instanceof AiError ? e : new AiError("unavailable", AI_MESSAGES.unavailable);
  if (!(e instanceof AiError)) console.error("AI route: unexpected failure", e);
  const status = { quota: 429, limit: 429, busy: 503, unavailable: 503, not_found: 404, no_vision: 501, invalid: 502, truncated: 502 }[err.code] ?? 502;
  return fail(err.message, status, { code: err.code, retry: err.code !== "not_found" && err.code !== "no_vision" });
}

/**
 * Shared wrapper for the assistant routes under /api/ai/*:
 * validate input → built-in answer when AI is off → rate and daily limits → run → JSON.
 *
 * `local` lets a route answer from the recipe library or built-in knowledge without calling
 * the model at all. It runs first; returning null means "this one needs the model".
 */
export function aiRoute<I extends z.ZodType, R>(opts: {
  feature: string;
  input: I;
  run: (input: z.infer<I>) => Promise<R>;
  /** Answer when no AI is configured (sample or library-only answer). */
  demo: (input: z.infer<I>) => R | Promise<R>;
  local?: (input: z.infer<I>) => Promise<R | null>;
  /** When the model fails, fall back to the built-in answer instead of an error. */
  fallback?: boolean;
}) {
  return async function POST(req: Request) {
    const raw = await readJson(req);
    const parsed = opts.input.safeParse(raw);
    if (!parsed.success) return fail("That request didn't look right.", 400, { issues: parsed.error.issues.slice(0, 3) });

    if (opts.local) {
      const answer = await opts.local(parsed.data);
      if (answer) return json(answer);
    }
    if (!aiEnabled()) return json({ ...(await opts.demo(parsed.data)), demo: true });

    const user = await currentUser();
    const { subject, limit } = subjectFor(user?.id ?? null, req);
    const limited = !withinRate(subject)
      ? "That's a lot of requests in one minute. Give it a moment and try again."
      : !(await underDailyLimit(subject, limit))
        ? user ? "You've reached today's limit for Shazia's AI help. Try again tomorrow." : "Guests get a little AI help each day. Create a free account for more."
        : null;
    if (limited) {
      if (opts.fallback) return json({ ...(await opts.demo(parsed.data)), demo: true, notice: limited });
      return fail(limited, 429, { code: "limit" });
    }

    try {
      return json(await withUsage({ subject, feature: opts.feature }, () => opts.run(parsed.data)));
    } catch (e) {
      if (opts.fallback && e instanceof AiError && e.code !== "not_found") return json({ ...(await opts.demo(parsed.data)), demo: true, notice: e.message });
      return aiFailure(e);
    }
  };
}
