"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DietMark, Ms, OriginBadge, Photo, Shazia } from "@/components/ui";
import { ApiError, get, post } from "@/lib/api";
import { CATALOG_RECIPES } from "@/lib/data/recipes";
import { totalMin } from "@/lib/kitchen";
import type { SearchResponse } from "@/lib/library/service";
import { COURSE_LABEL, TAG_LABEL, type Facets, type LibraryCard } from "@/lib/library/types";
import { useApp } from "@/lib/store";
import type { Recipe } from "@/lib/types";

/*
 * Explore: the recipe library.
 *  - Typing searches the library only (no AI). Spelling variations and regional names are matched.
 *  - Pressing search on a dish the library does not have asks Shazia's AI helper to look it up.
 *  - With an empty search box: browse by region, state, meal type and collection.
 */

const PICKS = ["dosa", "thali", "karahi", "pbm"];
const COLLECTION_TAGS = ["everyday", "quick", "street-food", "festival", "healthy", "millet", "tiffin", "one-pot", "sweet"];
const PAGE = 40;

interface Browse {
  region: string | null;
  state: string | null;
  course: string | null;
  tag: string | null;
  veg: boolean;
  /** "ai" = approved AI discoveries; "review" = AI discoveries awaiting review. */
  special: "ai" | "review" | null;
}
const browse0: Browse = { region: null, state: null, course: null, tag: null, veg: false, special: null };
// Kept while the app is open, so coming back from a recipe returns to the same list.
let remembered: { q: string; browse: Browse } = { q: "", browse: browse0 };

type Finding = { state: "idle" } | { state: "working"; name: string } | { state: "failed"; name: string; message: string; retry: boolean };

export default function Explore() {
  const router = useRouter();
  const [q, setQ] = useState(remembered.q);
  const [browse, setBrowse] = useState<Browse>(remembered.browse);
  useEffect(() => {
    const course = new URLSearchParams(window.location.search).get("course");
    if (course && /^[a-z]{3,12}$/.test(course)) setBrowse({ ...browse0, course });
  }, []);
  const [found, setFound] = useState<SearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [finding, setFinding] = useState<Finding>({ state: "idle" });
  const [facets, setFacets] = useState<Facets | null>(null);
  const [facetsErr, setFacetsErr] = useState(false);
  const [list, setList] = useState<{ items: LibraryCard[]; total: number; loading: boolean; error: string | null }>({ items: [], total: 0, loading: true, error: null });
  const searchAbort = useRef<AbortController | null>(null);
  const term = q.trim();

  useEffect(() => {
    remembered = { q, browse };
  }, [q, browse]);

  useEffect(() => {
    get<Facets>("/api/recipes/facets").then(setFacets).catch(() => setFacetsErr(true));
  }, []);

  /* ---------------- search: the library only ---------------- */
  const search = useCallback(async (text: string): Promise<SearchResponse | null> => {
    searchAbort.current?.abort();
    const ctrl = (searchAbort.current = new AbortController());
    setSearching(true);
    setSearchErr(null);
    try {
      const res = await get<SearchResponse>(`/api/recipes/search?q=${encodeURIComponent(text)}`, ctrl.signal);
      setFound(res);
      return res;
    } catch (e) {
      if ((e as Error).name === "AbortError") return null;
      setFound(null);
      setSearchErr(e instanceof ApiError ? e.message : "Search isn't working right now. Please try again.");
      return null;
    } finally {
      if (searchAbort.current === ctrl) setSearching(false);
    }
  }, []);

  useEffect(() => {
    if (term.length < 2) {
      searchAbort.current?.abort();
      setFound(null);
      setSearching(false);
      setSearchErr(null);
      return;
    }
    const t = setTimeout(() => void search(term), 280);
    return () => clearTimeout(t);
  }, [term, search]);

  /* ---------------- AI discovery: only for dishes the library does not have ---------------- */
  const discover = async (name: string) => {
    if (finding.state === "working") return;
    setFinding({ state: "working", name });
    try {
      const res = await post<{ recipe: Recipe; from: string }>("/api/recipes/discover", { q: name });
      useApp.getState().rememberRecipe(res.recipe);
      setFinding({ state: "idle" });
      router.push(`/recipe/${encodeURIComponent(res.recipe.id)}`);
    } catch (e) {
      const api = e instanceof ApiError ? e : null;
      setFinding({ state: "failed", name, message: api?.message ?? "Couldn't look that dish up. Please try again.", retry: api?.code !== "not_found" });
    }
  };

  const submit = async () => {
    if (term.length < 2 || finding.state === "working") return;
    const res = await search(term);
    if (!res) return;
    const top = res.matches[0];
    if (res.outcome === "one" && top && (top.kind === "exact" || top.kind === "variant")) return router.push(`/recipe/${encodeURIComponent(top.recipe.id)}`);
    if (res.outcome === "none" && !res.collections.length) void discover(term);
  };

  /* ---------------- browse ---------------- */
  const load = useCallback(async (b: Browse, offset: number) => {
    setList((l) => ({ ...l, loading: true, error: null, ...(offset === 0 ? { items: [] } : {}) }));
    const p = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
    if (b.region) p.set("region", b.region);
    if (b.state) p.set("state", b.state);
    if (b.course) p.set("course", b.course);
    if (b.tag) p.set("tag", b.tag);
    if (b.veg) p.set("diet", "veg");
    if (b.special === "ai") p.set("origin", "ai");
    if (b.special === "review") p.set("status", "pending_review");
    try {
      const res = await get<{ items: LibraryCard[]; total: number }>(`/api/recipes?${p}`);
      setList((l) => ({ items: offset === 0 ? res.items : [...l.items, ...res.items], total: res.total, loading: false, error: null }));
    } catch (e) {
      setList((l) => ({ ...l, loading: false, error: e instanceof ApiError ? e.message : "Couldn't load recipes." }));
    }
  }, []);
  useEffect(() => {
    void load(browse, 0);
  }, [browse, load]);

  const pick = (patch: Partial<Browse>) => setBrowse((b) => ({ ...b, ...patch }));
  const openCollection = (c: SearchResponse["collections"][number]) => {
    setQ("");
    setFinding({ state: "idle" });
    if (c.type === "region") setBrowse({ ...browse0, region: c.value });
    else if (c.type === "state") setBrowse({ ...browse0, region: facets?.regions.find((r) => r.states.some((s) => s.state === c.value))?.region ?? null, state: c.value });
    else if (c.type === "course") setBrowse({ ...browse0, course: c.value });
    else setBrowse({ ...browse0, tag: c.value });
  };

  const region = facets?.regions.find((r) => r.region === browse.region) ?? null;
  const filtered = browse.region || browse.state || browse.course || browse.tag || browse.veg || browse.special;
  const heading = browse.special === "ai" ? "AI-discovered recipes" : browse.special === "review" ? "AI recipes awaiting review"
    : [browse.state ?? (browse.region ? `${browse.region} India` : null), browse.course ? COURSE_LABEL[browse.course] : null, browse.tag ? TAG_LABEL[browse.tag] : null].filter(Boolean).join(" · ") || "All recipes";
  const top = found?.matches[0];
  const confident = !!top && (top.kind === "exact" || top.kind === "variant");

  return (
    <main className="page page-pad stack gap18" style={{ paddingTop: "calc(var(--safe-top) + 24px)" }}>
      <div className="stack gap4">
        <h1 className="serif" style={{ margin: 0, fontSize: 30, lineHeight: 1.1 }}>Recipes from across India</h1>
        <span className="muted" style={{ fontSize: 14 }}>{facets ? `${facets.total} recipes from every part of India.` : "Recipes from every part of India."}</span>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} role="search">
        <label className="input">
          <Ms n="search" size={22} />
          <input value={q} onChange={(e) => { setQ(e.target.value); if (finding.state === "failed") setFinding({ state: "idle" }); }} placeholder="Search a dish, e.g. bisi bele bath" aria-label="Search recipes" enterKeyHint="search" maxLength={80} />
          {q ? <button type="button" onClick={() => { setQ(""); setFinding({ state: "idle" }); }} aria-label="Clear search" style={{ border: "none", background: "none", color: "var(--ink3)", cursor: "pointer", display: "flex" }}><Ms n="close" size={20} /></button> : null}
        </label>
      </form>

      {term.length >= 2 ? (
        <div className="stack gap12" aria-live="polite">
          {finding.state === "working" ? (
            <div className="card row gap12" style={{ padding: 16, borderRadius: 20 }} aria-busy="true">
              <span className="spinner" style={{ width: 28, height: 28, flexShrink: 0 }} />
              <span className="stack" style={{ gap: 3 }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>Shazia is looking up “{finding.name}”…</span>
                <span className="muted" style={{ fontSize: 12.5, lineHeight: 1.45 }}>It isn&apos;t in the library yet, so she reads trusted recipes and writes it once for everyone. This can take a minute.</span>
              </span>
            </div>
          ) : null}
          {finding.state === "failed" ? (
            <div className="card stack gap10" style={{ padding: 16, borderRadius: 20 }} role="alert">
              <div className="row gap10" style={{ alignItems: "flex-start" }}><Ms n="info" style={{ color: "var(--heat)" }} /><span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.45 }}>{finding.message}</span></div>
              {finding.retry ? <button className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => void discover(finding.name)}><Ms n="refresh" />Try Again</button> : null}
            </div>
          ) : null}
          {searchErr ? <span role="alert" style={{ fontSize: 13, fontWeight: 600, color: "var(--heat)" }}>{searchErr}</span> : null}

          {found?.collections.length ? (
            <div className="row wrap gap8">
              {found.collections.map((c) => (
                <button key={`${c.type}:${c.value}`} className="chip md plain" onClick={() => openCollection(c)}><Ms n="collections_bookmark" />Browse {c.label} · {c.count}</button>
              ))}
            </div>
          ) : null}

          {found?.matches.length ? (
            <>
              <span className="h-section">{found.outcome === "many" ? "Which one do you mean?" : confident ? "In the recipe library" : "Did you mean"}</span>
              <div className="stack gap8">
                {found.matches.map((m) => <ResultRow key={m.recipe.id} card={m.recipe} matched={m.kind !== "exact" && m.matched.toLowerCase() !== m.recipe.name.toLowerCase() ? m.matched : null} />)}
              </div>
            </>
          ) : null}

          {found && finding.state === "idle" && !confident ? (
            <button className="card row gap12" onClick={() => void discover(term)} style={{ padding: 14, borderRadius: 20, textAlign: "left", cursor: "pointer", color: "var(--ink)", width: "100%" }}>
              <Shazia size={36} />
              <span className="grow stack" style={{ gap: 2, minWidth: 0 }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{found.matches.length ? `None of these? Ask Shazia to find “${term}”` : `“${term}” isn't in the library yet`}</span>
                <span className="muted" style={{ fontSize: 12, fontWeight: 500 }}>{found.matches.length ? "Her AI helper looks the dish up and writes the recipe." : "Tap here and Shazia's AI helper will look it up and write the recipe."}</span>
              </span>
              <Ms n="arrow_forward" style={{ color: "var(--brandInk)" }} />
            </button>
          ) : null}
          {!found && searching ? <div className="skel" style={{ height: 84, borderRadius: 20 }} /> : null}
        </div>
      ) : (
        <>
          {facets ? (
            <>
              <div className="stack gap8">
                <span className="h-section">By region</span>
                <div className="hscroll bleed">
                  <button className="tabpill" aria-pressed={!browse.region && !browse.special} onClick={() => setBrowse({ ...browse, region: null, state: null, special: null })}>All India</button>
                  {facets.regions.map((r) => (
                    <button key={r.region} className="tabpill" aria-pressed={browse.region === r.region} onClick={() => setBrowse({ ...browse, special: null, region: browse.region === r.region ? null : r.region, state: null })}>{r.region} · {r.count}</button>
                  ))}
                </div>
                {region ? (
                  <div className="hscroll bleed">
                    {region.states.map((s) => (
                      <button key={s.state} className="chip md plain" aria-pressed={browse.state === s.state} onClick={() => pick({ state: browse.state === s.state ? null : s.state })}>{s.state} · {s.count}</button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="stack gap8">
                <span className="h-section">By meal</span>
                <div className="hscroll bleed">
                  {facets.courses.map((c) => (
                    <button key={c.key} className="chip md plain" aria-pressed={browse.course === c.key} onClick={() => pick({ special: null, course: browse.course === c.key ? null : c.key })}>{COURSE_LABEL[c.key] ?? c.key}</button>
                  ))}
                </div>
              </div>
              <div className="stack gap8">
                <span className="h-section">Collections</span>
                <div className="hscroll bleed">
                  <button className="chip md plain" aria-pressed={browse.veg} onClick={() => pick({ special: null, veg: !browse.veg })}>Vegetarian</button>
                  {COLLECTION_TAGS.filter((t) => facets.tags.some((f) => f.key === t)).map((t) => (
                    <button key={t} className="chip md plain" aria-pressed={browse.tag === t} onClick={() => pick({ special: null, tag: browse.tag === t ? null : t })}>{TAG_LABEL[t]}</button>
                  ))}
                  {facets.aiDiscovered - facets.awaitingReview > 0 ? <button className="chip md plain" aria-pressed={browse.special === "ai"} onClick={() => setBrowse(browse.special === "ai" ? browse0 : { ...browse0, special: "ai" })}><Ms n="auto_awesome" />AI-discovered</button> : null}
                  {facets.awaitingReview > 0 ? <button className="chip md plain" aria-pressed={browse.special === "review"} onClick={() => setBrowse(browse.special === "review" ? browse0 : { ...browse0, special: "review" })}><Ms n="hourglass_top" />Awaiting review · {facets.awaitingReview}</button> : null}
                </div>
              </div>
            </>
          ) : facetsErr ? (
            <div className="note" style={{ background: "var(--surface2)", color: "var(--ink2)" }}><Ms n="cloud_off" />The recipe library can&apos;t be reached right now. Your saved recipes and Shazia&apos;s picks below still work.</div>
          ) : (
            <div className="skel" style={{ height: 120, borderRadius: 20 }} />
          )}

          {!facetsErr ? (
            <>
              <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
                <span className="h-section">{heading}</span>
                <span className="row gap10">
                  {list.total ? <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{list.total} recipes</span> : null}
                  {filtered ? <button onClick={() => setBrowse(browse0)} style={{ border: "none", background: "none", color: "var(--brandInk)", fontSize: 13, fontWeight: 800, cursor: "pointer", padding: 0 }}>Clear</button> : null}
                </span>
              </div>
              {browse.special === "review" ? <div className="note" style={{ background: "var(--saffronTint)", color: "var(--saffronInk)" }}><Ms n="hourglass_top" />These were written by AI from researched recipes and have not been checked yet. Cook with care.</div> : null}
              {list.error ? (
                <div className="stack gap10" style={{ alignItems: "flex-start" }}>
                  <span className="muted" style={{ fontSize: 14 }}>{list.error}</span>
                  <button className="btn btn-secondary" onClick={() => void load(browse, 0)}><Ms n="refresh" />Try Again</button>
                </div>
              ) : null}
              {!list.loading && !list.error && list.items.length === 0 ? <span className="muted" style={{ fontSize: 14 }}>No recipes match those filters yet.</span> : null}
              <div className="grid2" style={{ gap: 12 }}>
                {list.items.map((c) => <DishCard key={c.id} card={c} />)}
                {list.loading ? [0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ aspectRatio: "4/5", borderRadius: 22 }} />) : null}
              </div>
              {!list.loading && list.items.length < list.total ? <button className="btn btn-secondary" onClick={() => void load(browse, list.items.length)}>Show More</button> : null}
            </>
          ) : null}

          <span className="h-section">Shazia&apos;s weekly picks</span>
          <div className="hscroll bleed" style={{ gap: 12 }}>
            {PICKS.map((id) => CATALOG_RECIPES[id]).filter(Boolean).map((r) => (
              <Link key={r.id} href={`/recipe/${r.id}`} className="stack gap8" style={{ width: 150, flexShrink: 0, color: "var(--ink)" }}>
                <div style={{ height: 150 }}><Photo k={r.photoKey} img={r.image} w={400} radius={20} alt={r.name} credit="text" /></div>
                <span className="serif" style={{ fontSize: 16, lineHeight: 1.15 }}>{r.name}</span>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink3)" }}>{totalMin(r)} min · {r.difficulty}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

function DishCard({ card }: { card: LibraryCard }) {
  return (
    <Link href={`/recipe/${encodeURIComponent(card.id)}`} className="stack gap8" style={{ color: "var(--ink)", minWidth: 0 }}>
      <div style={{ aspectRatio: "4/5", position: "relative" }}>
        <Photo k={card.photoKey} img={card.image} w={500} radius={22} alt={card.name} credit={false} />
        {card.origin === "ai" ? <span style={{ position: "absolute", left: 8, top: 8 }}><OriginBadge origin={card.origin} status={card.status} /></span> : null}
      </div>
      <span className="stack" style={{ gap: 2 }}>
        <span className="row gap6"><DietMark diet={card.diet} /><span className="serif" style={{ fontSize: 16, lineHeight: 1.15 }}>{card.name}</span></span>
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink3)" }}>{card.totalMin} min · {card.difficulty}{card.state ? ` · ${card.state}` : ""}</span>
      </span>
    </Link>
  );
}

function ResultRow({ card, matched }: { card: LibraryCard; matched: string | null }) {
  return (
    <Link href={`/recipe/${encodeURIComponent(card.id)}`} className="card row gap12" style={{ padding: 10, borderRadius: 20, color: "inherit" }}>
      <div style={{ width: 64, height: 64, flexShrink: 0 }}><Photo k={card.photoKey} img={card.image} w={300} radius={16} credit={false} alt="" /></div>
      <div className="grow stack gap4" style={{ minWidth: 0 }}>
        <span className="row gap6"><DietMark diet={card.diet} /><span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.25 }}>{card.name}</span></span>
        <span style={{ fontSize: 12, color: "var(--ink3)", fontWeight: 600 }}>
          {matched ? `Also called ${matched} · ` : ""}{card.totalMin} min · {card.difficulty}{card.state || card.region ? ` · ${card.state || card.region}` : ""}
        </span>
        <OriginBadge origin={card.origin} status={card.status} />
      </div>
      <Ms n="chevron_right" style={{ color: "var(--ink3)" }} />
    </Link>
  );
}
