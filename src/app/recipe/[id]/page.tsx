"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DietMark, Ms, OriginBadge, Overline, Photo, Seg, Shazia, useBack } from "@/components/ui";
import { post, ApiError } from "@/lib/api";
import { ingredientView, scaleQty } from "@/lib/kitchen";
import { useApp } from "@/lib/store";
import type { Recipe } from "@/lib/types";

export default function RecipePage() {
  const { id: raw } = useParams<{ id: string }>();
  const id = decodeURIComponent(raw);
  const router = useRouter();
  const back = useBack();
  const r = useApp((s) => s.recipe(id));
  const data = useApp((s) => s.data);
  const swap = useApp((s) => s.swap);
  const { rememberRecipe, loadRecipe, toggleSaved, startCook, addShopping, say } = useApp.getState();
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [serves, setServes] = useState(data.prefs.household);
  const [tab, setTab] = useState(0);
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

  // An idea Shazia suggested arrives as a summary. Opening it fetches the full recipe: from the
  // library when the dish is there, otherwise written once by the AI helper and saved for everyone.
  const expand = async (recipe: Recipe) => {
    setExpanding(true);
    setErr(null);
    try {
      const pantry = Object.values(data.pantry).map(({ name, qty, unit, soon }) => ({ name, qty, unit, soon }));
      const res = await post<{ recipe: Recipe }>("/api/ai/recipe", { recipe, pantry, prefs: data.prefs });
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
            <Link href="/explore" className="btn btn-secondary" style={{ width: "100%", maxWidth: 320 }}>Back to Explore</Link>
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
        <Link href="/" className="btn btn-primary" style={{ width: "100%", maxWidth: 320 }}>Back to Kitchen</Link>
      </main>
    );

  const ings = ingredientView(r, data.pantry, swap);
  const missing = ings.filter((i) => !i.have);
  const saved = data.saved.includes(r.id);
  const swapped = swap && swap.recipeId === r.id ? swap : null;
  const dietLabel = r.diet === "veg" ? "VEGETARIAN" : r.diet === "egg" ? "CONTAINS EGG" : "NON-VEG";
  const ready = r.complete && r.steps.length > 0;
  const awaiting = r.origin === "ai" && r.status === "pending_review";
  const byline = r.source === "catalog" ? "Kitchen-tested by Shazia"
    : r.source === "ai" ? "An idea from Shazia. Finding the full recipe…"
    : awaiting ? "Written by Shazia's AI helper. Not yet reviewed."
    : r.origin === "ai" ? "Found by Shazia's AI helper, reviewed and approved"
    : "From Shazia's recipe library";
  const place = [r.state, r.region && r.region !== "Other" ? `${r.region} India` : ""].filter(Boolean)[0] ?? r.cuisine;

  const toList = () => {
    if (!missing.length) return say("You have everything");
    const n = addShopping(missing.map((i) => ({ name: i.name, qty: i.qty == null ? null : (i.qty * serves) / r.servings, unit: i.unit })), r.id);
    say(n ? `Added ${n} to your shopping list` : "Already on your shopping list");
  };
  const cook = () => {
    startCook(r.id);
    router.push(`/cook/${encodeURIComponent(r.id)}`);
  };
  const seeSwaps = (missingName: string) =>
    router.push(`/missing?dish=${encodeURIComponent(r.name)}&missing=${encodeURIComponent(missingName)}&rid=${encodeURIComponent(r.id)}&auto=1`);

  return (
    <main className="screen">
      <div className="screen-body" style={{ padding: "calc(var(--safe-top) + 6px) 0 24px", gap: 0 }}>
        <div style={{ padding: "6px 8px 0" }}>
          <div style={{ position: "relative", height: 290, borderRadius: 32, overflow: "hidden", background: "var(--surface2)" }}>
            <Photo k={r.photoKey} img={r.image} w={900} alt={r.name} />
            <div className="row" style={{ position: "absolute", top: 12, left: 12, right: 12, justifyContent: "space-between", pointerEvents: "none" }}>
              <button className="icon-btn glass" style={{ pointerEvents: "auto" }} onClick={back} aria-label="Back"><Ms n="arrow_back" /></button>
              <button className="icon-btn glass heart" style={{ pointerEvents: "auto", color: saved ? "#D91E63" : "#2B1420" }} onClick={() => toggleSaved(r.id)} aria-label={saved ? "Remove from favourites" : "Save recipe"} aria-pressed={saved}>
                <Ms n="favorite" fill={saved} />
              </button>
            </div>
          </div>
        </div>
        <div className="page-pad stack gap10" style={{ paddingTop: 20 }}>
          <div className="row gap8"><DietMark diet={r.diet} /><span className="overline" style={{ color: "var(--brandInk)" }}>{(place || r.cuisine).toUpperCase()} · {dietLabel}</span></div>
          <h1 className="serif" style={{ margin: 0, fontSize: 32, lineHeight: 1.04 }}>{r.name}</h1>
          <div className="row gap8">
            <Shazia size={24} />
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink2)" }}>{byline}</span>
          </div>
          {r.source === "library" ? <OriginBadge origin={r.origin} status={r.status} curated /> : null}
          {r.altNames?.length ? <span className="muted" style={{ fontSize: 13 }}>Also called {r.altNames.slice(0, 4).join(", ")}</span> : null}
          {r.description && r.source === "library" ? <span style={{ fontSize: 14, lineHeight: 1.5, color: "var(--ink2)" }}>{r.description}</span> : null}
          {awaiting ? (
            <div className="note" style={{ background: "var(--saffronTint)", color: "var(--saffronInk)" }}>
              <Ms n="hourglass_top" />This recipe was written by AI from the recipes listed under Tips, and is waiting for a person to check it. Quantities and timings may need adjusting.
            </div>
          ) : null}
        </div>
        {swapped ? (
          <div className="row gap10" style={{ margin: "14px 20px 0", padding: "12px 14px", borderRadius: 16, background: "var(--plumTint)", color: "var(--plumInk)", fontSize: 13, fontWeight: 700 }}>
            <Ms n="swap_horiz" size={20} />Updated with {swapped.to.toLowerCase()} instead of {swapped.from.toLowerCase()}
          </div>
        ) : null}
        <div className="card" style={{ margin: "16px 20px 0", display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
          {[["PREP", `${r.prepMin} min`], ["COOK", `${r.cookMin} min`], ["LEVEL", r.difficulty]].map(([k, v], i) => (
            <div key={k} className="stack" style={{ padding: "12px 14px", gap: 3, borderRight: i < 2 ? "1px solid var(--line)" : undefined }}>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", color: "var(--ink3)" }}>{k}</span>
              <span style={{ fontSize: 16, fontWeight: 800 }}>{v}</span>
            </div>
          ))}
        </div>
        <div className="card row" style={{ margin: "10px 20px 0", justifyContent: "space-between", padding: "8px 8px 8px 16px", borderRadius: 18 }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>Serves <span style={{ fontVariantNumeric: "tabular-nums" }}>{serves}</span></span>
          <div className="row gap6">
            <button onClick={() => setServes((s) => Math.max(1, s - 1))} aria-label="Fewer servings" className="btn t-brand" style={{ width: 44, height: 40, borderRadius: 12, padding: 0 }}><Ms n="remove" /></button>
            <button onClick={() => setServes((s) => Math.min(12, s + 1))} aria-label="More servings" className="btn" style={{ width: 44, height: 40, borderRadius: 12, padding: 0, background: "var(--brand)", color: "#FFF" }}><Ms n="add" /></button>
          </div>
        </div>
        {missing.length ? (
          <div className="row gap10" style={{ margin: "10px 20px 0", padding: "12px 12px 12px 14px", borderRadius: 16, background: "var(--heatTint)" }}>
            <Ms n="shopping_basket" size={20} style={{ color: "var(--heat)" }} />
            <span className="grow" style={{ fontSize: 13, fontWeight: 600 }}>You&apos;re missing {listOf(missing.map((i) => i.name.toLowerCase()))}.</span>
            <button onClick={() => seeSwaps(missing[0].name)} style={{ height: 36, padding: "0 12px", borderRadius: 12, border: "none", background: "var(--surface)", color: "var(--brandInk)", fontSize: 13, fontWeight: 800, cursor: "pointer" }}>See Swaps</button>
          </div>
        ) : null}
        <div style={{ margin: "18px 20px 0" }}>
          <Seg size="md" label="Recipe sections" value={tab} onChange={setTab} options={[[0, "Ingredients"], [1, "Steps"], [2, "Tips & nutrition"]]} />
        </div>

        {tab === 0 ? (
          <div className="page-pad stack" style={{ paddingTop: 6 }}>
            {ings.map((i) => (
              <div key={i.original} className="row gap12" style={{ minHeight: 54, borderBottom: "1px solid var(--line)" }}>
                <span style={{ width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: i.have ? "var(--fresh)" : "transparent", border: `2px solid ${i.have ? "var(--fresh)" : "var(--brand)"}`, color: "#FFFFFF" }} aria-label={i.have ? "You have this" : "Missing"} role="img">
                  {i.have ? <Ms n="check" size={15} /> : null}
                </span>
                <span className="grow stack" style={{ gap: 1 }}>
                  <span style={{ fontSize: 15, fontWeight: 500 }}>{i.name}</span>
                  {i.note && !i.swapped ? <span className="muted" style={{ fontSize: 12 }}>{i.note}</span> : null}
                  {i.swapped ? <span style={{ fontSize: 12, fontWeight: 700, color: "var(--plumInk)" }}>Swapped in for {i.original.toLowerCase()}</span> : null}
                </span>
                {!i.have ? <button onClick={() => seeSwaps(i.name)} style={{ height: 32, padding: "0 10px", borderRadius: 10, border: "1.5px solid var(--brand)", background: "transparent", color: "var(--brandInk)", fontSize: 12, fontWeight: 800, cursor: "pointer" }}>Swap</button> : null}
                <span style={{ fontSize: 14, fontWeight: 700, color: i.have ? "var(--ink2)" : "var(--brandInk)", fontVariantNumeric: "tabular-nums" }}>{scaleQty(i, r.servings, serves)}</span>
              </div>
            ))}
            {r.equipment.length ? (
              <>
                <Overline style={{ padding: "16px 0 8px" }}>You&apos;ll need</Overline>
                <div className="row wrap gap6">
                  {r.equipment.map((e) => <span key={e} className="pill" style={{ height: "auto", padding: "8px 12px" }}><Ms n="skillet" size={17} style={{ color: "var(--ink3)" }} />{e}</span>)}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {tab === 1 ? (
          <div className="page-pad stack gap16" style={{ paddingTop: 16 }}>
            {expanding ? <Writing /> : err ? <Retry err={err} onRetry={() => expand(r)} /> : r.steps.map((s, i) => (
              <div key={i} className="row gap14" style={{ alignItems: "flex-start" }}>
                <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: "50%", background: "var(--brandTint)", color: "var(--brandInk)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}>{i + 1}</span>
                <span style={{ fontSize: 15, lineHeight: 1.5, paddingTop: 3 }}>{s.text}</span>
              </div>
            ))}
          </div>
        ) : null}

        {tab === 2 ? (
          <div className="page-pad stack gap14" style={{ paddingTop: 16 }}>
            {expanding ? <Writing /> : err ? <Retry err={err} onRetry={() => expand(r)} /> : (
              <>
                {r.tips.length ? (
                  <div className="stack gap10" style={{ padding: 16, borderRadius: 20, background: "var(--saffronTint)" }}>
                    <span className="overline row gap6" style={{ color: "var(--saffronInk)" }}><Ms n="tips_and_updates" fill size={16} />Shazia&apos;s tips</span>
                    {r.tips.map((t) => <span key={t} style={{ fontSize: 14, lineHeight: 1.5 }}>{t}</span>)}
                  </div>
                ) : null}
                {r.nutrition ? (
                  <>
                    <Overline>Nutrition · per serving · estimate</Overline>
                    <div className="grid4">
                      {[["Calories", `${r.nutrition.kcal}`], ["Protein", `${r.nutrition.protein} g`], ["Carbs", `${r.nutrition.carbs} g`], ["Fat", `${r.nutrition.fat} g`]].map(([k, v]) => (
                        <div key={k} className="card stack" style={{ padding: "12px 8px", borderRadius: 16, alignItems: "center", gap: 2 }}>
                          <span style={{ fontSize: 16, fontWeight: 800 }}>{v}</span>
                          <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ink3)" }}>{k}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
                {r.sources?.length ? (
                  <div className="stack gap6">
                    <Overline>{r.origin === "ai" ? "Written from these recipes" : "Sources"}</Overline>
                    {r.sources.map((s) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="row gap8" style={{ fontSize: 14, fontWeight: 600, color: "var(--brandInk)" }}>
                        <Ms n="open_in_new" size={17} /><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
                        <span className="muted" style={{ fontSize: 12, fontWeight: 500, flexShrink: 0 }}>{siteOf(s.url)}</span>
                      </a>
                    ))}
                  </div>
                ) : null}
                {r.image?.attribution ? (
                  <div className="stack gap6">
                    <Overline>Photograph</Overline>
                    <span style={{ fontSize: 13, lineHeight: 1.5, color: "var(--ink2)" }}>
                      {r.image.attribution}.{" "}
                      {r.image.href ? <a href={r.image.href} target="_blank" rel="noreferrer" style={{ color: "var(--brandInk)", fontWeight: 700 }}>View source</a> : null}
                      {r.image.licenseUrl ? <>{" · "}<a href={r.image.licenseUrl} target="_blank" rel="noreferrer license" style={{ color: "var(--brandInk)", fontWeight: 700 }}>Licence</a></> : null}
                    </span>
                  </div>
                ) : r.source === "library" ? (
                  <span className="muted" style={{ fontSize: 12 }}>The picture is a general kitchen photo, not this exact dish.</span>
                ) : null}
                {r.origin === "ai" || r.source === "ai" ? (
                  <div className="note" style={{ background: "var(--surface2)", color: "var(--ink2)" }}>
                    <Ms n="info" />This recipe was written with AI. Trust your eyes and nose: cook meat, eggs and fish all the way through.
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </div>
      <div className="footer row" style={{ gap: 10 }}>
        <button className="btn btn-secondary" style={{ flex: 1, height: 54, fontSize: 13, padding: "0 10px", whiteSpace: "nowrap" }} onClick={toList} title={missing.length ? `Put the ${missing.length} ingredient(s) you don't have on your shopping list` : undefined}>
          <Ms n="add_shopping_cart" />{missing.length ? `Buy ${missing.length} Missing` : "All in Stock"}
        </button>
        <button className="btn btn-primary" style={{ flex: 1.4 }} onClick={cook} disabled={!ready}>
          {ready ? <Ms n="skillet" /> : <span className="spinner" style={{ width: 18, height: 18 }} />}
          {ready ? "Start Cooking" : err ? "Not Ready" : "Finding recipe…"}
        </button>
      </div>
    </main>
  );
}

const listOf = (names: string[]) => (names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`);

const siteOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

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
