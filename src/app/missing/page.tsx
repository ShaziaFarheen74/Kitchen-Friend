"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { DemoBadge, Ms, Overline, Photo, Shazia, TopBar } from "@/components/ui";
import { post, ApiError } from "@/lib/api";
import { CATALOG_RECIPES } from "@/lib/data/recipes";
import { useApp } from "@/lib/store";
import type { SwapOption } from "@/lib/types";

type Res = { intro: string; swaps: SwapOption[]; alternatives: string[]; demo?: boolean };

const DISHES = ["Paneer Butter Masala", "Lahori Chicken Karahi", "Dahi Palak Aloo"];
const MISSES = ["Cream", "Onion", "Butter", "Curd"];

function Missing() {
  const params = useSearchParams();
  const router = useRouter();
  const data = useApp((s) => s.data);
  const recipe = useApp((s) => s.recipe);
  const { applySwap, say } = useApp.getState();
  const [dish, setDish] = useState(params.get("dish") ?? "");
  const [miss, setMiss] = useState(params.get("missing") ?? "");
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const rid = params.get("rid");

  const find = async () => {
    if (!miss.trim()) return say("Tell Shazia what you don't have", true);
    setBusy(true);
    setRes(null);
    setChoice(null);
    try {
      const pantry = Object.values(data.pantry).map(({ name, qty, unit, soon }) => ({ name, qty, unit, soon }));
      setRes(await post<Res>("/api/ai/swaps", { dish: dish.trim(), missing: miss.trim(), pantry, prefs: data.prefs }));
    } catch (e) {
      say(e instanceof ApiError ? e.message : "Couldn't find swaps. Please try again.", true);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (params.get("auto") === "1" && miss) find();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const edit = (f: (v: string) => void) => (v: string) => { f(v); setRes(null); setChoice(null); };
  const chosen = choice != null && res ? res.swaps[choice] : null;

  const apply = () => {
    if (!chosen) return;
    const target =
      (rid && recipe(rid)) ||
      Object.values(CATALOG_RECIPES).find((r) => r.name.toLowerCase() === dish.trim().toLowerCase()) ||
      null;
    if (!target) {
      say(`Use ${chosen.name.toLowerCase()}: ${chosen.use}`);
      return router.back();
    }
    applySwap({ recipeId: target.id, from: miss.trim(), to: chosen.name, use: chosen.use });
    say(`Recipe updated with ${chosen.name.toLowerCase()}`);
    router.push(`/recipe/${encodeURIComponent(target.id)}`);
  };
  const m = miss.trim().toLowerCase();

  return (
    <main className="screen">
      <TopBar title="Missing an ingredient" sub="Find a swap that keeps your dish on track." right={<DemoBadge show={!!res?.demo} />} />
      <div className="screen-body">
        <div className="stack gap8">
          <Overline>What are you making?</Overline>
          <label className="input">
            <Ms n="restaurant_menu" size={20} />
            <input value={dish} onChange={(e) => edit(setDish)(e.target.value)} placeholder="e.g. Paneer butter masala" aria-label="Dish" />
          </label>
          <div className="row wrap gap6">
            {DISHES.map((n) => <button key={n} className="chip sm plain" aria-pressed={dish === n} onClick={() => edit(setDish)(n)}>{n}</button>)}
          </div>
        </div>
        <div className="stack gap8">
          <Overline>What don&apos;t you have?</Overline>
          <label className="input" style={{ borderColor: "var(--brand)" }}>
            <Ms n="remove_shopping_cart" size={20} style={{ color: "var(--brandInk)" }} />
            <input value={miss} onChange={(e) => edit(setMiss)(e.target.value)} placeholder="e.g. Cream" aria-label="Missing ingredient" onKeyDown={(e) => e.key === "Enter" && find()} />
          </label>
          <div className="row wrap gap6">
            {MISSES.map((n) => <button key={n} className="chip sm plain" aria-pressed={miss === n} onClick={() => edit(setMiss)(n)}>{n}</button>)}
          </div>
        </div>
        {!res ? (
          <button className="btn btn-primary" onClick={find} disabled={busy || !miss.trim()}>
            {busy ? <span className="spinner" style={{ width: 20, height: 20 }} /> : <Ms n="swap_horiz" />}
            {busy ? "Finding swaps…" : "Find Swaps"}
          </button>
        ) : (
          <div className="stack gap12" style={{ animation: "skIn 260ms" }}>
            <div className="row gap10" style={{ alignItems: "flex-start" }}>
              <Shazia size={32} />
              <div className="bubble-bot">{res.intro}</div>
            </div>
            {res.swaps.length ? (
              <div className="stack gap10" role="radiogroup" aria-label="Swaps">
                {res.swaps.map((w, i) => {
                  const on = choice === i;
                  return (
                    <button key={w.name} role="radio" aria-checked={on} onClick={() => setChoice(i)} className="row gap12"
                      style={{ alignItems: "flex-start", padding: 14, borderRadius: 20, border: `1.5px solid ${on ? "var(--brand)" : "var(--line)"}`, background: on ? "var(--brandTint)" : "var(--surface)", color: "var(--ink)", textAlign: "left", cursor: "pointer" }}>
                      <Ms n={on ? "radio_button_checked" : "radio_button_unchecked"} size={24} style={{ color: on ? "var(--brandInk)" : "var(--ink3)" }} />
                      <span className="grow stack gap6">
                        <span className="row wrap gap8">
                          <span className="serif" style={{ fontSize: 19 }}>{w.name}</span>
                          {w.closest ? <span style={{ padding: "3px 8px", borderRadius: 9999, background: "#FFB627", color: "#2B1420", fontSize: 10, fontWeight: 800 }}>CLOSEST MATCH</span> : null}
                        </span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--brandInk)" }}>Use: {w.use}</span>
                        <span style={{ fontSize: 13, lineHeight: 1.45, color: "var(--ink2)" }}>{w.effect}</span>
                        {w.warning ? <span className="row gap6" style={{ alignItems: "flex-start", fontSize: 12, lineHeight: 1.4, color: "var(--heat)", fontWeight: 600 }}><Ms n="info" size={16} />{w.warning}</span> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
            {res.alternatives.length ? (
              <>
                <Overline style={{ paddingTop: 6 }}>Or make something that skips it</Overline>
                <div className="grid2">
                  {res.alternatives.map((id) => CATALOG_RECIPES[id]).filter(Boolean).map((a) => (
                    <button key={a.id} onClick={() => router.push(`/recipe/${a.id}`)} className="stack gap6" style={{ padding: 0, border: "none", background: "none", textAlign: "left", color: "var(--ink)", cursor: "pointer" }}>
                      <div style={{ height: 110, width: "100%" }}><Photo k={a.photoKey} img={a.image} w={500} radius={18} credit={false} alt={a.name} /></div>
                      <span className="serif" style={{ fontSize: 16 }}>{a.name}</span>
                      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--fresh)" }}>No {m || "extra"} needed</span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        )}
      </div>
      {res?.swaps.length ? (
        <div className="footer">
          <button className="btn btn-primary" style={{ fontSize: 15 }} onClick={apply} disabled={!chosen}>
            {chosen ? `Update Recipe with ${chosen.name}` : "Choose a Swap"}
          </button>
        </div>
      ) : null}
    </main>
  );
}

export default function Page() {
  return <Suspense><Missing /></Suspense>;
}
