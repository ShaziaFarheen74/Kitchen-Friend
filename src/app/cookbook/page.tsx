"use client";
import Link from "next/link";
import { useState } from "react";
import { Chip, Ms, OriginBadge, Photo } from "@/components/ui";
import { COOKBOOK_FIXED, COOKBOOK_TABS } from "@/lib/data/content";
import { CATALOG_RECIPES } from "@/lib/data/recipes";
import { totalMin } from "@/lib/kitchen";
import { useApp } from "@/lib/store";
import type { Recipe } from "@/lib/types";

// "My collections" isn't built yet, so that tab shows the AI-discovered recipes you have opened instead.
const TABS: [string, string][] = [...COOKBOOK_TABS.filter(([k]) => k !== "mine"), ["ai", "AI discoveries"]];

export default function Cookbook() {
  const data = useApp((s) => s.data);
  const recipe = useApp((s) => s.recipe);
  const opened = useApp((s) => s.sessionRecipes);
  const toggleSaved = useApp((s) => s.toggleSaved);
  const [tab, setTab] = useState("fav");
  const [q, setQ] = useState("");
  const [veg, setVeg] = useState(false);
  const [quick, setQuick] = useState(false);

  const all = Object.values(CATALOG_RECIPES);
  const ids: string[] =
    tab === "fav" ? data.saved
    : tab === "recent" ? Array.from(new Set(data.cooked.map((c) => c.recipeId)))
    : tab === "quick" ? all.filter((r) => totalMin(r) <= 20).map((r) => r.id)
    : tab === "ai" ? Object.values({ ...data.recipes, ...opened }).filter((r) => r.complete && (r.origin === "ai" || r.source === "ai")).map((r) => r.id)
    : COOKBOOK_FIXED[tab] ?? [];
  const query = q.trim().toLowerCase();
  const list = ids
    .map((id) => recipe(id))
    .filter((r): r is Recipe => !!r)
    .filter((r) => (!query || r.name.toLowerCase().includes(query)) && (!veg || r.diet === "veg") && (!quick || totalMin(r) <= 30));
  const rating = (id: string) => data.cooked.find((c) => c.recipeId === id && c.rating)?.rating;

  return (
    <main className="page page-pad stack gap16" style={{ paddingTop: "calc(var(--safe-top) + 24px)" }}>
      <h1 className="serif" style={{ margin: 0, fontSize: 32 }}>Cookbook</h1>
      <label className="input">
        <Ms n="search" size={22} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your recipes" aria-label="Search your recipes" />
      </label>
      <div className="hscroll bleed">
        {TABS.map(([k, label]) => <button key={k} className="tabpill" style={{ height: 38 }} aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      <div className="row gap8">
        <Chip size="md" on={veg} icon={veg ? "check" : "filter_list"} onClick={() => setVeg(!veg)}>Veg only</Chip>
        <Chip size="md" on={quick} icon={quick ? "check" : "filter_list"} onClick={() => setQuick(!quick)}>Under 30 min</Chip>
      </div>
      {list.length ? (
        <div className="grid2" style={{ gap: 12 }}>
          {list.map((r) => {
            const saved = data.saved.includes(r.id);
            const stars = rating(r.id);
            return (
              <div key={r.id} className="stack gap8">
                <div style={{ position: "relative", aspectRatio: "4/5" }}>
                  <Link href={`/recipe/${encodeURIComponent(r.id)}`} aria-label={r.name}><Photo k={r.photoKey} img={r.image} w={500} radius={22} alt={r.name} credit={false} /></Link>
                  <button onClick={() => toggleSaved(r.id)} aria-label={saved ? "Remove from favourites" : "Save"} aria-pressed={saved} className="icon-btn glass" style={{ position: "absolute", top: 8, right: 8, width: 40, height: 40, color: saved ? "#D91E63" : "#2B1420" }}>
                    <Ms n="favorite" fill={saved} size={20} />
                  </button>
                </div>
                <Link href={`/recipe/${encodeURIComponent(r.id)}`} className="stack" style={{ gap: 2, color: "var(--ink)" }}>
                  <span className="serif" style={{ fontSize: 16, lineHeight: 1.15 }}>{r.name}</span>
                  <OriginBadge origin={r.origin} status={r.status} />
                  <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink3)" }}>
                    {totalMin(r)} min · {r.difficulty}{stars ? ` · ${"★".repeat(stars)}` : ""}
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="stack gap12" style={{ alignItems: "center", textAlign: "center", padding: "24px 8px" }}>
          <div style={{ position: "relative", width: 180, height: 120 }}>
            <div style={{ position: "absolute", left: 8, top: 18, width: 80, height: 96, borderRadius: 20, background: "var(--brandTint)", transform: "rotate(-10deg)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--brandInk)" }}><Ms n="restaurant" size={28} /></div>
            <div style={{ position: "absolute", right: 8, top: 18, width: 80, height: 96, borderRadius: 20, background: "var(--saffronTint)", transform: "rotate(10deg)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--saffronInk)" }}><Ms n="menu_book" size={28} /></div>
            <div style={{ position: "absolute", left: 48, top: 2, width: 84, height: 106, borderRadius: 22, background: "var(--surface)", border: "1px solid var(--line)", boxShadow: "var(--shadow)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--brand)" }}><Ms n="favorite" fill size={34} /></div>
          </div>
          <span className="serif" style={{ fontSize: 24 }}>Nothing here yet</span>
          <span className="muted" style={{ fontSize: 14, lineHeight: 1.5, maxWidth: 280 }}>
            {tab === "ai" ? "Recipes Shazia writes for you will be kept here." : tab === "recent" ? "Dishes you finish in cook mode show up here." : "Try another filter, or save a recipe with the heart."}
          </span>
          <Link href="/pantry" className="btn btn-primary" style={{ height: 50, padding: "0 22px", fontSize: 15 }}>Cook From My Kitchen</Link>
        </div>
      )}
      {data.shopping.length ? <ShoppingList /> : null}
    </main>
  );
}

function ShoppingList() {
  const shopping = useApp((s) => s.data.shopping);
  const { toggleShopping, removeShopping, addPantry, say } = useApp.getState();
  const bought = shopping.filter((s) => s.done);
  return (
    <section className="stack gap10" style={{ paddingTop: 10 }} id="shopping">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="h-section">Shopping list</span>
        {bought.length ? (
          <button className="btn-text" style={{ border: "none", cursor: "pointer" }} onClick={() => { addPantry(bought.map((b) => ({ name: b.name, qty: b.qty, unit: b.unit }))); bought.forEach((b) => removeShopping(b.name)); say(`Moved ${bought.length} to your kitchen`); }}>
            Move bought to kitchen
          </button>
        ) : null}
      </div>
      <div className="list">
        {shopping.map((s) => (
          <div key={s.name} className="row gap10" style={{ padding: "6px 6px 6px 12px" }}>
            <button role="checkbox" aria-checked={s.done} onClick={() => toggleShopping(s.name)} className="row gap10 grow" style={{ minHeight: 44, border: "none", background: "none", color: "var(--ink)", textAlign: "left", cursor: "pointer", fontSize: 15, fontWeight: 600, textDecoration: s.done ? "line-through" : undefined, opacity: s.done ? 0.55 : 1 }}>
              <Ms n={s.done ? "check_box" : "check_box_outline_blank"} fill size={22} style={{ color: s.done ? "var(--brand)" : "var(--ink3)" }} />
              {s.name}
            </button>
            <button onClick={() => removeShopping(s.name)} aria-label={`Remove ${s.name}`} style={{ width: 38, height: 40, border: "none", background: "none", color: "var(--ink3)", cursor: "pointer" }}><Ms n="close" size={20} /></button>
          </div>
        ))}
      </div>
    </section>
  );
}
