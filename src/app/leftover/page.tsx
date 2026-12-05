"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Chip, Ms, Overline, Photo, Seg, useBack } from "@/components/ui";
import { LEFTOVERS } from "@/lib/data/content";
import { CATALOG_RECIPES } from "@/lib/data/recipes";
import { leftoverSafety, totalMin } from "@/lib/kitchen";
import { useApp } from "@/lib/store";

const EXTRAS = ["Onion", "Tomatoes", "Potatoes", "Eggs", "Curd", "Peas", "Lemon"];
type When = "today" | "yesterday" | "old" | "unsure";
type Kept = "fridge" | "room";

export default function Leftover() {
  const router = useRouter();
  const back = useBack();
  const pantry = useApp((s) => s.data.pantry);
  const runIdeas = useApp((s) => s.runIdeas);
  const [item, setItem] = useState<string | null>(null);
  const [when, setWhen] = useState<When | null>(null);
  const [kept, setKept] = useState<Kept | null>(null);
  const [show, setShow] = useState(false);
  const [extras, setExtras] = useState<Record<string, boolean>>(() => {
    const has = EXTRAS.filter((e) => pantry[e]);
    return Object.fromEntries((has.length ? has : ["Onion", "Tomatoes"]).map((e) => [e, true]));
  });

  const LO = LEFTOVERS.find((l) => l.key === item);
  const safety = LO ? leftoverSafety(LO.key, when, kept) : null;
  const ok = !!safety && safety.level !== "unsafe";

  const moreIdeas = () => {
    if (!LO) return;
    runIdeas({ mode: "leftover", timeMin: null, leftover: LO.name, extra: [LO.name, ...Object.keys(extras).filter((k) => extras[k])] }, { fresh: true });
    router.push("/ideas");
  };

  return (
    <main className="screen">
      <div className="topbar" style={{ background: "var(--plumTint)", paddingBottom: 14 }}>
        <button className="icon-btn" style={{ border: "none" }} onClick={back} aria-label="Back"><Ms n="arrow_back" /></button>
        <div className="titles">
          <span className="t">Leftover rescue</span>
          <span className="s" style={{ color: "var(--ink2)" }}>Turn yesterday&apos;s food into today&apos;s meal, safely.</span>
        </div>
        <Ms n="recycling" size={28} style={{ color: "var(--plumInk)" }} />
      </div>
      <div className="screen-body" style={{ paddingTop: 18, gap: 20 }}>
        <div className="stack gap10">
          <Overline>1 · What&apos;s left over?</Overline>
          <div className="grid2">
            {LEFTOVERS.map((l) => {
              const on = item === l.key;
              return (
                <button key={l.key} aria-pressed={on} onClick={() => { setItem(l.key); setShow(false); }} className="row gap10"
                  style={{ padding: "14px 12px", borderRadius: 18, border: `1.5px solid ${on ? "var(--plum)" : "var(--line)"}`, background: on ? "var(--plumTint)" : "var(--surface)", color: "var(--ink)", textAlign: "left", cursor: "pointer" }}>
                  <Ms n={l.icon} size={26} style={{ color: on ? "var(--plumInk)" : "var(--ink2)" }} />
                  <span className="stack" style={{ gap: 1 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{l.name}</span>
                    <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", color: "var(--plumInk)" }}>COOKED</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {LO ? (
          <div className="card stack gap12" style={{ padding: 16, borderRadius: 22, animation: "skIn 240ms" }}>
            <span className="overline row gap6"><Ms n="verified_user" size={16} style={{ color: "var(--fresh)" }} />2 · Quick safety check</span>
            <span style={{ fontSize: 14, fontWeight: 700 }}>When was the {LO.name.toLowerCase()} cooked?</span>
            <Seg<When> size="sm" r14 label="When was it cooked" value={when} onChange={(v) => { setWhen(v); setShow(false); }} options={[["today", "Today"], ["yesterday", "Yesterday"], ["old", "2+ days"], ["unsure", "Not sure"]]} />
            <span style={{ fontSize: 14, fontWeight: 700 }}>Where was it kept?</span>
            <Seg<Kept> size="md" r14 label="Where was it kept" value={kept} onChange={(v) => { setKept(v); setShow(false); }} options={[["fridge", "In the fridge"], ["room", "Room temperature"]]} />
          </div>
        ) : null}

        {safety?.level === "unsafe" && LO ? (
          <div className="stack gap10" role="alert" style={{ padding: 18, borderRadius: 22, background: "var(--dangerTint)", animation: "skIn 240ms" }}>
            <span className="row gap8" style={{ fontSize: 16, fontWeight: 800, color: "var(--danger)" }}><Ms n="gpp_bad" size={24} />Please don&apos;t use this {LO.name.toLowerCase()}</span>
            <span style={{ fontSize: 14, lineHeight: 1.5 }}>{safety.reason} Reheating won&apos;t make spoiled food safe.</span>
            <button className="btn btn-primary" style={{ height: 50, fontSize: 15 }} onClick={() => router.push("/pantry")}>Cook Something Fresh Instead</button>
          </div>
        ) : null}
        {safety?.level === "caution" ? (
          <div className="note t-saffron" style={{ color: "var(--ink)" }}><Ms n="warning" style={{ color: "var(--saffronInk)" }} />{safety.reason}</div>
        ) : null}

        {ok && LO ? (
          <div className="stack gap10" style={{ animation: "skIn 240ms" }}>
            <Overline>3 · What else do you have?</Overline>
            <div className="row wrap gap8">
              {EXTRAS.map((n) => <Chip key={n} on={!!extras[n]} onClick={() => { setExtras((e) => ({ ...e, [n]: !e[n] })); }}>{n}</Chip>)}
            </div>
            {!show ? (
              <button className="btn btn-plum" onClick={() => setShow(true)}><Ms n="recycling" />Show Rescue Ideas</button>
            ) : null}
          </div>
        ) : null}

        {show && ok && LO ? (
          <div className="stack gap12" style={{ animation: "skIn 280ms" }}>
            <span className="serif" style={{ fontSize: 22 }}>{LO.name} <span style={{ color: "var(--plumInk)" }}>→</span> new meals</span>
            {LO.recipes.map((id) => CATALOG_RECIPES[id]).filter(Boolean).map((o) => (
              <button key={o.id} onClick={() => router.push(`/recipe/${o.id}`)} className="card row gap12" style={{ padding: 10, color: "var(--ink)", textAlign: "left", cursor: "pointer" }}>
                <div style={{ width: 86, height: 86, flexShrink: 0 }}><Photo k={o.photoKey} img={o.image} w={300} radius={16} credit={false} alt={o.name} /></div>
                <span className="grow stack gap4">
                  <span className="serif" style={{ fontSize: 18, lineHeight: 1.15 }}>{o.name}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--ink3)" }}>{totalMin(o)} min · {o.difficulty}</span>
                  <span style={{ fontSize: 12, lineHeight: 1.4, color: "var(--ink2)" }}>{o.why}</span>
                </span>
                <Ms n="chevron_right" size={22} style={{ color: "var(--ink3)" }} />
              </button>
            ))}
            <button className="btn btn-secondary" onClick={moreIdeas}><Ms n="auto_awesome" fill style={{ color: "var(--plumInk)" }} />More Ideas with My Extras</button>
            <div className="stack gap8" style={{ padding: 16, borderRadius: 20, background: "var(--freshTint)" }}>
              <span className="overline row gap6" style={{ color: "var(--fresh)" }}><Ms n="kitchen" size={16} />Storing &amp; reheating</span>
              {LO.store.map((t) => <span key={t} style={{ fontSize: 13, lineHeight: 1.5 }}>• {t}</span>)}
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
