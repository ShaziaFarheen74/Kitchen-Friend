"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DietMark, Dots, Ms, Photo, Shazia } from "@/components/ui";
import { fileToDataUrl } from "@/lib/api";
import { totalMin } from "@/lib/kitchen";
import { useSpeech } from "@/lib/speech";
import { useApp } from "@/lib/store";

/*
 * Ask Shazia: one box. Say what you have, name a dish, ask for a meal, or attach a fridge photo.
 * The recipe library answers first; the AI helps only when the library cannot.
 */

const STARTERS = [
  "I have carrots, milk and ghee. What can I make?",
  "A quick dinner I can make in 30 minutes",
  "How do I make poha?",
  "My dal is too salty. How do I fix it?",
];
/** Small icon buttons that sit inside the message box. */
const mini: React.CSSProperties = { width: 36, height: 36, flexShrink: 0, borderRadius: 10, border: "none", background: "transparent", color: "var(--ink2)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };
const FOLLOWUPS = ["Give me another option", "Something quicker", "Make it vegetarian", "Something sweet"];

export default function AskShazia() {
  const router = useRouter();
  const chat = useApp((s) => s.chat);
  const data = useApp((s) => s.data);
  const account = useApp((s) => s.account);
  const setTheme = useApp((s) => s.setTheme);
  const { sendChat, resetChat, say } = useApp.getState();
  const [input, setInput] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const sp = useSpeech((t) => setInput(t));

  useEffect(() => {
    if (chat.turns.length) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat.turns.length, chat.typing]);
  useEffect(() => { if (sp.listening) setInput(sp.text); }, [sp.text, sp.listening]);
  useEffect(() => {
    if (sp.error === "unsupported") say("Voice isn't supported in this browser. Please type instead.", true);
    else if (sp.error) say(sp.error, true);
  }, [sp.error, say]);

  const send = (t: string) => {
    if (!t.trim() || chat.typing) return;
    setInput("");
    sendChat(t);
  };
  const attach = async (f?: File) => {
    if (!f) return;
    try {
      sendChat(input || "What can I cook with what's in this photo?", await fileToDataUrl(f, 1024));
      setInput("");
    } catch {
      say("Couldn't read that photo", true);
    }
  };
  const initial = (data.name || (account?.kind === "user" ? "S" : "")).charAt(0).toUpperCase();
  const empty = chat.turns.length === 0;

  return (
    <main className="page">
      <div className="page-pad row" style={{ justifyContent: "space-between", paddingTop: 8 }}>
        <div className="row gap8">
          <Shazia size={36} />
          <span className="serif" style={{ fontSize: 19, lineHeight: 1.05 }}>
            Shazia AI<br /><em style={{ color: "var(--brandInk)" }}>Kitchen Friend</em>
          </span>
        </div>
        <div className="row gap8">
          <button className="icon-btn theme-btn" onClick={() => setTheme(data.theme === "light" ? "dark" : "light")} aria-label="Switch light or dark mode">
            <Ms n={data.theme === "light" ? "dark_mode" : "light_mode"} />
          </button>
          <Link href="/profile" aria-label="Your profile and settings" className="icon-btn" style={{ border: "none", background: "linear-gradient(135deg,#D91E63,#FFB627)", color: "#FFFFFF", fontSize: 16, fontWeight: 800 }}>
            {initial || <Ms n="person" />}
          </Link>
        </div>
      </div>

      <div className="page-pad stack gap6" style={{ paddingTop: 18 }}>
        <h1 className="h-display" style={{ margin: 0 }}>Less food waste. More <em className="brand">wow!</em></h1>
        <p className="muted" style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
          Tell Shazia what&apos;s in your kitchen, name a dish, or snap your fridge.
        </p>
      </div>

      <div className="page-pad" style={{ paddingTop: 16 }}>
        <div className="card stack" style={{ borderRadius: 26, padding: 16, gap: 14 }} aria-live="polite">
          {empty ? (
            <div className="stack gap12" style={{ alignItems: "center", textAlign: "center", padding: "6px 4px 0" }}>
              <span className="serif" style={{ fontSize: 24, lineHeight: 1.15 }}>Hi{data.name ? ` ${data.name}` : ""}! 👋 What shall we cook today?</span>
              <span className="muted" style={{ fontSize: 13 }}>Type, tap the 🎤 to speak, or 📎 to add a photo of your fridge.</span>
              <div className="stack gap8" style={{ width: "100%" }}>
                {STARTERS.map((t) => (
                  <button key={t} onClick={() => send(t)} style={{ textAlign: "left", padding: "12px 14px", borderRadius: 16, border: "1px solid var(--saffronTint)", background: "var(--saffronTint)", color: "var(--ink)", fontSize: 14, fontWeight: 600, lineHeight: 1.4, cursor: "pointer" }}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button onClick={resetChat} className="row gap6" style={{ border: "none", background: "none", color: "var(--ink3)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                  <Ms n="edit_square" size={16} />New chat
                </button>
              </div>
              {chat.turns.map((m, i) =>
                m.role === "user" ? (
                  <div key={i} className="stack gap6" style={{ alignSelf: "flex-end", maxWidth: "85%", alignItems: "flex-end", animation: "skIn 200ms" }}>
                    {m.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.photo} alt="Your photo" style={{ width: 180, height: 130, objectFit: "cover", borderRadius: 16 }} />
                    ) : null}
                    <div className="bubble-me">{m.text}</div>
                  </div>
                ) : (
                  <div key={i} className="stack gap10" style={{ animation: "skIn 240ms" }}>
                    <div className="row gap8" style={{ alignItems: "flex-start" }}>
                      <Shazia size={28} />
                      <div className="bubble-bot" style={{ maxWidth: "88%", whiteSpace: "pre-line" }}>{m.text}</div>
                    </div>
                    {m.ideas?.length ? (
                      <div className="stack gap8">
                        {m.ideas.map((c) => (
                          <button key={c.recipe.id} onClick={() => router.push(`/recipe/${encodeURIComponent(c.recipe.id)}`)} className="row gap12" style={{ padding: 8, borderRadius: 18, border: "1px solid var(--line)", background: "var(--surface)", color: "var(--ink)", textAlign: "left", cursor: "pointer" }}>
                            <div style={{ width: 84, height: 84, flexShrink: 0 }}><Photo k={c.recipe.photoKey} img={c.recipe.image} w={300} radius={14} credit={false} alt={c.recipe.name} /></div>
                            <span className="grow stack" style={{ gap: 4, minWidth: 0 }}>
                              <span className="row gap6"><DietMark diet={c.recipe.diet} /><span className="serif" style={{ fontSize: 17, lineHeight: 1.15 }}>{c.recipe.name}</span></span>
                              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink3)" }}>{totalMin(c.recipe)} min · {c.recipe.difficulty}{c.recipe.cuisine ? ` · ${c.recipe.cuisine}` : ""}</span>
                              {c.why ? <span style={{ fontSize: 12, lineHeight: 1.4, color: "var(--ink2)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{c.why}</span> : null}
                            </span>
                            <Ms n="chevron_right" size={22} style={{ color: "var(--ink3)" }} />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ),
              )}
              {chat.typing ? (
                <div className="row gap8">
                  <Shazia size={28} />
                  <span className="row gap8" style={{ padding: "10px 14px", borderRadius: 18, background: "var(--surface2)", fontSize: 13, fontWeight: 600, color: "var(--ink3)" }}>
                    <Dots />Shazia is thinking…
                  </span>
                </div>
              ) : null}
              {!chat.typing ? (
                <div className="row wrap gap6">
                  {FOLLOWUPS.map((t) => (
                    <button key={t} onClick={() => send(t)} className="pill" style={{ border: "1px solid var(--line2)", background: "transparent", cursor: "pointer", color: "var(--ink2)" }}>{t}</button>
                  ))}
                </div>
              ) : null}
              <div ref={end} />
            </>
          )}

          <form className="row gap8" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ""; }} />
            <div className="row grow" style={{ height: 48, padding: "0 4px 0 12px", gap: 2, borderRadius: 14, background: "var(--bg)", border: `1.5px solid ${sp.listening ? "var(--plum)" : "var(--line2)"}`, minWidth: 0 }}>
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={sp.listening ? "Listening…" : "Ask Shazia…"} aria-label="Message Shazia" maxLength={2000}
                style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "var(--ink)", fontSize: 15 }} />
              <button type="button" onClick={() => file.current?.click()} aria-label="Add a photo of your fridge or food" style={mini}><Ms n="attach_file" size={21} /></button>
              <button type="button" onClick={() => (sp.listening ? sp.stop() : sp.start())} aria-label={sp.listening ? "Stop listening" : "Speak"} style={sp.listening ? { ...mini, background: "var(--plum)", color: "#FFF" } : mini}>
                <Ms n="mic" size={21} fill={sp.listening} />
              </button>
            </div>
            <button type="submit" className="btn btn-primary" disabled={!input.trim() || chat.typing} style={{ width: "auto", height: 48, padding: "0 16px", borderRadius: 14, fontSize: 14 }}>Send</button>
          </form>
        </div>
      </div>

      <div className="page-pad row gap6" style={{ paddingTop: 14, justifyContent: "center", fontSize: 12, color: "var(--ink3)", textAlign: "center" }}>
        <Ms n="menu_book" size={16} />Answers come from Shazia&apos;s recipe library first. AI helps when it doesn&apos;t have one.
      </div>
    </main>
  );
}
