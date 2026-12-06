"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DietMark, Ms, Photo } from "@/components/ui";
import { ApiError, get } from "@/lib/api";
import { useApp } from "@/lib/store";
import type { LibraryCard } from "@/lib/library/types";

/*
 * Meal Plan: pick how many days and which meals, get a plan of dishes from Shazia's library.
 * No AI: every dish is a real, kitchen-tested recipe. Swap any one dish, or reshuffle the lot.
 */

type PlanMeal = "breakfast" | "lunch" | "dinner" | "snacks";
interface Plan { days: { day: number; meals: Partial<Record<PlanMeal, LibraryCard>> }[]; spares: Partial<Record<PlanMeal, LibraryCard[]>> }

const MEAL_LABEL: Record<PlanMeal, [string, string]> = {
  breakfast: ["Breakfast", "wb_twilight"],
  lunch: ["Lunch", "light_mode"],
  dinner: ["Dinner", "dark_mode"],
  snacks: ["Snack", "coffee"],
};
const ALL_MEALS: PlanMeal[] = ["breakfast", "lunch", "dinner", "snacks"];
const DAY_CHOICES = [1, 3, 5, 7];

const dayName = (offset: number) => {
  if (offset === 0) return "Today";
  if (offset === 1) return "Tomorrow";
  return new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-IN", { weekday: "long" });
};

export default function MealPlan() {
  const diet = useApp((s) => s.data.prefs.diet);
  const [days, setDays] = useState(7);
  const [meals, setMeals] = useState<PlanMeal[]>(["breakfast", "lunch", "dinner"]);
  const [veg, setVeg] = useState(diet === "Vegetarian" || diet === "Vegan");
  const [seed, setSeed] = useState(() => Math.floor(Date.now() / 86_400_000));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setErr(null);
    const q = new URLSearchParams({ days: String(days), meals: meals.join(","), diet: veg ? "Vegetarian" : diet, seed: String(seed) });
    get<Plan>(`/api/recipes/plan?${q}`, ctrl.signal)
      .then(setPlan)
      .catch((e) => { if ((e as Error).name !== "AbortError") setErr(e instanceof ApiError ? e.message : "Couldn't make a plan. Please try again."); })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [days, meals, veg, diet, seed]);

  const toggleMeal = (m: PlanMeal) =>
    setMeals((cur) => (cur.includes(m) ? (cur.length > 1 ? cur.filter((x) => x !== m) : cur) : ALL_MEALS.filter((x) => x === m || cur.includes(x))));

  // Swap one dish for the next spare one of that meal (on the device; no new request).
  const swap = (day: number, meal: PlanMeal) =>
    setPlan((p) => {
      if (!p) return p;
      const spare = p.spares[meal] ?? [];
      if (!spare.length) return p;
      const [next, ...rest] = spare;
      const old = p.days[day].meals[meal];
      return {
        days: p.days.map((d) => (d.day === day ? { ...d, meals: { ...d.meals, [meal]: next } } : d)),
        spares: { ...p.spares, [meal]: old ? [...rest, old] : rest },
      };
    });

  return (
    <main className="page">
      <div className="page-pad stack gap6" style={{ paddingTop: "calc(var(--safe-top) + 20px)" }}>
        <h1 className="h-display" style={{ margin: 0 }}>Meal <em className="brand">Plan</em></h1>
        <p className="muted" style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>A plan of home dishes from across India. Tap a dish for the recipe.</p>
      </div>

      <div className="page-pad stack gap12" style={{ paddingTop: 16 }}>
        <div className="card stack gap12" style={{ padding: 14, borderRadius: 22 }}>
          <div className="stack gap6">
            <span className="overline">How many days</span>
            <div className="row wrap gap6" role="group" aria-label="How many days">
              {DAY_CHOICES.map((n) => (
                <button key={n} onClick={() => setDays(n)} aria-pressed={days === n} className="pill"
                  style={{ cursor: "pointer", border: "1.5px solid", borderColor: days === n ? "var(--brand)" : "var(--line2)", background: days === n ? "var(--brandTint)" : "transparent", color: days === n ? "var(--brandInk)" : "var(--ink2)", fontWeight: 700 }}>
                  {n === 1 ? "1 day" : `${n} days`}
                </button>
              ))}
            </div>
          </div>
          <div className="stack gap6">
            <span className="overline">Which meals</span>
            <div className="row wrap gap6" role="group" aria-label="Which meals">
              {ALL_MEALS.map((m) => {
                const on = meals.includes(m);
                return (
                  <button key={m} onClick={() => toggleMeal(m)} aria-pressed={on} className="pill"
                    style={{ cursor: "pointer", border: "1.5px solid", borderColor: on ? "var(--brand)" : "var(--line2)", background: on ? "var(--brandTint)" : "transparent", color: on ? "var(--brandInk)" : "var(--ink2)", fontWeight: 700 }}>
                    <Ms n={on ? "check" : MEAL_LABEL[m][1]} size={17} />{MEAL_LABEL[m][0]}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="row" style={{ justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <label className="row gap8" style={{ fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
              <input type="checkbox" checked={veg} onChange={(e) => setVeg(e.target.checked)} style={{ width: 18, height: 18, accentColor: "var(--brand)" }} />
              Vegetarian only
            </label>
            <button onClick={() => setSeed((s) => s + 1)} className="btn btn-secondary" style={{ width: "auto", height: 40, padding: "0 14px", fontSize: 13 }}>
              <Ms n="shuffle" size={18} />New Plan
            </button>
          </div>
        </div>

        {err ? (
          <div className="card stack gap10" style={{ padding: 16, alignItems: "flex-start" }}>
            <span className="muted" style={{ fontSize: 14 }}>{err}</span>
            <button className="btn btn-secondary" style={{ width: "auto" }} onClick={() => setSeed((s) => s + 1)}><Ms n="refresh" />Try Again</button>
          </div>
        ) : loading && !plan ? (
          [0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 160, borderRadius: 22 }} />)
        ) : plan ? (
          <div className="stack gap12" style={{ opacity: loading ? 0.5 : 1, transition: "opacity 150ms" }} aria-busy={loading}>
            {plan.days.map((d) => (
              <section key={d.day} className="card stack" style={{ padding: 14, borderRadius: 22, gap: 10 }} aria-label={dayName(d.day)}>
                <span className="serif" style={{ fontSize: 20 }}>{dayName(d.day)}</span>
                {meals.map((m) => {
                  const c = d.meals[m];
                  if (!c) return null;
                  return (
                    <div key={m} className="row gap10">
                      <Link href={`/recipe/${encodeURIComponent(c.id)}`} className="row gap10 grow" style={{ minWidth: 0, color: "var(--ink)" }}>
                        <div style={{ width: 60, height: 60, flexShrink: 0 }}><Photo k={c.photoKey} img={c.image} w={200} radius={12} credit={false} alt={c.name} /></div>
                        <span className="stack grow" style={{ gap: 2, minWidth: 0 }}>
                          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--ink3)", textTransform: "uppercase" }}>{MEAL_LABEL[m][0]}</span>
                          <span className="row gap6" style={{ minWidth: 0 }}><DietMark diet={c.diet} /><span style={{ fontSize: 15, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span></span>
                          <span style={{ fontSize: 12, color: "var(--ink3)" }}>{c.totalMin} min{c.state ? ` · ${c.state}` : ""}</span>
                        </span>
                      </Link>
                      <button onClick={() => swap(d.day, m)} className="icon-btn" aria-label={`Swap ${MEAL_LABEL[m][0].toLowerCase()} on ${dayName(d.day)}`} disabled={!plan.spares[m]?.length}>
                        <Ms n="sync" size={20} />
                      </button>
                    </div>
                  );
                })}
              </section>
            ))}
            <span className="muted" style={{ fontSize: 12, textAlign: "center" }}>Every dish comes from Shazia&apos;s recipe library. Tap <Ms n="sync" size={14} /> to swap one.</span>
          </div>
        ) : null}
      </div>
    </main>
  );
}
