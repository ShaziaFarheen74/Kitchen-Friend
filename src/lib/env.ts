// Central place to read configuration. Everything is optional so the app can
// run in "device-only" mode (no backend) and with AI switched off (no Cloudflare account).

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when the Supabase backend is configured (accounts + sync). */
export const backendEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** A number from the environment; the default when it is unset, empty or not a number. */
const num = (v: string | undefined, d: number) => (v && v.trim() && Number.isFinite(Number(v)) ? Number(v) : d);

/** Server-only values. Never import these into client components. */
export const serverEnv = {
  serviceRoleKey: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  pinPepper: process.env.PIN_PEPPER ?? "",
  authEmailDomain: process.env.AUTH_EMAIL_DOMAIN ?? "phone-login.invalid",
  /* ---- AI: Cloudflare Workers AI (open-source models, hosted) ---- */
  cfAccountId: (process.env.CLOUDFLARE_ACCOUNT_ID ?? "").trim(),
  cfApiToken: (process.env.CLOUDFLARE_API_TOKEN ?? "").trim(),
  /** Override only for tests or an AI Gateway. */
  cfBaseUrl: (process.env.CF_AI_BASE_URL ?? "").trim().replace(/\/+$/, "") || "https://api.cloudflare.com/client/v4",
  /** Model that writes recipes and answers. Must support JSON mode. */
  cfModel: process.env.CF_AI_MODEL?.trim() || "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  /** Model for photos (fridge snap, chat photo). Empty = photo features are switched off. */
  cfVisionModel: (process.env.CF_AI_VISION_MODEL ?? "").trim(),
  cfTimeoutMs: num(process.env.CF_AI_TIMEOUT_MS, 60_000),
  /** Stop calling the model once today's estimated usage reaches this many neurons (free allowance: 10,000 a day). */
  aiDailyNeuronBudget: num(process.env.AI_DAILY_NEURON_BUDGET, 9000),
  /** AI requests one person (or guest IP) may make per minute. */
  aiPerMinute: num(process.env.AI_PER_MINUTE, 8),

  /* ---- research: cloud search used only when a dish is not in the library ---- */
  /** auto = Tavily if its key is set, else Brave if its key is set, else Wikipedia (no key needed). */
  researchProvider: (process.env.RESEARCH_PROVIDER ?? "auto").trim().toLowerCase(),
  tavilyKey: (process.env.TAVILY_API_KEY ?? "").trim(),
  braveKey: (process.env.BRAVE_SEARCH_API_KEY ?? "").trim(),
  /** Overrides for tests. */
  tavilyUrl: (process.env.TAVILY_BASE_URL ?? "").trim().replace(/\/+$/, "") || "https://api.tavily.com",
  braveUrl: (process.env.BRAVE_BASE_URL ?? "").trim().replace(/\/+$/, "") || "https://api.search.brave.com",
  wikipediaUrl: (process.env.WIKIPEDIA_BASE_URL ?? "").trim().replace(/\/+$/, "") || "https://en.wikipedia.org",
  commonsUrl: (process.env.COMMONS_BASE_URL ?? "").trim().replace(/\/+$/, "") || "https://commons.wikimedia.org",
  openverseUrl: (process.env.OPENVERSE_BASE_URL ?? "").trim().replace(/\/+$/, "") || "https://api.openverse.org",
  /** Sent as the User-Agent to Wikimedia and Openverse, which ask automated clients to identify themselves. */
  botUserAgent: process.env.BOT_USER_AGENT?.trim() || "CookWithShazia/1.0 (recipe app; server-side photo and reference lookup)",

  /* ---- Recipe Studio ---- */
  /** Phone numbers that are admins from the start (comma separated). Others are set with profiles.is_admin. */
  adminPhones: (process.env.ADMIN_PHONES ?? "").split(",").map((p) => p.replace(/\D/g, "").slice(-10)).filter((p) => p.length === 10),
  /** Without Supabase there are no accounts: Recipe Studio then opens with this key (leave empty to keep it closed). */
  studioLocalKey: (process.env.STUDIO_LOCAL_KEY ?? "").trim(),

  aiDailyLimitUser: num(process.env.AI_DAILY_LIMIT_USER, 60),
  aiDailyLimitGuest: num(process.env.AI_DAILY_LIMIT_GUEST, 15),
};

export const SUPPORT_CONTACT = process.env.NEXT_PUBLIC_SUPPORT_CONTACT ?? "";
