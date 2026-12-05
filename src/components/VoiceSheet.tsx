"use client";
import { useEffect, useState } from "react";
import { DemoBadge, Ms, Sheet } from "@/components/ui";
import { post, ApiError } from "@/lib/api";
import { fmtQ } from "@/lib/kitchen";
import { speechSupported, useSpeech } from "@/lib/speech";
import { useApp } from "@/lib/store";

type Parsed = { name: string; qty: number | null; unit: string };

/** "Speak" sheet: voice (or typing) → the AI turns it into pantry items → you confirm. */
export function VoiceSheet({ onClose }: { onClose: () => void }) {
  const addPantry = useApp((s) => s.addPantry);
  const say = useApp((s) => s.say);
  const [items, setItems] = useState<Parsed[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);
  const [typed, setTyped] = useState("");
  const [canSpeak, setCanSpeak] = useState(true);

  const parse = async (text: string) => {
    setBusy(true);
    try {
      const r = await post<{ items: Parsed[]; demo?: boolean }>("/api/ai/parse", { text });
      setItems(r.items);
      setDemo(!!r.demo);
    } catch (e) {
      say(e instanceof ApiError ? e.message : "Couldn't understand that. Please try again.", true);
    } finally {
      setBusy(false);
    }
  };
  const sp = useSpeech(parse);

  useEffect(() => {
    const ok = speechSupported();
    setCanSpeak(ok);
    if (ok) sp.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = () => { setItems(null); setTyped(""); if (canSpeak) sp.start(); };
  const add = () => {
    if (!items?.length) return;
    addPantry(items.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit })));
    say(`Added ${items.map((i) => i.name.toLowerCase()).join(", ")}`);
    onClose();
  };
  const heard = sp.text || typed;
  const status = busy ? "Reading that…" : items ? "Here's what I heard" : sp.listening ? "Listening…" : canSpeak && !sp.error ? "Tap the mic to speak" : "Type what you have";

  return (
    <Sheet onClose={onClose} label="Speak your ingredients">
      <div className="stack gap16" style={{ alignItems: "center", textAlign: "center" }}>
        <span style={{ alignSelf: "flex-end", minHeight: 22 }}><DemoBadge show={demo}>DEMO VOICE</DemoBadge></span>
        <button
          onClick={() => (sp.listening ? sp.stop() : canSpeak ? (setItems(null), sp.start()) : undefined)}
          aria-label={sp.listening ? "Stop listening" : "Start listening"}
          style={{ width: 96, height: 96, borderRadius: "50%", border: "none", background: "var(--plumTint)", display: "flex", alignItems: "center", justifyContent: "center", cursor: canSpeak ? "pointer" : "default", animation: sp.listening ? "pulse 1.2s ease-in-out infinite" : undefined }}
        >
          <span style={{ width: 68, height: 68, borderRadius: "50%", background: "var(--plum)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {busy ? <span className="spinner" /> : <Ms n={canSpeak ? "mic" : "keyboard"} fill size={34} />}
          </span>
        </button>
        <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.06em", color: "var(--plumInk)" }}>{status}</span>
        {sp.error && sp.error !== "unsupported" ? <span style={{ fontSize: 13, color: "var(--heat)", fontWeight: 600 }}>{sp.error}</span> : null}
        {canSpeak && !sp.error ? (
          <p className="serif" style={{ margin: 0, minHeight: 58, fontSize: 22, lineHeight: 1.3, fontStyle: "italic" }}>
            {heard ? `“${heard}”` : <span className="faint">“Two carrots, a cup of peas, and some eggs.”</span>}
          </p>
        ) : (
          <form className="input w100" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) parse(typed.trim()); }}>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="e.g. two carrots, a cup of peas, eggs" aria-label="What do you have?" autoFocus />
            <button type="submit" className="icon-btn" style={{ width: 38, height: 38, border: "none", background: "var(--brand)", color: "#FFF" }} aria-label="Read it"><Ms n="arrow_upward" /></button>
          </form>
        )}
        {items ? (
          <div className="stack gap12 w100">
            {items.length ? (
              <div className="row wrap gap6" style={{ justifyContent: "center" }}>
                {items.map((i) => (
                  <span key={i.name} className="pill" style={{ background: "var(--brandTint)", color: "var(--brandInk)", fontWeight: 700 }}>
                    {i.name}{i.qty != null ? ` · ${fmtQ(i.qty, i.unit)}` : ""}
                  </span>
                ))}
              </div>
            ) : (
              <span className="muted" style={{ fontSize: 14 }}>I didn&apos;t find any ingredients in that. Try naming them, like “3 potatoes and some curd”.</span>
            )}
            <div className="row gap10">
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={retry}>Try Again</button>
              <button className="btn btn-primary" style={{ flex: 1.4, height: 52, fontSize: 15 }} disabled={!items.length} onClick={add}>
                Add {items.length} {items.length === 1 ? "Item" : "Items"}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
