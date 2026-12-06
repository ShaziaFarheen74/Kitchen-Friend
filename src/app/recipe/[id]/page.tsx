"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DietMark, Ms, Overline, Photo, Shazia, useBack } from "@/components/ui";
import { post, ApiError } from "@/lib/api";
import { scaleQty } from "@/lib/kitchen";
import { useApp } from "@/lib/store";
import type { Recipe } from "@/lib/types";

/** One recipe, top to bottom: photo, what it is, ingredients, steps, tips. Nothing else to learn. */
export default function RecipePage() {
  const { id: raw } = useParams<{ id: string }>();
  const id = decodeURIComponent(raw);
  const router = useRouter();
  const back = useBack();
  const r = useApp((s) => s.recipe(id));
  const data = useApp((s) => s.data);
  const { rememberRecipe, loadRecipe } = useApp.getState();
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [serves, setServes] = useState(data.prefs.household);
  const [expanding, setExpanding] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Library recipes are read from the database by id (the copy on this device is shown meanwhile).
  const fetchRecipe = async () => {
    setLoading(true);
    setLoadErr(null);
    try {
      await loadRecipe(id);
    } catch (e) {
      setLoadErr(e instanceof ApiError ? e.message : "Couldn't load this recipe. Please try again.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const known = useApp.getState().recipe(id);
    if (known && known.source === "ai") return setLoading(false); // an idea Shazia suggested: handled below
    void fetchRecipe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // An idea the AI suggested arrives as a summary. Opening it fetches the full recipe: from the
  // library when the dish is there, otherwise written once by the AI helper and saved for review.
  const expand = async (recipe: Recipe) => {
    setExpanding(true);
    setErr(null);
    try {
      const res = await post<{ recipe: Recipe }>("/api/ai/recipe", { recipe, pantry: [], prefs: data.prefs });
      rememberRecipe(res.recipe);
      if (res.recipe.id !== recipe.id) router.replace(`/recipe/${encodeURIComponent(res.recipe.id)}`);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Couldn't load the steps. Please try again.");
    } finally {
      setExpanding(false);
    }
  };
  useEffect(() => {
    if (r && !r.complete && !expanding && !err) expand(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r?.id, r?.complete]);

  if (!r && (loading || loadErr))
    return (
      <main className="screen" style={{ alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", gap: 12 }}>
        {loading ? <span className="spinner" style={{ width: 36, height: 36 }} aria-label="Loading recipe" /> : (
          <>
            <Shazia size={72} />
            <span className="serif" style={{ fontSize: 24 }}>Couldn&apos;t open this recipe</span>
            <span className="muted" style={{ fontSize: 14 }}>{loadErr}</span>
            <button className="btn btn-primary" style={{ width: "100%", maxWidth: 320 }} onClick={() => void fetchRecipe()}><Ms n="refresh" />Try Again</button>
            <Link href="/explore" className="btn btn-secondary" style={{ width: "100%", maxWidth: 320 }}>See All Recipes</Link>
          </>
        )}
      </main>
    );
  if (!r)
    return (
      <main className="screen" style={{ alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", gap: 12 }}>
        <Shazia size={72} />
        <span className="serif" style={{ fontSize: 26 }}>This recipe isn&apos;t here anymore</span>
        <span className="muted" style={{ fontSize: 14 }}>It may have been unpublished, or the link is out of date.</span>
        <Link href="/explore" className="btn btn-primary" style={{ width: "100%", maxWidth: 320 }}>See All Recipes</Link>
      </main>
    );

  const awaiting = r.origin === "ai" && r.status === "pending_review";
  const byline = r.source === "catalog" ? "Kitchen-tested by Shazia"
    : r.source === "ai" ? "An idea from Shazia. Finding the full recipe…"
    : awaiting ? "Written by Shazia's AI helper. Not yet reviewed."
    : r.origin === "ai" ? "Found by Shazia's AI helper, reviewed and approved"
    : "From Shazia's recipe library";
  const place = [r.state, r.region && r.region !== "Other" ? `${r.region} India` : ""].filter(Boolean)[0] ?? r.cuisine;
  const dietLabel = r.diet === "veg" ? "Vegetarian" : r.diet === "egg" ? "Contains egg" : "Non-veg";

  return (
    <main className="screen">
      <div className="screen-body" style={{ padding: "calc(var(--safe-top) + 6px) 0 32px", gap: 0 }}>
        <div style={{ padding: "6px 8px 0" }}>
          <div style={{ position: "relative", height: 260, borderRadius: 28, overflow: "hidden", background: "var(--surface2)" }}>
            <Photo k={r.photoKey} img={r.image} w={900} alt={r.name} />
            <button className="icon-btn glass" style={{ position: "absolute", top: 12, left: 12 }} onClick={back} aria-label="Back"><Ms n="arrow_back" /></button>
          </div>
        </div>

        <div className="page-pad stack gap10" style={{ paddingTop: 18 }}>
          <div className="row gap8"><DietMark diet={r.diet} /><span className="overline" style={{ color: "var(--brandInk)" }}>{(place || r.cuisine).toUpperCase()} · {dietLabel.toUpperCase()}</span></div>
          <h1 className="serif" style={{ margin: 0, fontSize: 30, lineHeight: 1.06 }}>{r.name}</h1>
          <div className="row gap8"><Shazia size={22} /><span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink2)" }}>{byline}</span></div>
          {r.altNames?.length ? <span className="muted" style={{ fontSize: 13 }}>Also called {r.altNames.slice(0, 4).join(", ")}</span> : null}
          {r.description && r.source !== "ai" ? <span style={{ fontSize: 14, lineHeight: 1.5, color: "var(--ink2)" }}>{r.description}</span> : null}
          {awaiting ? (
            <div className="note" style={{ background: "var(--saffronTint)", color: "var(--saffronInk)" }}>
              <Ms n="hourglass_top" />Written by AI and waiting for Shazia to check it. Quantities and timings may need adjusting.
            </div>
          ) : null}
          <div className="row wrap gap6" style={{ paddingTop: 4 }}>
            {[["schedule", `${r.prepMin + r.cookMin} min`], ["bar_chart", r.difficulty], ["group", `Serves ${serves}`]].map(([icon, label]) => (
              <span key={icon} className="pill" style={{ height: 34 }}><Ms n={icon} size={17} style={{ color: "var(--ink3)" }} />{label}</span>
            ))}
            <span className="row" style={{ gap: 4 }}>
              <button onClick={() => setServes((s) => Math.max(1, s - 1))} aria-label="Fewer servings" className="icon-btn" style={{ width: 34, height: 34 }}><Ms n="remove" size={18} /></button>
              <button onClick={() => setServes((s) => Math.min(12, s + 1))} aria-label="More servings" className="icon-btn" style={{ width: 34, height: 34 }}><Ms n="add" size={18} /></button>
            </span>
          </div>
        </div>

        {expanding ? (
          <div className="page-pad" style={{ paddingTop: 20 }}><Writing /></div>
        ) : err ? (
          <div className="page-pad" style={{ paddingTop: 20 }}><Retry err={err} onRetry={() => expand(r)} /></div>
        ) : (
          <>
            <div className="page-pad stack" style={{ paddingTop: 22 }}>
              <Overline style={{ paddingBottom: 6 }}>Ingredients</Overline>
              {r.ingredients.map((i, n) => (
                <div key={`${i.name}-${n}`} className="row gap12" style={{ minHeight: 48, borderBottom: "1px solid var(--line)", padding: "6px 0" }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--brand)", flexShrink: 0 }} />
                  <span className="grow stack" style={{ gap: 1 }}>
                    <span style={{ fontSize: 15, fontWeight: 500 }}>{i.name}</span>
                    {i.note ? <span className="muted" style={{ fontSize: 12 }}>{i.note}</span> : null}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "var(--ink2)", fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{scaleQty(i, r.servings, serves)}</span>
                </div>
              ))}
            </div>

            <div className="page-pad stack gap16" style={{ paddingTop: 24 }}>
              <Overline>Steps</Overline>
              {r.steps.map((s, i) => (
                <div key={i} className="row gap14" style={{ alignItems: "flex-start" }}>
                  <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: "50%", background: "var(--brandTint)", color: "var(--brandInk)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}>{i + 1}</span>
                  <span style={{ fontSize: 15, lineHeight: 1.55, paddingTop: 3 }}>{s.text}</span>
                </div>
              ))}
            </div>

            <div className="page-pad stack gap14" style={{ paddingTop: 24 }}>
              {r.tips.length ? (
                <div className="stack gap10" style={{ padding: 16, borderRadius: 20, background: "var(--saffronTint)" }}>
                  <span className="overline row gap6" style={{ color: "var(--saffronInk)" }}><Ms n="tips_and_updates" fill size={16} />Shazia&apos;s tips</span>
                  {r.tips.map((t) => <span key={t} style={{ fontSize: 14, lineHeight: 1.5 }}>{t}</span>)}
                </div>
              ) : null}
              {r.sources?.length ? (
                <div className="stack gap6">
                  <Overline>{r.origin === "ai" ? "Written from these recipes" : "Sources"}</Overline>
                  {r.sources.map((s) => (
                    <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="row gap8" style={{ fontSize: 14, fontWeight: 600, color: "var(--brandInk)" }}>
                      <Ms n="open_in_new" size={17} /><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
                    </a>
                  ))}
                </div>
              ) : null}
              {r.image?.attribution ? (
                <span style={{ fontSize: 12, lineHeight: 1.5, color: "var(--ink3)" }}>
                  Photo: {r.image.attribution}.{" "}
                  {r.image.href ? <a href={r.image.href} target="_blank" rel="noreferrer" style={{ color: "var(--brandInk)", fontWeight: 700 }}>Source</a> : null}
                  {r.image.licenseUrl ? <>{" · "}<a href={r.image.licenseUrl} target="_blank" rel="noreferrer license" style={{ color: "var(--brandInk)", fontWeight: 700 }}>Licence</a></> : null}
                </span>
              ) : null}
              {r.origin === "ai" || r.source === "ai" ? (
                <div className="note" style={{ background: "var(--surface2)", color: "var(--ink2)" }}>
                  <Ms n="info" />This recipe was written with AI. Trust your eyes and nose: cook meat, eggs and fish all the way through.
                </div>
              ) : null}
              <Link href="/" className="btn btn-secondary" style={{ marginTop: 6 }}><Ms n="auto_awesome" />Ask Shazia Something Else</Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Writing() {
  return (
    <div className="stack gap10" aria-busy="true">
      <div className="row gap10"><Shazia size={28} /><span style={{ fontSize: 14, fontWeight: 600, color: "var(--ink2)" }}>Shazia is finding the full recipe. This can take a minute…</span></div>
      {[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ height: 44, borderRadius: 14, opacity: 1 - i * 0.2 }} />)}
    </div>
  );
}

function Retry({ err, onRetry }: { err: string; onRetry: () => void }) {
  return (
    <div className="stack gap10" style={{ alignItems: "flex-start" }}>
      <span className="muted" style={{ fontSize: 14 }}>{err}</span>
      <button className="btn btn-secondary" onClick={onRetry}><Ms n="refresh" />Try Again</button>
    </div>
  );
}
