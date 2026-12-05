"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dots, Ms, Photo, Shazia, useBack } from "@/components/ui";
import { fileToDataUrl } from "@/lib/api";
import { CHAT_FOLLOWUPS, CHAT_STARTERS } from "@/lib/data/content";
import { totalMin } from "@/lib/kitchen";
import { useSpeech } from "@/lib/speech";
import { useApp } from "@/lib/store";
import type { ChatAction } from "@/lib/types";

export default function Chat() {
  const router = useRouter();
  const back = useBack();
  const chat = useApp((s) => s.chat);
  const name = useApp((s) => s.data.name);
  const { sendChat, addPantry, runIdeas, say } = useApp.getState();
  const [input, setInput] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const sp = useSpeech((t) => setInput(t));

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [chat.turns.length, chat.typing]);
  useEffect(() => { if (sp.listening) setInput(sp.text); }, [sp.text, sp.listening]);
  useEffect(() => { if (sp.error === "unsupported") say("Voice isn't supported in this browser. Please type instead.", true); else if (sp.error) say(sp.error, true); }, [sp.error, say]);

  const send = (t: string) => {
    if (!t.trim() || chat.typing) return;
    setInput("");
    sendChat(t);
  };
  const attach = async (f?: File) => {
    if (!f) return;
    try {
      sendChat(input, await fileToDataUrl(f, 1024));
      setInput("");
    } catch {
      say("Couldn't read that photo", true);
    }
  };
  const act = (a: ChatAction) => {
    if (a.type === "fix") router.push(`/fix?problem=${a.problem}`);
    else if (a.type === "swap") router.push(`/missing?dish=${encodeURIComponent(a.dish)}&missing=${encodeURIComponent(a.missing)}&auto=1`);
    else if (a.type === "ideas") { runIdeas({ mode: a.mode, timeMin: null }, { fresh: true }); router.push("/ideas"); }
    else if (a.type === "add_pantry") { addPantry(a.items); say(`Added ${a.items.length} to your kitchen`); }
  };
  const suggestions = chat.turns.length ? CHAT_FOLLOWUPS : CHAT_STARTERS;

  return (
    <main className="screen">
      <div className="topbar" style={{ borderBottom: "1px solid var(--line)" }}>
        <button className="icon-btn" onClick={back} aria-label="Back"><Ms n="arrow_back" /></button>
        <span style={{ position: "relative" }}>
          <Shazia size={40} />
          <span style={{ position: "absolute", right: 0, bottom: 0, width: 11, height: 11, borderRadius: "50%", background: "var(--fresh)", border: "2px solid var(--bg)" }} />
        </span>
        <div className="titles">
          <span style={{ fontSize: 16, fontWeight: 800 }}>Shazia</span>
          <span style={{ fontSize: 12, color: "var(--ink3)" }}>Your kitchen friend · {chat.demo ? "demo replies" : "AI replies"}</span>
        </div>
        {chat.turns.length ? <button className="icon-btn" onClick={() => useApp.getState().resetChat()} aria-label="Start a new chat"><Ms n="edit_square" /></button> : null}
      </div>
      {chat.remember.length ? (
        <div className="hscroll" style={{ alignItems: "center", padding: "8px 16px", background: "var(--surface2)" }}>
          <span style={{ flexShrink: 0, fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", color: "var(--ink3)" }}>SHAZIA KNOWS</span>
          {chat.remember.map((c) => <span key={c} style={{ flexShrink: 0, padding: "4px 10px", borderRadius: 9999, background: "var(--surface)", fontSize: 12, fontWeight: 600 }}>{c}</span>)}
        </div>
      ) : null}
      <div className="screen-body" style={{ padding: 16, gap: 12 }} aria-live="polite">
        <div className="row gap8" style={{ alignItems: "flex-end" }}>
          <Shazia size={28} />
          <div className="bubble-bot" style={{ maxWidth: "82%" }}>
            Hi{name ? ` ${name}` : ""}! Tell me what you have, what&apos;s missing, or what went wrong. I&apos;ll help you work out what to cook.
          </div>
        </div>
        {chat.turns.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="stack gap6" style={{ alignSelf: "flex-end", maxWidth: "82%", alignItems: "flex-end", animation: "skIn 200ms" }}>
              {m.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.photo} alt="Your photo" style={{ width: 190, height: 140, objectFit: "cover", borderRadius: 18 }} />
              ) : null}
              <div className="bubble-me">{m.text}</div>
            </div>
          ) : (
            <div key={i} className="row gap8" style={{ alignItems: "flex-start", animation: "skIn 240ms" }}>
              <Shazia size={28} />
              <div className="grow stack gap8">
                <div className="bubble-bot" style={{ maxWidth: "92%" }}>{m.text}</div>
                {m.understood?.length ? (
                  <div className="stack gap6" style={{ maxWidth: "92%", padding: "12px 14px", borderRadius: 18, background: "var(--saffronTint)" }}>
                    <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", color: "var(--saffronInk)" }}>WHAT I UNDERSTOOD</span>
                    {m.understood.map((u) => (
                      <div key={u.label} className="row gap8" style={{ alignItems: "flex-start", fontSize: 13, lineHeight: 1.4 }}>
                        <span style={{ width: 78, flexShrink: 0, fontWeight: 700, color: "var(--ink2)" }}>{u.label}</span><span>{u.value}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {m.ideas?.length ? (
                  <div className="hscroll" style={{ gap: 8 }}>
                    {m.ideas.map((c) => (
                      <button key={c.recipe.id} onClick={() => router.push(`/recipe/${encodeURIComponent(c.recipe.id)}`)} style={{ width: 150, flexShrink: 0, borderRadius: 18, overflow: "hidden", background: "var(--surface)", border: "1px solid var(--line)", padding: 0, textAlign: "left", color: "var(--ink)", cursor: "pointer" }}>
                        <div style={{ height: 96 }}><Photo k={c.recipe.photoKey} img={c.recipe.image} w={400} credit={false} alt={c.recipe.name} /></div>
                        <span className="stack" style={{ padding: 10, gap: 2 }}>
                          <span className="serif" style={{ fontSize: 15, lineHeight: 1.15 }}>{c.recipe.name}</span>
                          <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ink3)" }}>{totalMin(c.recipe)} min · {c.recipe.difficulty}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {m.action ? (
                  <button onClick={() => act(m.action!)} className="row gap6" style={{ alignSelf: "flex-start", height: 40, padding: "0 14px", borderRadius: 9999, border: "none", background: "var(--brandTint)", color: "var(--brandInk)", fontSize: 13, fontWeight: 800, cursor: "pointer" }}>
                    {m.action.label}<Ms n="arrow_forward" size={18} />
                  </button>
                ) : null}
              </div>
            </div>
          ),
        )}
        {chat.typing ? (
          <div className="row gap8">
            <Shazia size={28} />
            <span className="row gap8" style={{ padding: "10px 14px", borderRadius: 18, background: "var(--surface)", border: "1px solid var(--line)", fontSize: 13, fontWeight: 600, color: "var(--ink3)" }}>
              <Dots />Shazia is thinking…
            </span>
          </div>
        ) : null}
        <div ref={end} />
      </div>
      <div className="hscroll" style={{ padding: "8px 16px" }}>
        {suggestions.map((t) => (
          <button key={t} onClick={() => send(t)} className="chip sm plain" style={{ maxWidth: 260, height: 38, fontSize: 13, fontWeight: 600, color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis" }}>{t}</button>
        ))}
      </div>
      <form className="row gap8" style={{ padding: "6px 12px calc(20px + var(--safe-bottom))" }} onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="icon-btn" onClick={() => file.current?.click()} aria-label="Attach a photo"><Ms n="add_photo_alternate" /></button>
        <div className="row gap6 grow" style={{ height: 48, padding: "0 6px 0 14px", borderRadius: 9999, background: "var(--surface)", border: `1.5px solid ${sp.listening ? "var(--plum)" : "var(--line2)"}` }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={sp.listening ? "Listening…" : "Tell Shazia what's happening…"} aria-label="Message Shazia" maxLength={2000}
            style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "var(--ink)", fontSize: 15 }} />
          <button type="button" onClick={() => (sp.listening ? sp.stop() : sp.start())} aria-label={sp.listening ? "Stop listening" : "Speak"} style={{ width: 38, height: 38, border: "none", borderRadius: "50%", background: sp.listening ? "var(--plum)" : "var(--plumTint)", color: sp.listening ? "#FFF" : "var(--plumInk)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <Ms n="mic" size={20} fill={sp.listening} />
          </button>
        </div>
        <button type="submit" aria-label="Send" disabled={!input.trim() || chat.typing} className="icon-btn" style={{ width: 48, height: 48, border: "none", background: "var(--brand)", color: "#FFFFFF", boxShadow: "0 8px 18px rgba(217,30,99,0.3)", opacity: input.trim() ? 1 : 0.6 }}>
          <Ms n="arrow_upward" />
        </button>
      </form>
    </main>
  );
}
