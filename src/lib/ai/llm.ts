import "server-only";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { budgetLeft, recordUsage } from "./usage";

/*
 * The one place that talks to a language model: open-source models hosted on Cloudflare
 * Workers AI (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN). Nothing runs on our own machines.
 *
 *  - Text and JSON answers use the model's native endpoint:
 *      POST {base}/accounts/{account}/ai/run/{model}
 *    with JSON mode (response_format json_schema) so the reply has the shape of our Zod schema.
 *    JSON mode is best-effort on Workers AI, so the reply is validated again here, and if the
 *    model cannot satisfy it we ask once more with the schema written into the prompt.
 *  - Photos use the OpenAI-compatible endpoint ({base}/accounts/{account}/ai/v1/chat/completions),
 *    whose image message format is the documented one. Only when CF_AI_VISION_MODEL is set.
 *  - Every call is recorded with its token counts and an estimate of the neurons it cost, and
 *    calls stop when today's budget is used up (see usage.ts).
 *  - Only our server calls Cloudflare; the browser calls /api/*.
 */

/** quota = the whole app's AI allowance for today is used up; limit = this person has used their share. */
export type AiErrorCode = "truncated" | "invalid" | "busy" | "unavailable" | "not_found" | "quota" | "limit" | "no_vision";

export class AiError extends Error {
  constructor(public code: AiErrorCode, message: string) {
    super(message);
  }
}

export const AI_MESSAGES = {
  quota: "Shazia's AI allowance for today is used up. It starts again at 5:30 am India time. Recipes already in the library still work.",
  unavailable: "Shazia's AI helper can't be reached right now. Recipes in the library still work. Please try again in a little while.",
  busy: "Shazia's AI helper is busy right now. Please try again in a minute.",
  muddled: "Shazia got muddled. Please try again.",
  noVision: "Reading photos isn't switched on yet. Type or say your ingredients instead.",
};

export function aiEnabled(): boolean {
  return Boolean(serverEnv.cfAccountId && serverEnv.cfApiToken);
}
export const visionEnabled = () => aiEnabled() && Boolean(serverEnv.cfVisionModel);

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface Request {
  system: string;
  user: string;
  /** Photos for the user turn, as data: URLs. Needs a vision model. */
  images?: string[];
  /** Earlier turns for multi-turn features (chat). */
  history?: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
}

export interface StructuredRequest<S extends z.ZodType> extends Request {
  schema: S;
}

/** Neurons per million tokens [input, output], from Cloudflare's pricing table. Used to estimate cost. */
const NEURON_RATES: Record<string, [number, number]> = {
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast": [26668, 204805],
  "@cf/meta/llama-4-scout-17b-16e-instruct": [24545, 77273],
  "@cf/mistralai/mistral-small-3.1-24b-instruct": [31876, 50488],
  "@cf/openai/gpt-oss-120b": [31818, 68182],
  "@cf/google/gemma-3-12b-it": [31371, 50560],
  "@cf/meta/llama-3.2-11b-vision-instruct": [4410, 61493],
};
/** A model we have no figure for is costed like the most expensive one we know, to stay on the safe side. */
const DEFAULT_RATE: [number, number] = [31876, 204805];

export function estimateNeurons(model: string, promptTokens: number, completionTokens: number): number {
  const [i, o] = NEURON_RATES[model] ?? DEFAULT_RATE;
  return Math.round(((promptTokens * i + completionTokens * o) / 1_000_000) * 100) / 100;
}

/** Roughly four characters per token, for when the provider does not report usage. */
const roughTokens = (s: string) => Math.ceil(s.length / 4);

interface CfEnvelope {
  success?: boolean;
  errors?: { code?: number; message?: string }[];
  result?: {
    response?: unknown;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    choices?: { message?: { content?: unknown }; finish_reason?: string }[];
  };
  // OpenAI-compatible endpoint
  choices?: { message?: { content?: unknown }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string; code?: number | string };
}

interface Reply {
  /** Text, or an already-parsed JSON object when JSON mode returned one. */
  content: unknown;
  truncated: boolean;
}

function failure(status: number, body: CfEnvelope, model: string): AiError {
  const first = body.errors?.[0];
  const code = Number(first?.code ?? body.error?.code ?? 0);
  const detail = first?.message ?? body.error?.message ?? `HTTP ${status}`;
  console.error(`Workers AI: ${model} failed (HTTP ${status}, code ${code || "none"}): ${detail}`);
  // 3036: the account's daily free allocation is used up.
  if (code === 3036 || /daily free allocation|neurons/i.test(detail)) return new AiError("quota", AI_MESSAGES.quota);
  // 3040: out of capacity. 3007 / 408: the model timed out. 429 without 3036: rate limited.
  if (code === 3040 || code === 3007 || status === 408 || status === 429 || status === 503 || status === 504) return new AiError("busy", AI_MESSAGES.busy);
  // 5007 / 3042 / 5028: wrong, unknown or retired model. 5016: model terms not accepted. 5035: needs a paid plan. 401 / 403: bad token.
  return new AiError("unavailable", AI_MESSAGES.unavailable);
}

async function call(req: Request, responseFormat?: unknown): Promise<Reply> {
  if (!aiEnabled()) throw new AiError("unavailable", AI_MESSAGES.unavailable);
  const vision = Boolean(req.images?.length);
  if (vision && !serverEnv.cfVisionModel) throw new AiError("no_vision", AI_MESSAGES.noVision);
  if (!(await budgetLeft())) {
    console.error("Workers AI: today's neuron budget (AI_DAILY_NEURON_BUDGET) is used up; not calling the model.");
    throw new AiError("quota", AI_MESSAGES.quota);
  }

  const model = vision ? serverEnv.cfVisionModel : serverEnv.cfModel;
  const account = `${serverEnv.cfBaseUrl}/accounts/${encodeURIComponent(serverEnv.cfAccountId)}/ai`;
  const userContent = vision
    ? [{ type: "text", text: req.user }, ...req.images!.map((url) => ({ type: "image_url", image_url: { url } }))]
    : req.user;
  const messages = [{ role: "system", content: req.system }, ...(req.history ?? []), { role: "user", content: userContent }];
  const common = { messages, max_tokens: req.maxTokens ?? 1500, temperature: req.temperature ?? 0.4 };
  const url = vision ? `${account}/v1/chat/completions` : `${account}/run/${model}`;
  const body = vision ? { model, ...common } : { ...common, ...(responseFormat ? { response_format: responseFormat } : {}) };
  const promptText = req.system + req.user + (req.history ?? []).map((m) => m.content).join("");

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${serverEnv.cfApiToken}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(serverEnv.cfTimeoutMs),
      cache: "no-store",
    });
  } catch (e) {
    const timedOut = (e as Error).name === "TimeoutError";
    console.error(timedOut ? `Workers AI: no answer from ${model} within ${serverEnv.cfTimeoutMs} ms` : `Workers AI: cannot reach Cloudflare: ${(e as Error).message}`);
    await recordUsage({ model, promptTokens: roughTokens(promptText), completionTokens: 0, neurons: 0, ok: false });
    throw new AiError(timedOut ? "busy" : "unavailable", timedOut ? "Shazia is taking too long to answer. Please try again." : AI_MESSAGES.unavailable);
  }

  const data = (await res.json().catch(() => ({}))) as CfEnvelope;
  if (!res.ok || data.success === false) {
    await recordUsage({ model, promptTokens: 0, completionTokens: 0, neurons: 0, ok: false });
    throw failure(res.status, data, model);
  }

  const choice = data.result?.choices?.[0] ?? data.choices?.[0];
  const content = data.result?.response ?? choice?.message?.content ?? "";
  const usage = data.result?.usage ?? data.usage ?? {};
  const asText = typeof content === "string" ? content : JSON.stringify(content);
  const promptTokens = usage.prompt_tokens ?? roughTokens(promptText);
  const completionTokens = usage.completion_tokens ?? roughTokens(asText);
  await recordUsage({ model, promptTokens, completionTokens, neurons: estimateNeurons(model, promptTokens, completionTokens), ok: true });
  return { content, truncated: choice?.finish_reason === "length" || completionTokens >= (req.maxTokens ?? 1500) };
}

/** JSON Schema for JSON mode: drop keywords the constrained decoder does not need. */
function jsonSchema(schema: z.ZodType): unknown {
  const strip = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(strip);
    if (!node || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "$schema" || k === "minimum" || k === "maximum" || k === "exclusiveMinimum" || k === "exclusiveMaximum" || k === "additionalProperties") continue;
      out[k] = strip(v);
    }
    return out;
  };
  return strip(z.toJSONSchema(schema));
}

/** The JSON object in a reply, whether it came parsed, bare, or wrapped in a code fence or prose. */
function parseJson(content: unknown): unknown {
  if (content && typeof content === "object") return content;
  const text = String(content ?? "").trim();
  try {
    return JSON.parse(text);
  } catch {}
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
  throw new Error("no JSON object in the reply");
}

const schemaCache = new WeakMap<z.ZodType, unknown>();

export async function structured<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
  let format = schemaCache.get(req.schema);
  if (!format) schemaCache.set(req.schema, (format = jsonSchema(req.schema)));
  const system = `${req.system}

OUTPUT FORMAT: reply with one JSON object only, no markdown and no text around it. It must match this JSON schema (the "description" fields explain what to write):
${JSON.stringify(format)}`;

  let last = "the reply was empty";
  for (let attempt = 0; attempt < 2; attempt++) {
    let reply: Reply;
    try {
      // First try: JSON mode. Second try: plain text with the schema in the prompt, at temperature 0.
      reply = await call({ ...req, system, temperature: attempt === 0 ? req.temperature : 0 }, attempt === 0 && !req.images?.length ? { type: "json_schema", json_schema: format } : undefined);
    } catch (e) {
      // "JSON Mode couldn't be met" arrives as a provider error; anything else is final.
      if (attempt === 0 && e instanceof AiError && e.code === "unavailable" && !req.images?.length) {
        last = "JSON mode failed";
        continue;
      }
      throw e;
    }
    try {
      const parsed = req.schema.safeParse(parseJson(reply.content));
      if (parsed.success) return parsed.data;
      last = parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    } catch {
      last = reply.truncated ? "the reply hit the token limit" : "the reply was not valid JSON";
    }
  }
  console.error(`Workers AI: unusable structured reply (${last})`);
  if (last === "JSON mode failed") throw new AiError("unavailable", AI_MESSAGES.unavailable);
  throw new AiError(last.includes("token limit") ? "truncated" : "invalid", AI_MESSAGES.muddled);
}

/** Plain-text answer (used for quick questions in cook mode). */
export async function text(req: Request): Promise<string> {
  const { content } = await call(req);
  const out = typeof content === "string" ? content.trim() : "";
  if (!out) throw new AiError("invalid", AI_MESSAGES.muddled);
  return out;
}
