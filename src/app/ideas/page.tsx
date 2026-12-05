"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Chip, DemoBadge, DietMark, Ms, Photo, Shazia, useBack } from "@/components/ui";
import { BADGES, REFINE_OPTIONS } from "@/lib/data/content";
import { matchStats, prefsSummary, timeLabel } from "@/lib/kitchen";
import { useApp, type IdeasRequest } from "@/lib/store";
import type { Idea } from "@/lib/types";

const MIN_THINK_MS = 1400;

export default function Ideas() {
  const router = useRouter();
  const back = useBack();
  const st = useApp((s) => s.ideas);
  const data = useApp((s) => s.data);
  const runIdeas = useApp((s) => s.runIdeas);
  // Show the "thinking" screen for a moment even when the answer comes back instantly.
  const [revealed, setRevealed] = useState(st.status === "done" && Date.now() - st.startedAt > MIN_THINK_MS + 400);
  const [pct, setPct] = useState(0);
  const firstLoad = useRef(!revealed);

  useEffect(() => {
    if (!st.req) router.replace("/");
  }, [st.req, router]);

  // Animated progress while the first answer is on its way.
  useEffect(() => {
    if (revealed || !firstLoad.current) return;
    const iv = setInterval(() => {
      const el = Date.now() - st.startedAt;
      if (st.status === "loading" || el < MIN_THINK_MS) {
        // eases toward 92% so it never "finishes" before the answer arrives
        setPct(Math.min(92, Math.round(92 * (1 - Math.exp(-el / 2600)))));
      } else {
        setPct(100);
        clearInterval(iv);
        setTimeout(() => { setRevealed(true); firstLoad.current = false; }, 380);
      }
    }, 60);
    return () => clearInterval(iv);
  }, [st.status, st.startedAt, revealed]);

  if (!st.req) return null;
  const req = st.req;
  const items = Object.values(data.pantry);

  if (!revealed && st.status !== "error") return <Thinking req={req} pct={pct} count={items.length} soon={items.filter((i) => i.soon).map((i) => i.name)} onCancel={back} />;

  const soonNames = items.filter((i) => i.soon).map((i) => i.name.toLowerCase());
  const head: Record<string, [string, string]> = {
    pantry: ["Here's what you can cook", `From ${items.length} ingredients · ${req.timeMin ? `${req.timeMin} min` : timeLabel("any")}`],
    quick: [`Ready in ${req.timeMin ?? 15} minutes`, "Prep and cooking time included"],
    expiring: ["Use it before you lose it", soonNames.length ? `${cap(soonNames.slice(0, 2).join(" and "))} first, then the rest` : "What spoils soonest, first"],
    surprise: ["Something new tonight", "Made from what you already have"],
    leftover: ["Leftover makeovers", "Safe, tasty ways to use it up"],
  };
  const [title, sub] = head[req.mode] ?? head.pantry;
  const loading = st.status === "loading";

  const toggleRefine = (r: string) => {
    const next = st.refine.includes(r) ? st.refine.filter((x) => x !== r) : [...st.refine, r];
    runIdeas(req, { refine: next });
  };

  return (
    <main className="screen">
      <div className="topbar" style={{ paddingBottom: 6 }}>
        <button className="icon-btn" onClick={back} aria-label="Back"><Ms n="arrow_back" /></button>
        <div className="titles">
          <span className="t">{title}</span>
          <span className="s">{sub}</span>
        </div>
        <Link href="/chat" aria-label="Ask Shazia" className="icon-btn" style={{ background: "var(--plumTint)", color: "var(--plumInk)" }}><Ms n="forum" /></Link>
      </div>
      <div className="hscroll" style={{ padding: "6px 20px 10px" }}>
        {REFINE_OPTIONS.map((r) => (
          <Chip key={r} size="md" on={st.refine.includes(r)} icon={st.refine.includes(r) ? "check" : "tune"} onClick={() => toggleRefine(r)}>{r}</Chip>
        ))}
      </div>
      <div className="screen-body" style={{ paddingTop: 4, gap: 14 }}>
        <span className="row gap6" style={{ fontSize: 12, fontWeight: 600, color: "var(--ink3)" }}>
          <Ms n="person" size={16} />
          Personalised: {prefsSummary(data.prefs)}
          <span style={{ marginLeft: "auto" }}>{st.from === "library" && st.status === "done" ? <span className="badge-origin lib" title="These come straight from the recipe library. No AI was used.">FROM THE LIBRARY</span> : <DemoBadge show={st.demo} />}</span>
        </span>
        {st.notice && st.status === "done" ? (
          <div className="note" style={{ background: "var(--surface2)", color: "var(--ink2)" }}><Ms n="info" />{st.notice} Here are ideas from the recipe library instead.</div>
        ) : null}
        {st.refine.length ? (
          <div className="row gap8" style={{ padding: "10px 14px", borderRadius: 14, background: "var(--freshTint)", color: "var(--fresh)", fontSize: 13, fontWeight: 700 }}>
            <Ms n="tune" size={18} />Updated for: {st.refine.join(" · ")}
          </div>
        ) : null}
        {st.status === "error" ? (
          <div className="card stack gap12" style={{ padding: 18, alignItems: "center", textAlign: "center" }}>
            <Shazia size={56} />
            <span className="serif" style={{ fontSize: 22 }}>Shazia couldn&apos;t think of anything just now</span>
            <span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>{st.error}</span>
            <button className="btn btn-primary w100" onClick={() => runIdeas(req, { refine: st.refine })}><Ms n="refresh" />Try Again</button>
          </div>
        ) : loading ? (
          <div className="stack gap14" aria-busy="true" aria-label="Finding new ideas">
            <div className="skel" style={{ height: 300, borderRadius: 26, flexShrink: 0 }} />
            <div className="skel" style={{ height: 300, borderRadius: 26, opacity: 0.6, flexShrink: 0 }} />
          </div>
        ) : st.ideas.length === 0 ? (
          <div className="card stack gap8" style={{ padding: 18, textAlign: "center" }}>
            <span className="serif" style={{ fontSize: 22 }}>No new ideas for that</span>
            <span className="muted" style={{ fontSize: 14 }}>Try removing a filter, or add a few more ingredients.</span>
          </div>
        ) : (
          st.ideas.map((idea) => <IdeaCard key={idea.recipe.id} idea={idea} />)
        )}
      </div>
      <div className="footer">
        <button className="btn btn-secondary" onClick={() => runIdeas(req, { refine: st.refine })} disabled={loading}>
          <Ms n="refresh" />
          Show 3 Different Ideas
        </button>
      </div>
    </main>
  );
}

function IdeaCard({ idea }: { idea: Idea }) {
  const pantry = useApp((s) => s.data.pantry);
  const saved = useApp((s) => s.data.saved.includes(idea.recipe.id));
  const swap = useApp((s) => s.swap);
  const toggleSaved = useApp((s) => s.toggleSaved);
  const [why, setWhy] = useState(false);
  const r = idea.recipe;
  const m = matchStats(r, pantry, swap);
  const B = BADGES[idea.badge] ?? BADGES.best;
  return (
    <article className="card r26" style={{ flexShrink: 0, animation: "skIn 320ms var(--ease)" }}>
      <div style={{ position: "relative", height: 156 }}>
        <Photo k={r.photoKey} img={r.image} w={700} alt={r.name} />
        <span style={{ position: "absolute", top: 12, left: 12, pointerEvents: "none", display: "flex", alignItems: "center", gap: 5, padding: "6px 11px 6px 8px", borderRadius: 9999, background: B.bg, color: "#2B1420", fontSize: 12, fontWeight: 800 }}>
          <Ms n={B.icon} fill size={16} />{B.label}
        </span>
        <button onClick={() => toggleSaved(r.id)} aria-label={saved ? "Remove from favourites" : "Save recipe"} aria-pressed={saved} className="icon-btn glass heart" style={{ position: "absolute", top: 10, right: 10, color: saved ? "#D91E63" : "#2B1420" }}>
          <Ms n="favorite" fill={saved} />
        </button>
      </div>
      <div className="stack gap10" style={{ padding: "14px 16px 16px" }}>
        <div className="row gap8" style={{ alignItems: "flex-start" }}>
          <DietMark diet={r.diet} style={{ marginTop: 6 }} />
          <h2 className="serif grow" style={{ margin: 0, fontSize: 22, lineHeight: 1.1 }}>{r.name}</h2>
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink3)" }}>Prep {r.prepMin} min · Cook {r.cookMin} min · {r.difficulty} · {r.cuisine}</span>
        <div className="row gap10">
          <div className="grow" style={{ height: 6, borderRadius: 3, background: "var(--surface3)", overflow: "hidden" }}>
            <div style={{ width: `${m.pct}%`, height: 6, borderRadius: 3, background: "var(--fresh)" }} />
          </div>
          <span style={{ fontSize: 12, fontWeight: 800, color: "var(--fresh)", whiteSpace: "nowrap" }}>{m.total ? `${m.have} of ${m.total} main ingredients` : "Pantry basics only"}</span>
        </div>
        <span className="row gap6" style={{ fontSize: 13, fontWeight: 600, color: m.missing.length ? "var(--heat)" : "var(--fresh)" }}>
          <Ms n={m.missing.length ? "shopping_basket" : "check_circle"} fill size={17} />
          {m.missing.length ? `Needs ${m.missing.join(", ")} · about ₹${m.missing.length * 30}` : "No shopping needed"}
        </span>
        <button onClick={() => setWhy(!why)} aria-expanded={why} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", border: "none", background: "none", color: "var(--brandInk)", fontSize: 13, fontWeight: 700, cursor: "pointer", alignSelf: "flex-start" }}>
          <Ms n={why ? "expand_less" : "lightbulb"} size={18} />Why Shazia recommends this
        </button>
        {why ? <div style={{ padding: "12px 14px", borderRadius: 16, background: "var(--saffronTint)", fontSize: 13, lineHeight: 1.5, animation: "skIn 200ms" }}>{idea.why}</div> : null}
        <Link href={`/recipe/${encodeURIComponent(r.id)}`} className="btn btn-secondary" style={{ height: 46, borderRadius: 14, fontSize: 14 }}>
          View Recipe<Ms n="arrow_forward" size={18} />
        </Link>
      </div>
    </article>
  );
}

function Thinking({ req, pct, count, soon, onCancel }: { req: IdeasRequest; pct: number; count: number; soon: string[]; onCancel: () => void }) {
  const stageIdx = pct < 34 ? 0 : pct < 72 ? 1 : pct < 100 ? 2 : 3;
  const head: Record<string, [string, string]> = {
    pantry: ["Finding what you can cook", `${count} ingredients · ${req.timeMin ? req.timeMin + " min" : "any time"}`],
    quick: [`Meals ready in ${req.timeMin ?? 15} minutes`, "Prep and cooking time included"],
    expiring: [soon.length ? `Rescuing your ${soon[0].toLowerCase()} first` : "Using what spoils first", "Recipes that use what spoils soonest"],
    surprise: ["Cooking up a surprise", "Something new from what you have"],
    leftover: ["Giving your leftovers a makeover", "Safe, tasty ideas"],
  };
  const [t, d] = head[req.mode] ?? head.pantry;
  const stages: [string, string][] = [
    ["Reading your pantry", `${count} items · ${soon.length} to use soon`],
    ["Matching dishes", "Checking home recipes against what you have"],
    ["Picking the best three", "Fewest missing ingredients first"],
  ];
  return (
    <main style={{ position: "relative", minHeight: "100dvh", padding: "calc(var(--safe-top) + 14px) 20px calc(30px + var(--safe-bottom))", display: "flex", flexDirection: "column", gap: 18, overflow: "hidden", animation: "skIn 260ms var(--ease)" }} aria-busy="true">
      <div style={{ position: "absolute", top: -60, left: -60, right: -60, height: 440, pointerEvents: "none", background: "radial-gradient(ellipse at 35% 45%,var(--brandTint) 0%,rgba(0,0,0,0) 55%),radial-gradient(ellipse at 70% 40%,var(--saffronTint) 0%,rgba(0,0,0,0) 55%)" }} />
      <div className="row" style={{ position: "relative", justifyContent: "space-between" }}>
        <button className="icon-btn" onClick={onCancel} aria-label="Cancel"><Ms n="close" /></button>
        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--ink2)" }}>Usually under 10 seconds</span>
        <div style={{ width: 44 }} />
      </div>
      <div className="stack gap18" style={{ position: "relative", alignItems: "center" }}>
        <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{ width: 172, height: 172, borderRadius: "50%", background: `conic-gradient(#D91E63 0%, #FF6B3D ${pct * 0.6}%, #FFB627 ${pct}%, var(--surface3) ${pct}%)`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 14px 40px rgba(217,30,99,0.25)" }}>
          <div style={{ width: 152, height: 152, borderRadius: "50%", background: "var(--bg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: 46, fontWeight: 800, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{pct}<span style={{ fontSize: 20, color: "var(--ink3)" }}>%</span></span>
            <span style={{ fontSize: 13, fontWeight: 700, color: "var(--brandInk)" }}>{["Reading", "Matching", "Picking", "Ready"][stageIdx]}</span>
          </div>
        </div>
        <div className="stack gap6" style={{ alignItems: "center", textAlign: "center" }}>
          <h1 className="serif" style={{ margin: 0, fontSize: 28, lineHeight: 1.1 }}>{t}</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>{d}</p>
        </div>
      </div>
      <div className="stack" style={{ position: "relative", padding: "4px 16px", background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 22, boxShadow: "var(--shadow)" }}>
        {stages.map(([a, b], i) => {
          const done = i < stageIdx, active = i === stageIdx;
          return (
            <div key={a} className="row gap14" style={{ padding: "12px 0", opacity: done || active ? 1 : 0.45, transition: "opacity 280ms" }}>
              <div style={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: done ? "var(--fresh)" : active ? "var(--brandTint)" : "transparent", border: `2px solid ${done ? "var(--fresh)" : active ? "var(--brand)" : "var(--line2)"}`, color: done ? "#FFFFFF" : "var(--brandInk)", flexShrink: 0, transition: "all 280ms var(--spring)" }}>
                <Ms n={done ? "check" : active ? "more_horiz" : ""} size={17} />
              </div>
              <div className="grow stack" style={{ gap: 2 }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{a}</span>
                <span style={{ fontSize: 12, color: "var(--ink3)" }}>{b}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="row gap10" style={{ position: "relative", alignItems: "flex-end" }}>
        <div className="skel" style={{ flex: 1.3, height: 92 }} />
        <div className="skel" style={{ flex: 1, height: 76, opacity: 0.7 }} />
        <div className="skel" style={{ flex: 0.7, height: 62, opacity: 0.45 }} />
      </div>
      <div className="row gap12" style={{ position: "relative", marginTop: "auto", alignItems: "flex-start", padding: 16, borderRadius: 22, background: "var(--saffronTint)" }}>
        <Shazia size={32} />
        <div className="stack gap4">
          <span className="overline" style={{ color: "var(--saffronInk)" }}>While you wait</span>
          <span style={{ fontSize: 14, lineHeight: 1.5 }}>Put a pan on to heat. Most of tonight&apos;s ideas start with a hot tadka.</span>
        </div>
      </div>
    </main>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
