"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { VoiceSheet } from "@/components/VoiceSheet";
import { Chip, Ms, Overline, Seg, Stepper, TopBar } from "@/components/ui";
import { PANTRY_CATALOG, PANTRY_CATS, RECENT_ITEMS } from "@/lib/data/content";
import { catalogItem, fmtQ, pantryTag, titleCase } from "@/lib/kitchen";
import { useApp } from "@/lib/store";

type T = "15" | "30" | "45" | "any";

function Pantry() {
  const params = useSearchParams();
  const router = useRouter();
  const d = useApp((s) => s.data);
  const { togglePantry, setPantryQty, toggleSoon, removePantry, clearPantry, addPantry, runIdeas } = useApp.getState();
  useApp((s) => s.data.pantry); // re-render on pantry changes

  const [q, setQ] = useState("");
  const [cat, setCat] = useState("recent");
  const [voice, setVoice] = useState(params.get("voice") === "1");
  const [t, setT] = useState<T>(() => (["15", "30", "45"].includes(parseInt(d.prefs.ptime, 10) + "") ? (parseInt(d.prefs.ptime, 10) + "") as T : "any"));

  useEffect(() => {
    if (params.get("focus") === "1") document.getElementById("pantry-search")?.focus();
  }, [params]);

  const items = Object.values(d.pantry);
  const soonCount = items.filter((i) => i.soon).length;
  const query = q.trim().toLowerCase();
  const list = useMemo(
    () =>
      query
        ? PANTRY_CATALOG.filter((c) => c.name.toLowerCase().includes(query))
        : cat === "recent"
          ? PANTRY_CATALOG.filter((c) => RECENT_ITEMS.includes(c.name))
          : PANTRY_CATALOG.filter((c) => c.cat === cat),
    [query, cat],
  );
  const exact = query && list.some((c) => c.name.toLowerCase() === query);
  const timeText = t === "any" ? "any time" : `${t} min`;

  const go = () => {
    if (!items.length) return;
    runIdeas({ mode: "pantry", timeMin: t === "any" ? null : Number(t) }, { fresh: true });
    router.push("/ideas");
  };

  return (
    <main className="screen">
      <TopBar title="What can I cook?" sub="Add a few things. You don't need everything." />
      <div className="screen-body" style={{ gap: 20 }}>
        <div className="row gap8">
          <Link href="/snap" className="btn btn-tint t-brand grow"><Ms n="photo_camera" />Snap fridge</Link>
          <button className="btn btn-tint t-plum grow" onClick={() => setVoice(true)}><Ms n="mic" />Speak</button>
        </div>

        <div className="input" style={{ padding: "0 6px 0 14px" }}>
          <Ms n="search" />
          <input id="pantry-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ingredients" aria-label="Search ingredients" enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === "Enter" && query && !exact) { addPantry([titleCase(q)]); setQ(""); } }} />
          {q ? <button className="icon-btn" style={{ width: 40, height: 40, border: "none", background: "none", color: "var(--ink3)" }} onClick={() => setQ("")} aria-label="Clear search"><Ms n="close" size={20} /></button> : null}
        </div>

        <div className="stack gap8">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <Overline>In your kitchen · {items.length}</Overline>
            {items.length ? <button onClick={() => { if (confirm("Clear everything from your kitchen?")) clearPantry(); }} style={{ height: 32, border: "none", background: "none", color: "var(--ink3)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Clear all</button> : null}
          </div>
          {items.length === 0 ? (
            <div style={{ padding: 16, borderRadius: 18, border: "1.5px dashed var(--line2)", fontSize: 14, lineHeight: 1.5, color: "var(--ink2)", textAlign: "center" }}>
              Nothing here yet. Tap a few items below. Three is enough to start.
            </div>
          ) : (
            <div className="list">
              {items.map((it) => {
                const tag = pantryTag(it);
                const step = catalogItem(it.name)?.step ?? 1;
                return (
                  <div key={it.name} className="row gap8" style={{ padding: "8px 6px 8px 14px" }}>
                    <div className="grow stack" style={{ gap: 3, alignItems: "flex-start" }}>
                      <span style={{ fontSize: 15, fontWeight: 600 }}>{it.name}</span>
                      <button className="tag" onClick={() => toggleSoon(it.name)} aria-label={`${it.name}: ${tag.label}. Tap to toggle use soon`}
                        style={{ background: tag.tone === "plain" ? "var(--surface2)" : `var(--${tag.tone}Tint)`, color: tag.tone === "plain" ? "var(--ink2)" : tag.tone === "plum" ? "var(--plumInk)" : `var(--${tag.tone})` }}>
                        {tag.label}
                      </button>
                    </div>
                    {it.qty != null ? (
                      <Stepper label={it.name} value={fmtQ(it.qty, it.unit) || it.qty} onDec={() => setPantryQty(it.name, Math.max(step, +(it.qty! - step).toFixed(2)))} onInc={() => setPantryQty(it.name, +(it.qty! + step).toFixed(2))} />
                    ) : null}
                    <button onClick={() => removePantry(it.name)} aria-label={`Remove ${it.name}`} style={{ width: 38, height: 40, border: "none", background: "none", color: "var(--ink3)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Ms n="close" size={20} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          <span style={{ fontSize: 12, color: "var(--ink3)" }}>Tap a tag to mark something as &ldquo;Use soon&rdquo;.</span>
        </div>

        <div className="stack gap10">
          <Overline>{query ? `Results for “${q.trim()}”` : "Add more"}</Overline>
          {!query ? (
            <div className="hscroll bleed">
              {PANTRY_CATS.map(([k, label]) => (
                <button key={k} className="tabpill" aria-pressed={cat === k} onClick={() => setCat(k)}>{label}</button>
              ))}
            </div>
          ) : null}
          <div className="row wrap gap8">
            {list.map((c) => (
              <Chip key={c.name} on={!!d.pantry[c.name]} onClick={() => togglePantry(c.name)}>{c.name}</Chip>
            ))}
            {query && !exact ? (
              <Chip on={false} icon="add_circle" onClick={() => { addPantry([titleCase(q)]); setQ(""); }}>Add &ldquo;{titleCase(q)}&rdquo;</Chip>
            ) : null}
          </div>
        </div>

        <div className="stack gap10">
          <Overline>How much time? · Prep + cook</Overline>
          <Seg<T> label="How much time" value={t} onChange={setT} options={[["15", "15 min"], ["30", "30 min"], ["45", "45 min"], ["any", "Any"]]} />
        </div>
      </div>
      <div className="footer">
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink2)", textAlign: "center" }}>
          {items.length ? `${items.length} ingredients · ${timeText}${soonCount ? ` · ${soonCount} to use soon` : ""}` : "Add at least 3 ingredients to get ideas"}
        </span>
        <button className="btn btn-primary" onClick={go} disabled={!items.length}>
          <Ms n="auto_awesome" fill />
          Show Me 3 Ideas
        </button>
      </div>
      {voice ? <VoiceSheet onClose={() => setVoice(false)} /> : null}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Pantry />
    </Suspense>
  );
}
