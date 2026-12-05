/*
 * Dish-name matching for the recipe library. Pure functions, used by the server search
 * (to rank database candidates) and by the tests.
 *
 * Levels, strongest first:
 *   exact     same name once case, accents and punctuation are ignored
 *   variant   same name once Indian transliteration differences are folded
 *             ("Bisi Bele Bhath" = "Bisibelebath", "Biriyani" = "Biryani", "Pulav" = "Pulao")
 *   contains  every word of the search is a word of the dish name, or the other way round
 *             ("chicken biryani" finds "Hyderabadi Chicken Dum Biryani")
 *   fuzzy     a small typo, with limits that scale with length ("chiken biryani", "pav bhaaji")
 *
 * Anything weaker is "no match", which is what lets AI discovery start only for dishes the
 * library really does not have.
 */

export type MatchKind = "exact" | "variant" | "contains" | "fuzzy";

export interface Nameable {
  id: string;
  name: string;
  altNames?: string[];
}

export interface Match<T extends Nameable = Nameable> {
  item: T;
  kind: MatchKind;
  /** 0..1, comparable across kinds. */
  score: number;
  /** The name or alternative name that matched. */
  matched: string;
}

/** Words people add around a dish name that say nothing about which dish it is. */
const NOISE = new Set([
  "recipe", "recipes", "how", "to", "make", "making", "cook", "cooking", "prepare", "easy", "simple", "quick", "best", "authentic",
  "traditional", "homemade", "home", "made", "style", "a", "an", "the", "of", "for", "with", "and", "in", "ka", "ki", "ke", "nu", "dish", "indian",
]);

/** Lowercase, strip accents and punctuation, single spaces. */
export function normName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Fold one word so common romanisation variants of Indian dish names become identical. */
export function foldToken(word: string): string {
  let t = word;
  t = t.replace(/chh/g, "ch").replace(/ksh/g, "ks").replace(/ck/g, "k");
  t = t.replace(/ph/g, "f").replace(/([bdgjkt])h/g, "$1").replace(/sh/g, "s");
  t = t.replace(/w/g, "v").replace(/z/g, "j").replace(/q/g, "k").replace(/x/g, "ks");
  t = t.replace(/aa+/g, "a").replace(/ee+/g, "i").replace(/oo+/g, "u").replace(/ii+/g, "i").replace(/uu+/g, "u");
  t = t.replace(/ou/g, "u").replace(/ao$/g, "av").replace(/au$/g, "av");
  t = t.replace(/iy/g, "y").replace(/([^aeiou])y$/g, "$1i").replace(/ie$/g, "i");
  t = t.replace(/([a-z])\1+/g, "$1");
  if (t.length > 3) t = t.replace(/([aeiou])h$/g, "$1");
  return t;
}

export interface QueryKeys {
  /** normName of the text. */
  norm: string;
  /** Folded words, noise words removed (kept if nothing else is left). */
  tokens: string[];
  /** Folded words joined without spaces: the transliteration-proof key. */
  key: string;
}

export function nameKeys(text: string, dropNoise = false): QueryKeys {
  const norm = normName(text);
  let words = norm.split(" ").filter(Boolean);
  if (dropNoise) {
    const kept = words.filter((w) => !NOISE.has(w));
    if (kept.length) words = kept;
  }
  const tokens = words.map(foldToken).filter(Boolean);
  return { norm, tokens, key: tokens.join("") };
}

/** The search text with filler words removed ("how to make khow suey" → "khow suey"). */
export function stripNoise(text: string): string {
  const words = normName(text).split(" ").filter(Boolean);
  const kept = words.filter((w) => !NOISE.has(w));
  return (kept.length ? kept : words).join(" ");
}

/** Damerau-Levenshtein distance (adjacent transposition counts as one edit), with an early exit. */
export function editDistance(a: string, b: string, max = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: cols }, (_, j) => j);
  for (let i = 1; i < rows; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[cols - 1];
}

/** How many typos we forgive for a string of this length. Short words must match exactly. */
const allowedEdits = (len: number) => (len < 5 ? 0 : len < 8 ? 1 : len < 14 ? 2 : 3);

const tokenClose = (q: string, t: string) => {
  if (q === t) return true;
  const allow = Math.min(allowedEdits(Math.min(q.length, t.length)), 1 + (Math.min(q.length, t.length) >= 9 ? 1 : 0));
  return allow > 0 && q[0] === t[0] && !/\d/.test(q + t) && editDistance(q, t, allow) <= allow;
};

/** Numbers in a dish name are part of its identity ("Chicken 65"), so they are never fuzzy. */
const digits = (key: string) => (key.match(/\d+/g) ?? []).join(",");

function scoreName(q: QueryKeys, candidate: string): { kind: MatchKind; score: number } | null {
  const c = nameKeys(candidate);
  if (!c.key || !q.key) return null;
  if (c.norm === q.norm) return { kind: "exact", score: 1 };
  if (c.key === q.key) return { kind: "variant", score: 0.97 };
  if (digits(q.key) !== digits(c.key) && digits(q.key) !== "") return null;

  // Whole-name typo: compare the joined keys, so a missing space or one wrong letter still matches.
  const allow = allowedEdits(Math.min(q.key.length, c.key.length));
  if (allow > 0 && Math.abs(q.key.length - c.key.length) <= allow) {
    const d = editDistance(q.key, c.key, allow);
    // The first letter must agree: "Akki Roti" and "Makki Roti" are one letter apart and are different dishes.
    if (d <= allow && q.key[0] === c.key[0]) return { kind: "fuzzy", score: 0.9 - d * 0.05 };
  }

  const qt = q.tokens;
  const ct = c.tokens;
  // Every search word is a word of the dish name (exactly).
  if (qt.every((t) => ct.includes(t))) return { kind: "contains", score: 0.7 + 0.2 * (qt.length / ct.length) };
  // The whole dish name sits inside a longer search ("easy masala dosa for breakfast").
  if (ct.length >= 2 && ct.every((t) => qt.includes(t)) && ct.length / qt.length >= 0.5) return { kind: "contains", score: 0.68 + 0.2 * (ct.length / qt.length) };
  // Every search word is close to a word of the dish name, and at least one is long enough to trust.
  if (qt.length >= 1 && qt.some((t) => t.length >= 5) && qt.every((t) => ct.some((x) => tokenClose(t, x)))) {
    const exact = qt.filter((t) => ct.includes(t)).length;
    return { kind: "fuzzy", score: 0.6 + 0.15 * (exact / qt.length) + 0.1 * (qt.length / ct.length) };
  }
  return null;
}

/** Best match of the query against one recipe's name and alternative names. */
export function matchOne<T extends Nameable>(q: QueryKeys, item: T): Match<T> | null {
  let best: Match<T> | null = null;
  for (const [i, n] of [item.name, ...(item.altNames ?? [])].entries()) {
    const s = scoreName(q, n);
    if (!s) continue;
    // A hit on the main name ranks a touch above the same hit on an alternative name.
    const score = s.score - (i === 0 ? 0 : 0.01);
    if (!best || score > best.score) best = { item, kind: s.kind, score, matched: n };
  }
  return best;
}

export interface SearchResult<T extends Nameable> {
  /** "one": a single confident recipe. "many": several distinct recipes fit. "none": nothing suitable. */
  outcome: "one" | "many" | "none";
  matches: Match<T>[];
}

const RANK: Record<MatchKind, number> = { exact: 3, variant: 3, contains: 2, fuzzy: 1 };

/**
 * Rank recipes for a search. Rules that keep it honest:
 *  - a full-name match (exact or variant) wins outright, and weaker fuzzy hits are dropped;
 *  - if several different recipes match at the best level, all are returned ("many") so the
 *    person chooses, rather than one being picked arbitrarily;
 *  - fuzzy-only results are returned but never as a silent single answer unless there is just one.
 */
export function searchNames<T extends Nameable>(query: string, items: T[], limit = 12): SearchResult<T> {
  const q = nameKeys(query, true);
  if (q.key.length < 2) return { outcome: "none", matches: [] };
  const all = items.map((it) => matchOne(q, it)).filter((m): m is Match<T> => m !== null);
  if (!all.length) return { outcome: "none", matches: [] };
  all.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  const top = RANK[all[0].kind];
  // Keep the best level, plus "contains" hits when the best level is a full-name match (they are real variations).
  const kept = all.filter((m) => RANK[m.kind] === top || (top === 3 && m.kind === "contains")).slice(0, limit);
  const full = kept.filter((m) => RANK[m.kind] === 3);
  if (full.length === 1) return { outcome: "one", matches: kept };
  return { outcome: kept.length === 1 ? "one" : "many", matches: kept };
}

/** True when two recipes are probably the same dish (used for duplicate detection in Recipe Studio). */
export function likelySameDish(a: Nameable, b: Nameable): boolean {
  const names = (x: Nameable) => [x.name, ...(x.altNames ?? [])];
  return names(a).some((n) => {
    const m = matchOne(nameKeys(n), b);
    return !!m && (m.kind === "exact" || m.kind === "variant" || (m.kind === "fuzzy" && m.score >= 0.85));
  });
}
