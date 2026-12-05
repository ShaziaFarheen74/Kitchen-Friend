"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { QuickSheet } from "@/components/QuickSheet";
import { Ms, Photo, Shazia } from "@/components/ui";
import { greeting, ingredientPhoto, pantryTag, soonLabel } from "@/lib/kitchen";
import { useApp } from "@/lib/store";
import type { IdeasMode } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const data = useApp((s) => s.data);
  const account = useApp((s) => s.account);
  const setTheme = useApp((s) => s.setTheme);
  const runIdeas = useApp((s) => s.runIdeas);
  const recipe = useApp((s) => s.recipe);
  const say = useApp((s) => s.say);
  const [quick, setQuick] = useState(false);

  const items = Object.values(data.pantry);
  const soon = items.filter((i) => i.soon || i.cat === "left");
  const cookR = data.cook ? recipe(data.cook.recipeId) : null;

  const ideas = (mode: IdeasMode) => {
    if (items.length === 0) {
      say("Add a few ingredients first", true);
      return router.push("/pantry");
    }
    runIdeas({ mode, timeMin: mode === "pantry" ? ptimeMin(data.prefs.ptime) : null }, { fresh: true });
    router.push("/ideas");
  };

  const situations: [string, string, string, string, () => void][] = [
    ["Missing an ingredient", "Find a smart swap", "swap_horiz", "brand", () => router.push("/missing")],
    ["Leftover rescue", "Reuse cooked food safely", "recycling", "plum", () => router.push("/leftover")],
    ["Quick meal", "Short on time?", "timer", "saffron", () => setQuick(true)],
    ["Use before it expires", soon[0] ? `Your ${soon[0].name.toLowerCase()} needs using` : "Mark items as Use soon", "eco", "fresh", () => (soon.length ? ideas("expiring") : router.push("/pantry"))],
    ["Surprise me", "Something new tonight", "casino", "heat", () => ideas("surprise")],
    ["Fix my dish", "Too salty, spicy, watery…", "healing", "danger", () => router.push("/fix")],
  ];
  const initial = (data.name || (account?.kind === "guest" ? "G" : "S")).charAt(0).toUpperCase();

  return (
    <main className="page">
      <div className="page-pad row" style={{ justifyContent: "space-between", paddingTop: 8 }}>
        <div className="stack" style={{ gap: 2 }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: "var(--ink3)" }}>{greeting(data.name)}</span>
          <span className="serif" style={{ fontSize: 22, lineHeight: 1.1 }}>
            Shazia&apos;s <em>Kitchen Friend</em>
          </span>
        </div>
        <div className="row gap8">
          <button className="icon-btn theme-btn" onClick={() => setTheme(data.theme === "light" ? "dark" : "light")} aria-label="Switch light or dark mode">
            <Ms n={data.theme === "light" ? "dark_mode" : "light_mode"} />
          </button>
          <Link href="/profile" aria-label="Your profile" className="icon-btn" style={{ border: "none", background: "linear-gradient(135deg,#D91E63,#FFB627)", color: "#FFFFFF", fontSize: 16, fontWeight: 800 }}>
            {initial}
          </Link>
        </div>
      </div>

      <div className="page-pad stack gap8" style={{ paddingTop: 22 }}>
        <h1 className="h-display">
          What&apos;s happening in your <em className="brand">kitchen</em> today?
        </h1>
        <p className="muted" style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>Whatever you have, Shazia will help you figure out what to cook.</p>
      </div>

      <div className="page-pad" style={{ paddingTop: 18 }}>
        <div className="card r26" style={{ borderRadius: 28 }}>
          <div style={{ position: "relative", height: 124 }}>
            <Photo k="market" w={800} alt="Fresh vegetables" />
            <div style={{ position: "absolute", top: 14, left: 14, pointerEvents: "none", display: "flex", alignItems: "center", gap: 6, padding: "7px 12px 7px 9px", borderRadius: 9999, background: "#FFB627", color: "#2B1420", fontSize: 13, fontWeight: 800, transform: "rotate(-2deg)", boxShadow: "0 6px 16px rgba(138,82,0,0.25)" }}>
              <Ms n="skillet" fill size={17} />
              What can I cook?
            </div>
          </div>
          <div className="stack gap14" style={{ padding: "16px 16px 18px" }}>
            <Link href="/pantry?focus=1" className="fake-search">
              <Ms n="search" size={22} style={{ color: "var(--brandInk)" }} />
              Add ingredients, e.g. potatoes, rice…
            </Link>
            <div className="grid3">
              <Link href="/snap" className="add-tile t-brand"><Ms n="photo_camera" />Snap fridge</Link>
              <Link href="/pantry" className="add-tile t-saffron"><Ms n="touch_app" />Tap items</Link>
              <Link href="/pantry?voice=1" className="add-tile t-plum"><Ms n="mic" />Speak</Link>
            </div>
            <div className="stack gap8">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className="overline">In your kitchen</span>
                <Link href="/pantry" style={{ height: 32, display: "flex", alignItems: "center", padding: "0 4px", fontSize: 12, fontWeight: 800 }}>Edit · {items.length}</Link>
              </div>
              {items.length ? (
                <div className="row wrap gap6">
                  {items.slice(0, 5).map((i) => {
                    const t = pantryTag(i);
                    const plain = t.tone === "fresh" || t.tone === "plain";
                    return (
                      <span key={i.name} className="pill" style={plain ? undefined : { background: `var(--${t.tone}Tint)`, color: t.tone === "plum" ? "var(--plumInk)" : `var(--${t.tone})` }}>
                        {i.name}
                      </span>
                    );
                  })}
                  {items.length > 5 ? <span className="pill" style={{ background: "transparent", color: "var(--ink3)" }}>+{items.length - 5} more</span> : null}
                </div>
              ) : (
                <span style={{ fontSize: 13, color: "var(--ink2)" }}>Nothing yet. Add three things and Shazia will suggest dishes.</span>
              )}
            </div>
            <button className="btn btn-primary" onClick={() => ideas("pantry")} style={{ fontSize: 15 }}>
              <Ms n="auto_awesome" fill />
              Show Me What I Can Cook
            </button>
          </div>
        </div>
      </div>

      <div className="page-pad" style={{ paddingTop: 14 }}>
        <Link href="/chat" className="row gap12" style={{ width: "100%", padding: "12px 14px", borderRadius: 20, border: "1px solid var(--line)", background: "var(--plumTint)", color: "var(--ink)" }}>
          <Shazia size={38} />
          <span className="grow stack" style={{ gap: 2 }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>Or just tell Shazia what&apos;s going on</span>
            <span style={{ fontSize: 12, color: "var(--ink2)" }}>&ldquo;I have rice and curd, and no time to shop…&rdquo;</span>
          </span>
          <Ms n="forum" size={22} style={{ color: "var(--plumInk)" }} />
        </Link>
      </div>

      {data.cook && cookR ? (
        <div className="page-pad" style={{ paddingTop: 14 }}>
          <div className="row gap12" style={{ padding: 10, background: "var(--surface)", border: "1.5px solid var(--brand)", borderRadius: 20 }}>
            <div style={{ width: 52, height: 52, flexShrink: 0 }}><Photo k={cookR.photoKey} img={cookR.image} w={300} radius={14} credit={false} /></div>
            <div className="grow stack" style={{ gap: 5 }}>
              <span className="overline" style={{ color: "var(--brandInk)" }}>Pick up where you left off</span>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{cookR.name} · Step {data.cook.step + 1} of {cookR.steps.length || "?"}</span>
              <div style={{ height: 5, borderRadius: 3, background: "var(--surface3)" }}>
                <div style={{ width: `${cookR.steps.length ? Math.round(((data.cook.step + 1) / cookR.steps.length) * 100) : 0}%`, height: 5, borderRadius: 3, background: "var(--brand)" }} />
              </div>
            </div>
            <Link href={`/cook/${encodeURIComponent(cookR.id)}`} aria-label="Resume cooking" className="icon-btn" style={{ width: 46, height: 46, border: "none", background: "var(--brand)", color: "#FFFFFF" }}>
              <Ms n="play_arrow" fill size={26} />
            </Link>
          </div>
        </div>
      ) : null}

      <div className="page-pad stack gap12" style={{ paddingTop: 28 }}>
        <span className="h-section">Other kitchen situations</span>
        <div className="grid2">
          {situations.map(([t, d, icon, tone, go]) => (
            <button key={t} className="sit" onClick={go}>
              <span className="ico" style={{ background: `var(--${tone}Tint)`, color: tone === "fresh" || tone === "heat" || tone === "danger" ? `var(--${tone})` : `var(--${tone}Ink)` }}>
                <Ms n={icon} fill size={22} />
              </span>
              <span className="stack" style={{ gap: 2 }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>{t}</span>
                <span style={{ fontSize: 12, lineHeight: 1.35, color: "var(--ink3)" }}>{d}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {soon.length ? (
        <div className="stack gap12" style={{ paddingTop: 28 }}>
          <div className="page-pad row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
            <span className="h-section">Use these first</span>
            <button className="btn-text" style={{ border: "none", padding: "6px 0", cursor: "pointer" }} onClick={() => ideas("expiring")}>Cook with them</button>
          </div>
          <div className="hscroll" style={{ gap: 12, padding: "0 20px" }}>
            {soon.map((p) => (
              <div key={p.name} className="stack gap6" style={{ width: 112, flexShrink: 0 }}>
                <div style={{ width: 112, height: 112 }}><Photo k={ingredientPhoto(p)} w={300} radius={20} credit={false} /></div>
                <span style={{ fontSize: 14, fontWeight: 700 }}>{p.name}</span>
                <span className="row gap6" style={{ fontSize: 12, fontWeight: 600, color: p.cat === "left" ? "var(--plumInk)" : "var(--heat)" }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: "currentColor" }} />
                  {soonLabel(p)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {quick ? <QuickSheet onClose={() => setQuick(false)} /> : null}
    </main>
  );
}

function ptimeMin(p: string): number | null {
  const m = parseInt(p, 10);
  return Number.isFinite(m) && !p.includes("+") ? m : null;
}
