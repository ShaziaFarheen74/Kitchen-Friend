import { nameKeys } from "./match";
import type { LibraryImage } from "./types";

/*
 * Photographs we are allowed to show. Two sources, both checked per photo:
 *   - Wikimedia Commons (the file's own licence metadata)
 *   - Openverse (its licence field)
 * A photo is used only when its licence is CC0 / public domain / CC BY / CC BY-SA, and its
 * title or description names the dish. Everything else is rejected: no search-engine
 * thumbnails, no "non-commercial" or "no derivatives" licences, nothing with unknown terms.
 *
 * This file has no Next.js or database imports so the seeding script can use it too.
 */

export interface PhotoSources {
  commonsUrl: string;
  openverseUrl: string;
  userAgent: string;
  /**
   * Longest to wait, in total, when a source answers "too many requests" and says when to
   * come back. 0 (the default) means do not wait: the app never holds a person up for a
   * photo. The photo script sets it higher.
   */
  patienceMs?: number;
}

/** Filled in by a lookup: the sources that could not be asked because they were rate limiting us. */
export interface PhotoReport {
  limited: Set<string>;
}

export const DEFAULT_PHOTO_SOURCES: PhotoSources = {
  commonsUrl: "https://commons.wikimedia.org",
  openverseUrl: "https://api.openverse.org",
  userAgent: "CookWithShazia/1.0 (recipe app; server-side photo and reference lookup)",
};

/** The licence in a form we show, or null when we may not use the photo. */
export function allowedLicence(code: string, version = ""): { name: string } | null {
  const c = code.toLowerCase().trim().replace(/[\s_]+/g, "-");
  if (!c) return null;
  if (/(^|-)n[cd](-|$)/.test(c)) return null; // non-commercial or no-derivatives
  if (/^(cc0|cc-zero|cc-0)/.test(c)) return { name: "CC0" };
  if (/^(pd|pdm|public-domain|cc-pd)/.test(c)) return { name: "Public domain" };
  const m = c.match(/^(?:cc-)?by(-sa)?(?:-(\d(?:\.\d)?))?/);
  if (m) {
    const v = m[2] ?? version;
    return { name: `CC BY${m[1] ? "-SA" : ""}${v ? ` ${v}` : ""}` };
  }
  return null; // GFDL-only, fair use, "all rights reserved", unknown
}

const plain = (html: unknown, max: number) =>
  String(html ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

const NOT_A_DISH = /\b(logo|map|icon|diagram|flag|poster|label|packag|menu|advert|sign|stamp|drawing|illustration|chart|screenshot)\b/i;

/** Every word of the dish name must be in the photo's own title, description or tags. */
function shows(dish: string, text: string): boolean {
  const want = nameKeys(dish, true).tokens.filter((t) => t.length > 1);
  const have = new Set(nameKeys(text).tokens);
  const joined = nameKeys(text).key;
  return want.length > 0 && (want.every((t) => have.has(t)) || joined.includes(want.join("")));
}

/** A source that told us to stay away is left alone until the time it gave. */
const restingUntil = new Map<string, number>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string, src: PhotoSources, report?: PhotoReport): Promise<unknown | null> {
  const host = new URL(url).hostname;
  let waited = 0;
  for (;;) {
    const rest = (restingUntil.get(host) ?? 0) - Date.now();
    if (rest > 0) {
      if (waited + rest > (src.patienceMs ?? 0)) {
        report?.limited.add(host);
        return null;
      }
      await sleep(rest);
      waited += rest;
    }
    try {
      const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": src.userAgent }, signal: AbortSignal.timeout(8000), cache: "no-store" });
      if (res.status === 429 || res.status === 503) {
        // "Too many requests": remember when we may come back, and wait if the caller has the patience.
        const seconds = Number(res.headers.get("retry-after"));
        restingUntil.set(host, Date.now() + (Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 86400) : 30) * 1000 + 500);
        continue;
      }
      if (!res.ok) {
        console.error(`photos: ${host} answered HTTP ${res.status}`);
        return null;
      }
      return await res.json();
    } catch (e) {
      console.error(`photos: cannot reach ${host}: ${(e as Error).message}`);
      return null;
    }
  }
}

interface CommonsPage {
  title?: string;
  index?: number;
  imageinfo?: {
    url?: string;
    thumburl?: string;
    descriptionurl?: string;
    mime?: string;
    width?: number;
    height?: number;
    extmetadata?: Record<string, { value?: unknown }>;
  }[];
}

async function fromCommons(dish: string, src: PhotoSources, report?: PhotoReport): Promise<LibraryImage | null> {
  const params = new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrsearch: `${dish} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "12",
    prop: "imageinfo", iiprop: "url|mime|size|extmetadata", iiurlwidth: "1280",
    iiextmetadatafilter: "LicenseShortName|License|LicenseUrl|Artist|ImageDescription|ObjectName|Restrictions",
  });
  const data = (await getJson(`${src.commonsUrl}/w/api.php?${params}`, src, report)) as { query?: { pages?: Record<string, CommonsPage> } } | null;
  const pages = Object.values(data?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  let mentioned: LibraryImage | null = null;
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    const meta = info?.extmetadata ?? {};
    const value = (k: string) => plain(meta[k]?.value, 300);
    if (!info?.url || !info.descriptionurl || !/^image\/(jpeg|png|webp)$/.test(info.mime ?? "")) continue;
    if ((info.width ?? 0) < 600 || (info.height ?? 0) < 400) continue;
    const title = plain((p.title ?? "").replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " "), 120);
    const described = `${title} ${value("ObjectName")} ${value("ImageDescription")}`;
    if (NOT_A_DISH.test(title) || !shows(dish, described)) continue;
    const licence = allowedLicence(value("License") || value("LicenseShortName"));
    if (!licence) continue;
    const shown = value("LicenseShortName") && allowedLicence(value("LicenseShortName")) ? value("LicenseShortName") : licence.name;
    const creator = value("Artist").slice(0, 80) || "Unknown author";
    const image: LibraryImage = {
      url: (info.thumburl || info.url).split("?")[0],
      storagePath: null,
      source: "Wikimedia Commons",
      sourceUrl: info.descriptionurl,
      creator,
      license: shown,
      licenseUrl: value("LicenseUrl"),
      attribution: `“${title}” by ${creator}, ${shown}, via Wikimedia Commons`,
    };
    // A photo whose own title names the dish beats one that only mentions it in its description.
    if (shows(dish, title)) return image;
    mentioned ??= image;
  }
  return mentioned;
}

interface OpenverseImage {
  title?: string;
  url?: string;
  creator?: string;
  license?: string;
  license_version?: string;
  license_url?: string;
  foreign_landing_url?: string;
  source?: string;
  width?: number;
  height?: number;
  mature?: boolean;
  tags?: { name?: string }[];
}

async function fromOpenverse(dish: string, src: PhotoSources, report?: PhotoReport): Promise<LibraryImage | null> {
  const params = new URLSearchParams({ q: dish, license: "cc0,pdm,by,by-sa", page_size: "12", mature: "false" });
  const data = (await getJson(`${src.openverseUrl}/v1/images/?${params}`, src, report)) as { results?: OpenverseImage[] } | null;
  let mentioned: LibraryImage | null = null;
  for (const r of data?.results ?? []) {
    if (!r.url || !r.foreign_landing_url || !/^https:\/\//.test(r.url) || r.mature) continue;
    if ((r.width ?? 0) < 600 || (r.height ?? 0) < 400 || /\.(svg|gif)(\?|$)/i.test(r.url)) continue;
    const licence = allowedLicence(r.license ?? "", r.license_version ?? "");
    if (!licence) continue;
    const title = plain(r.title, 120);
    if (!title || NOT_A_DISH.test(title) || !shows(dish, `${title} ${(r.tags ?? []).map((t) => t.name ?? "").join(" ")}`)) continue;
    const creator = plain(r.creator, 80) || "Unknown author";
    const image: LibraryImage = {
      url: r.url,
      storagePath: null,
      source: "Openverse",
      sourceUrl: r.foreign_landing_url,
      creator,
      license: licence.name,
      licenseUrl: r.license_url ?? "",
      attribution: `“${title}” by ${creator}, ${licence.name}, via Openverse${r.source ? ` (${r.source})` : ""}`,
    };
    if (shows(dish, title)) return image;
    mentioned ??= image;
  }
  return mentioned;
}

/**
 * A licence-checked photograph for the first of these names that has one, or null.
 * Tries Wikimedia Commons first, then Openverse. When `report` is given, it is told which
 * sources could not be asked (rate limited), so "no photo exists" and "could not look" are
 * not confused.
 */
export async function findLicensedPhoto(names: string[], src: PhotoSources = DEFAULT_PHOTO_SOURCES, report?: PhotoReport): Promise<LibraryImage | null> {
  const tried = new Set<string>();
  for (const raw of names) {
    const dish = raw.trim().slice(0, 80);
    const key = nameKeys(dish).key;
    if (key.length < 3 || tried.has(key)) continue;
    tried.add(key);
    const hit = (await fromCommons(dish, src, report)) ?? (await fromOpenverse(dish, src, report));
    if (hit) return hit;
  }
  return null;
}

/** Download a photo we are about to keep a copy of. Only image files up to 6 MB. */
export async function downloadPhoto(url: string, userAgent = DEFAULT_PHOTO_SOURCES.userAgent): Promise<{ bytes: Uint8Array; mime: string } | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": userAgent }, signal: AbortSignal.timeout(15000), cache: "no-store" });
    const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(mime)) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.length > 0 && bytes.length <= 6 * 1024 * 1024 ? { bytes, mime } : null;
  } catch {
    return null;
  }
}
